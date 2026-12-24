import type { Line } from "./library";
import type { Rules } from "./rules";

export type Kind = "hard" | "heavy" | "compound" | "small";
export interface SetStyle {
  /** The lowest and the highest repetitions of a set. */
  reps: [number, number];
  /** Seconds of rest after a working set. */
  rest: number;
  /** Warm-up sets, each as a percentage of the working weight and its repetitions. */
  warmup: [number, number][];
}

/** `Squat` matches "Squat", "Squat, Dumbbell" and "Front Squat". */
const names = (list: string[], exercise: string) => { const n = ` ${exercise.toLowerCase().replace(/,/g, " ")} `; return list.some((x) => n.includes(` ${x.toLowerCase()} `)); };

/** True for exercises that tire the whole body. Dumbbells in the place of the barbell do not change that. */
export const isHard = (exercise: string, rules: Rules) => names(rules.hard, exercise) && !names(["calf", "calves"], exercise);

export function kindOf(exercise: string, rules: Rules): Kind {
  if (isHard(exercise, rules)) return "hard";
  if (names(rules.heavy, exercise)) return "heavy";
  return names(rules.small, exercise) ? "small" : "compound";
}

/**
 * How to do the sets of one exercise. `usual` is the number of repetitions that the user mostly does with it.
 * A small exercise gets the higher range when the user already trains it that way.
 */
export function styleFor(exercise: string, rules: Rules, usual?: number): SetStyle {
  const kind = kindOf(exercise, rules), style = { ...rules.styles[kind] };
  if (names(rules.lowReps, exercise)) style.reps = rules.ranges.low;
  else if (kind === "small" && (usual ?? 15) > 12) style.reps = rules.ranges.high;
  return style;
}

/** A line of the plan with that style. The weight goes up by `step` kg after the highest repetitions in every set. */
export function lineFor(exercise: string, rules: Rules, step: number, usual?: number): Line {
  const { reps, rest, warmup } = styleFor(exercise, rules, usual);
  return { name: exercise, sets: 3, reps: reps[0], rest, warmup, progress: `dp(${step}kg, ${reps[0]}, ${reps[1]})` };
}
