import type { ISettings } from "../liftosaur/types";
import { Weight_build, Weight_getOneRepMax, Weight_rpeMultiplier } from "../liftosaur/models/weight";
import type { Line } from "../planner/library";
import type { Rules } from "../planner/rules";
import { plannerName } from "./names";

/** A workout as Hevy's API gives it. Only these fields are read. */
export interface HevyWorkout {
  start_time: string;
  end_time: string;
  exercises: { title: string; sets: { type?: string; weight_kg: number | null; reps: number | null }[] }[];
}

export interface LoggedExercise { name: string; hevyTitle: string; times: number; last: string; sets: { kg: number; reps: number }[]; /** The weights that this gym has for it, from the last months. */ weights: number[] }

const working = (e: HevyWorkout["exercises"][number]) => e.sets.filter((s) => s.type !== "warmup" && s.reps);

const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;

/**
 * What the user trained, by the planner's exercise names. Titles that share a name keep the most recent one.
 * The weights come from the last 180 days, because an older gym can have others, and warm-up weights are left out.
 */
export function readLog(workouts: HevyWorkout[], settings: ISettings, recentDays = 180): { exercises: Map<string, LoggedExercise>; unknown: string[] } {
  const sorted = [...workouts].sort((a, b) => a.start_time.localeCompare(b.start_time)), latest = sorted.at(-1)?.start_time ?? "";
  const used = new Map<string, { last: string; kgs: number[] }>();
  const exercises = new Map<string, LoggedExercise>(), unknown = new Set<string>();
  for (const w of sorted) {
    for (const e of w.exercises) {
      const name = plannerName(e.title, settings), sets = working(e).map((s) => ({ kg: s.weight_kg ?? 0, reps: s.reps! }));
      if (!name) { unknown.add(e.title); continue; }
      if (!sets.length) continue;
      // Two titles can share one name and still be two machines, so the weights belong to the title.
      const before = used.get(e.title), date = w.start_time.slice(0, 10);
      used.set(e.title, { last: date, kgs: [...(before && days(before.last, latest) <= recentDays ? before.kgs : []), ...sets.map((x) => x.kg)] });
      exercises.set(name, { name, hevyTitle: e.title, times: (exercises.get(name)?.times ?? 0) + 1, last: date, sets, weights: [] });
    }
  }
  for (const e of exercises.values()) {
    const all = used.get(e.hevyTitle)!.kgs, heaviest = Math.max(...all);
    e.weights = gymWeights(all.filter((x) => x >= 0.6 * heaviest));
  }
  return { exercises, unknown: [...unknown] };
}

const median = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)]!;

/** The minutes of a real workout that the time for its sets does not explain. */
export function fixedMinutes(workouts: HevyWorkout[], rules: Rules, rest = 90): { minutes: number; error: number; workouts: number } {
  const gaps = workouts.map((w) => {
    const real = (Date.parse(w.end_time) - Date.parse(w.start_time)) / 60000;
    const sets = w.exercises.flatMap(working);
    const estimate = (rules.pace.scale * sets.reduce((a, s) => a + rules.pace.prepareSeconds + s.reps! * rules.pace.secondsPerRep + rest, 0)) / 60;
    return { real, gap: real - estimate, sets: sets.length };
  }).filter((g) => g.sets && g.real > 20 && g.real < 95).map((g) => g.gap);
  if (!gaps.length) return { minutes: 0, error: 0, workouts: 0 };
  const m = median(gaps);
  return { minutes: Math.max(0, Math.round(m)), error: gaps.reduce((a, g) => a + Math.abs(g - m), 0) / gaps.length, workouts: gaps.length };
}

/**
 * The weights that a gym really has, from logged ones in the order of time. Two logged weights that are almost equal,
 * such as 23.8 and 24, are the same dumbbell or the same plate. The one used most stays, and the latest when they are even.
 */
export function gymWeights(logged: number[]): number[] {
  const count = new Map<number, { times: number; last: number }>();
  logged.forEach((kg, i) => { if (kg > 0) count.set(kg, { times: (count.get(kg)?.times ?? 0) + 1, last: i }); });
  const kept: number[] = [];
  for (const [kg] of [...count].sort(([, a], [, b]) => b.times - a.times || b.last - a.last)) if (!kept.some((x) => sameWeight(x, kg))) kept.push(kg);
  return kept.sort((a, b) => a - b);
}

/** True when two numbers mean the same real weight. */
export const sameWeight = (a: number, b: number) => Math.abs(a - b) <= Math.min(1, 0.025 * Math.max(a, b));

export interface StartWeight {
  kg: number;
  /** The planner knows no weight of this gym above `kg`, and the user is ready for the next one. */
  next: boolean;
}

/**
 * A weight for the planned repetitions, from the best set of the last workout with this exercise, with two repetitions in reserve.
 * It is always a weight that the user has logged. `step` is given only when the steps are sure, as with a barbell or dumbbells.
 */
export function startWeight(line: Line, logged: LoggedExercise | undefined, step?: number): StartWeight | null {
  if (!logged || !logged.weights.length) return null;
  const formula = "rts";
  const max = Math.max(...logged.sets.map((s) => Weight_getOneRepMax(Weight_build(s.kg, "kg"), s.reps, formula).value));
  const wanted = max * Weight_rpeMultiplier(line.reps, 8, formula);
  const heaviest = Math.max(...logged.sets.map((x) => x.kg));
  const lower = logged.weights.filter((x) => x <= heaviest || sameWeight(x, heaviest));
  const higher = step ? heaviest + step : logged.weights.find((x) => x > heaviest && !sameWeight(x, heaviest));
  const closest = (list: number[]) => list.reduce((a, b) => (Math.abs(b - wanted) < Math.abs(a - wanted) ? b : a));
  if (higher) return { kg: closest([...lower, higher]), next: false };
  const kg = closest(lower);
  return { kg, next: sameWeight(kg, heaviest) && wanted > 1.04 * heaviest };
}
