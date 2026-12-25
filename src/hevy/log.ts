import type { ISettings } from "../liftosaur/types";
import type { Rules } from "../planner/rules";
import { plannerName } from "./names";

/** A workout as Hevy's API gives it. Only these fields are read. */
export interface HevyWorkout {
  start_time: string;
  end_time: string;
  exercises: { title: string; sets: { type?: string; weight_kg: number | null; reps: number | null }[] }[];
}

export interface LoggedExercise { name: string; hevyTitle: string; times: number; last: string; sets: { kg: number; reps: number }[]; /** The weights that this gym has for it, from the last months. */ weights: number[]; /** The same with the warm-up weights. */ all: number[]; /** The number of repetitions that the user mostly does. */ usual: number }

const working = (e: HevyWorkout["exercises"][number]) => e.sets.filter((s) => s.type !== "warmup" && s.reps);

const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;

/**
 * What the user trained, by the planner's exercise names. Titles that share a name keep the most recent one.
 * The weights come from the last 180 days, because an older gym can have others, and warm-up weights are left out.
 */
export function readLog(workouts: HevyWorkout[], settings: ISettings, recentDays = 180): { exercises: Map<string, LoggedExercise>; unknown: string[] } {
  const sorted = [...workouts].sort((a, b) => a.start_time.localeCompare(b.start_time)), latest = sorted.at(-1)?.start_time ?? "";
  const used = new Map<string, { last: string; kgs: number[]; light: number[]; reps: number[] }>();
  const exercises = new Map<string, LoggedExercise>(), unknown = new Set<string>();
  for (const w of sorted) {
    for (const e of w.exercises) {
      const name = plannerName(e.title, settings), sets = working(e).map((s) => ({ kg: s.weight_kg ?? 0, reps: s.reps! }));
      if (!name) { unknown.add(e.title); continue; }
      if (!sets.length) continue;
      // Two titles can share one name and still be two machines, so the weights belong to the title.
      const before = used.get(e.title), date = w.start_time.slice(0, 10);
      const kept = before && days(before.last, latest) <= recentDays ? before : { kgs: [], light: [], reps: [] };
      used.set(e.title, { last: date, kgs: [...kept.kgs, ...sets.map((x) => x.kg)], light: [...kept.light, ...e.sets.map((x) => x.weight_kg ?? 0)], reps: [...kept.reps, ...sets.map((x) => x.reps)] });
      exercises.set(name, { name, hevyTitle: e.title, times: (exercises.get(name)?.times ?? 0) + 1, last: date, sets, weights: [], all: [], usual: 0 });
    }
  }
  for (const e of exercises.values()) {
    const { kgs, light, reps } = used.get(e.hevyTitle)!, heaviest = Math.max(...kgs);
    e.weights = gymWeights(kgs.filter((x) => x >= 0.6 * heaviest));
    e.all = gymWeights([...light, ...e.weights]);
    e.usual = median(reps);
  }
  return { exercises, unknown: [...unknown] };
}

const median = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)]!;

/** The minutes of a real workout that the time for its sets does not explain. `rest` can be a function of the title in Hevy. */
export function fixedMinutes(workouts: HevyWorkout[], rules: Rules, rest: number | ((hevyTitle: string) => number) = 90): { minutes: number; error: number; workouts: number } {
  const p = rules.pace;
  const gaps = workouts.map((w) => {
    const real = (Date.parse(w.end_time) - Date.parse(w.start_time)) / 60000;
    const sets = w.exercises.flatMap(working).length;
    const seconds = w.exercises.flatMap((e) => e.sets.filter((s) => s.reps).map((s) => p.prepareSeconds + s.reps! * p.secondsPerRep + (s.type === "warmup" ? p.warmupRest : typeof rest === "number" ? rest : rest(e.title))));
    return { real, gap: real - (p.scale * seconds.reduce((a, x) => a + x, 0)) / 60, sets };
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

export interface NextWeight {
  kg: number;
  /** The planner knows no weight of this gym above `kg`, and the user is ready for the next one. */
  next: boolean;
  /** `up` after the highest repetitions in every set, `down` when most sets were below the lowest, and `pause` after a long time without the exercise. */
  change: "up" | "same" | "down" | "pause";
  /** Every set was full, but the next step of the gym is big. The weight goes up once each set has this many repetitions. */
  until?: number;
}

/** Repetitions that a set predicts with another weight (the formula of Epley). */
const predicted = (set: { kg: number; reps: number }, kg: number) => 30 * ((set.kg * (1 + set.reps / 30)) / kg - 1);

/**
 * The weight for the next workout, from the sets of the last one. It is always a weight that the gym has.
 * `step` is given only when the steps are sure, as with a barbell or dumbbells. `hold` keeps a weight that would go up.
 */
export function nextWeight(reps: [number, number], logged: LoggedExercise | undefined, options: { step?: number; today?: string; hold?: boolean } = {}): NextWeight | null {
  if (!logged || !logged.weights.length) return null;
  const { step, today } = options, [low, high] = reps, { sets } = logged;
  const used = [...sets].sort((a, b) => sets.filter((x) => x.kg === b.kg).length - sets.filter((x) => x.kg === a.kg).length || b.kg - a.kg)[0]!.kg;
  const now = logged.weights.find((x) => sameWeight(x, used)) ?? used, heaviest = Math.max(now, ...logged.weights);
  const grid = step ? Array.from({ length: Math.round(heaviest / step) + 2 }, (_, i) => now + (i - Math.floor(now / step)) * step).filter((x) => x > 0 && x <= heaviest + step) : logged.weights;
  const worst = (kg: number) => Math.min(...sets.map((s) => predicted(s, kg)));
  const best = grid.filter((x) => worst(x) >= low + 1).at(-1) ?? grid[0]!; // one repetition in reserve
  const at = sets.filter((s) => s.kg >= now || sameWeight(s.kg, now));
  if (at.filter((s) => s.reps < low).length * 2 > at.length) {
    const lower = grid.filter((x) => x < now && !sameWeight(x, now));
    return lower.length ? { kg: Math.min(best, lower.at(-1)!), next: false, change: "down" } : { kg: now, next: false, change: "same" };
  }
  if (today && days(logged.last, today) > 56) return { kg: now, next: false, change: "pause" };
  if (options.hold || !at.every((s) => s.reps >= high)) return { kg: now, next: false, change: "same" };
  const higher = grid.find((x) => x > now && !sameWeight(x, now));
  if (!higher) return { kg: now, next: true, change: "up" };
  // A big step, such as 12 to 14 kg, waits until the sets have more repetitions than the range asks for.
  const ready = (reps: number) => predicted({ kg: now, reps }, higher) >= low - 2;
  const kg = Math.max(best, worst(higher) >= low - 2 ? higher : now);
  if (kg > now) return { kg, next: false, change: "up" };
  let until = high + 1;
  while (!ready(until)) until++;
  return { kg, next: false, change: "same", until };
}

/** The warm-up sets in kilograms. The weights climb, stay clearly below the working weight and are ones that the gym has. */
export function warmupSets(warmup: [number, number][], kg: number, logged?: LoggedExercise, step?: number): { kg: number; reps: number }[] {
  const out: { kg: number; reps: number }[] = [];
  for (const [percent, reps] of warmup) {
    const wanted = (kg * percent) / 100;
    const x = step ? Math.round(wanted / step) * step : (logged?.all ?? []).reduce((a, b) => (Math.abs(b - wanted) < Math.abs(a - wanted) ? b : a), Infinity);
    if (Number.isFinite(x) && x > (out.at(-1)?.kg ?? 0) && x <= 0.9 * kg) out.push({ kg: x, reps });
  }
  return out;
}
