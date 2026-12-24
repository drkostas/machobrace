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

export interface LoggedExercise { name: string; hevyTitle: string; times: number; last: string; sets: { kg: number; reps: number }[]; /** From the last five workouts with it, because an older gym can have other weights. */ weights: number[] }

const working = (e: HevyWorkout["exercises"][number]) => e.sets.filter((s) => s.type !== "warmup" && s.reps);

/** What the user trained, by the planner's exercise names. Titles that share a name keep the most recent one. */
export function readLog(workouts: HevyWorkout[], settings: ISettings): { exercises: Map<string, LoggedExercise>; unknown: string[] } {
  const recent = new Map<string, number[][]>();
  const exercises = new Map<string, LoggedExercise>(), unknown = new Set<string>();
  for (const w of [...workouts].sort((a, b) => a.start_time.localeCompare(b.start_time))) {
    for (const e of w.exercises) {
      const name = plannerName(e.title, settings), sets = working(e).map((s) => ({ kg: s.weight_kg ?? 0, reps: s.reps! }));
      if (!name) { unknown.add(e.title); continue; }
      if (!sets.length) continue;
      const old = exercises.get(name);
      const used = [...(old?.hevyTitle === e.title ? recent.get(name)! : []), sets.map((x) => x.kg)].slice(-5);
      recent.set(name, used);
      exercises.set(name, { name, hevyTitle: e.title, times: (old?.times ?? 0) + 1, last: w.start_time.slice(0, 10), sets, weights: [...new Set(used.flat())].sort((a, b) => a - b) });
    }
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
 * A weight for the planned repetitions, from the best set of the last workout with this exercise.
 * Two repetitions stay in reserve. The result is a weight the user has already used, or at most one step above the heaviest of the last workout.
 */
export function startWeight(line: Line, logged: LoggedExercise | undefined, step = 2.5): number | null {
  if (!logged || logged.sets.every((s) => !s.kg)) return null;
  const formula = "rts";
  const max = Math.max(...logged.sets.map((s) => Weight_getOneRepMax(Weight_build(s.kg, "kg"), s.reps, formula).value));
  const wanted = max * Weight_rpeMultiplier(line.reps, 8, formula);
  const top = Math.max(...logged.sets.map((x) => x.kg)) + step;
  const choices = [...logged.weights.filter((x) => x > 0 && x <= top), top];
  const near = choices.reduce((a, b) => (Math.abs(b - wanted) < Math.abs(a - wanted) ? b : a));
  const kg = Math.abs(near - wanted) <= step ? near : near + Math.trunc((wanted - near) / step) * step;
  return Math.round(Math.min(kg, top) * 10) / 10;
}
