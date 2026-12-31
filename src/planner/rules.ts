import type { IScreenMuscle } from "../liftosaur/types";
import type { IWorkoutPace } from "../liftosaur/models/workoutTimeEstimate";
import type { Kind, SetStyle } from "./sets";

/** Every number that shapes a week. Pass a partial copy to `planWeek` to change any of them. */
export interface Rules {
  /** Weekly sets that each muscle should reach. Below `floor` is much worse than below `target`. */
  floor: number;
  target: number;
  max: number;
  /** Extra weekly sets for a muscle the user wants to train more, and the lower goal for one they want to train less. */
  moreSets: number;
  lessTarget: number;
  /** Useful sets for one muscle in one workout. */
  maxPerDay: number;
  /** Days a week that each muscle should be trained. */
  frequency: number;
  /** What a set counts for a muscle that only helps. */
  helperShare: number;
  setsPerExercise: { min: number; max: number };
  exercisesPerDay: number;
  /** Exercises with the same main muscle in one workout. The abs always get one. */
  sameMusclePerDay: number;
  pace: IWorkoutPace & {
    /** Minutes of a workout that do not depend on the sets, for example the warm-up. */
    fixedMinutes: number;
    /** The most fixed minutes taken from the person's own log. Longer breaks than that are not part of every workout. */
    fixedAtMost: number;
    /** Real minutes for each estimated minute. */
    scale: number;
    /** Repetitions that a set usually has above the lowest number of its range. */
    repsAbove: number;
    /** Seconds of rest after a warm-up set. */
    warmupRest: number;
  };
  /** Exercises that tire the whole body, whatever the equipment. A workout has at most `hardPerDay` of them. */
  hard: string[];
  hardPerDay: number;
  /** Other lifts that need a long rest and a real warm-up. */
  heavy: string[];
  /** Exercises for one muscle, which need little rest and no warm-up of their own. */
  small: string[];
  /** Exercises that are done with few repetitions and more weight. */
  lowReps: string[];
  ranges: { low: [number, number]; high: [number, number] };
  styles: Record<Kind, SetStyle>;
  /** How alike two exercises must be (0 to 1, by the muscles they train) before one can replace the other. */
  similar: number;
  /** A week with fewer sets comes after `weeks` weeks with at least `workouts` workouts and no break of `rest` days. It has `days` days and this `share` of the sets. */
  lighter: { weeks: number; workouts: number; rest: number; days: number; share: number };
  /** Heavy leg work waits when a run or another sport for the legs of at least `minutes` minutes ended less than `hours` hours ago. */
  legsAfterSport: { hours: number; minutes: number };
  /** Exercises that may be added to one workout. */
  addedPerDay: number;
  /** An added exercise trains at most this many of the muscles below. Heavy lifts are never added to collect sets. */
  addedMuscles: number;
  /** How much each problem costs. The planner looks for the week with the lowest sum. */
  cost: {
    /** For each set below `floor`, and below `target`. The first sets of a muscle bring the most. */
    belowFloor: number;
    belowTarget: number;
    /** For each set below the goal of a muscle the user wants to train more. */
    belowMore: number;
    aboveMax: number;
    missingDay: number;
    /** A muscle that the program trains directly and the week only through helping. */
    noDirect: number;
    /** Leaving out the first exercise of a workout. Each later one costs `droppedStep` less, down to `droppedLast`. */
    droppedFirst: number;
    droppedStep: number;
    droppedLast: number;
    /** Another exercise in the place of the one in the program, and what each bit of difference adds. */
    replaced: number;
    /** The same, when the user already does the exercise of the program. */
    replacedKnown: number;
    different: number;
    /** An extra exercise. */
    added: number;
    /** An exercise on another day than in the program. */
    moved: number;
    /** One set more or less than the program. */
    changedSet: number;
    /** The same exercise on two days. */
    repeated: number;
    /** An exercise with only two sets. */
    twoSets: number;
    /** The same for a hard or heavy exercise, which already needs a warm-up. */
    twoSetsHeavy: number;
    /** An exercise that the user has not logged lately. */
    unknown: number;
    /** The most that an exercise costs when the user does it seldom (see `liking`). */
    seldom: number;
  };
  /** Muscles with a weekly goal. */
  muscles: IScreenMuscle[];
  solverSeconds: number;
}

/**
 * The set ranges, the limit for one workout, the frequency and the share of a helping muscle are Liftosaur's
 * own values (`models/muscleRangePresets.ts` and `models/settings.ts`), where the studies are named.
 */
export const defaultRules: Rules = {
  floor: 6,
  target: 10,
  max: 18,
  moreSets: 4,
  lessTarget: 4,
  maxPerDay: 11,
  frequency: 2,
  helperShare: 0.5,
  setsPerExercise: { min: 2, max: 4 },
  exercisesPerDay: 6,
  sameMusclePerDay: 2,
  pace: { secondsPerRep: 7, prepareSeconds: 20, fixedMinutes: 0, fixedAtMost: 10, scale: 1, repsAbove: 2, warmupRest: 45 },
  hard: ["Squat", "Leg Press", "Deadlift", "Good Morning", "Lunge"],
  hardPerDay: 1,
  heavy: ["Bench Press"],
  small: ["Curl", "Raise", "Fly", "Extension", "Pushdown", "Kickback", "Crunch", "Calf", "Shrug", "Adductor", "Abductor", "Sit Up", "Plank"],
  lowReps: ["Squat", "Bench Press"],
  ranges: { low: [6, 8], high: [12, 15] },
  // Rests above 60 seconds help growth a little, and above 90 no more was found (Singer 2024, doi 10.3389/fspor.2024.1429789).
  // The hard exercises get more, so that the weight does not have to go down from set to set.
  styles: {
    hard: { reps: [8, 12], rest: 150, warmup: [[50, 8], [75, 5]] },
    heavy: { reps: [8, 12], rest: 120, warmup: [[50, 8], [75, 5]] },
    compound: { reps: [8, 12], rest: 90, warmup: [[60, 8]] },
    small: { reps: [8, 12], rest: 60, warmup: [] },
  },
  similar: 0.8,
  // 246 strength athletes took one every 5.6 weeks, for 6.4 days (Rogerson 2024, doi 10.1186/s40798-024-00691-y).
  // A week without any training cost strength (Coleman 2024, doi 10.7717/peerj.16777), so this one keeps the exercises and the weights.
  lighter: { weeks: 5, workouts: 15, rest: 7, days: 7, share: 0.5 },
  // Legs did fewer repetitions 4 and 8 hours after endurance training, and as many as usual after 24 (Sporer 2003, 16 men, doi 10.1519/1533-4287(2003)017<0638:eoaeos>2.0.co;2).
  legsAfterSport: { hours: 24, minutes: 20 },
  addedPerDay: 1,
  addedMuscles: 3,
  cost: { belowFloor: 20, belowTarget: 4, belowMore: 30, aboveMax: 12, missingDay: 15, noDirect: 30, droppedFirst: 60, droppedStep: 8, droppedLast: 12, replaced: 6, replacedKnown: 18, different: 20, added: 10, moved: 3, changedSet: 1, repeated: 10, twoSets: 5, twoSetsHeavy: 25, unknown: 12, seldom: 10 },
  muscles: ["chest", "lats", "upperBack", "frontDelts", "sideDelts", "rearDelts", "biceps", "triceps", "quadriceps", "hamstrings", "glutes", "calves", "abs"],
  solverSeconds: 20,
};

export type RuleChanges = Partial<Omit<Rules, "pace" | "cost" | "setsPerExercise" | "lighter">> & {
  pace?: Partial<Rules["pace"]>;
  cost?: Partial<Rules["cost"]>;
  setsPerExercise?: Partial<Rules["setsPerExercise"]>;
  lighter?: Partial<Rules["lighter"]>;
};

export function rulesWith(c: RuleChanges = {}): Rules {
  const d = defaultRules;
  return { ...d, ...c, pace: { ...d.pace, ...c.pace }, cost: { ...d.cost, ...c.cost }, setsPerExercise: { ...d.setsPerExercise, ...c.setsPerExercise }, lighter: { ...d.lighter, ...c.lighter } };
}
