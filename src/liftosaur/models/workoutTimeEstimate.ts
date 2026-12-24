export interface IWorkoutTimeEstimateSet {
  reps?: number;
  timer?: number;
  setTimer?: number;
  auto?: boolean;
}


export interface IWorkoutTimeEstimateExercise {
  superset?: string;
  isUnilateral?: boolean;
  sets: IWorkoutTimeEstimateSet[];
}


export interface IWorkoutTimeEstimateTimers {
  rest: number;
  superset?: number;
}


// How long a set takes. `prepare` is the time to get ready for it.
export interface IWorkoutPace {
  /** 1 when the user moves both arms together in an exercise that also works with one arm at a time. */
  sides?: 1 | 2;
  secondsPerRep: number;
  prepareSeconds: number;
}

export const WorkoutTimeEstimate_defaultPace: IWorkoutPace = { secondsPerRep: 7, prepareSeconds: 20 };


function setWorkMs(set: IWorkoutTimeEstimateSet, isUnilateral: boolean | undefined, pace: IWorkoutPace): number {
  const prepare = set.auto ? 0 : pace.prepareSeconds;
  const sideWork = set.setTimer != null ? set.setTimer : (set.reps ?? 0) * pace.secondsPerRep;
  const sides = isUnilateral ? (pace.sides ?? 2) : 1;
  return (prepare + sideWork * sides) * 1000;
}


export interface IWorkoutTimeEstimateParts {
  workMs: number;
  restMs: number;
}


export function WorkoutTimeEstimate_dayMs(
  exercises: IWorkoutTimeEstimateExercise[],
  timers: IWorkoutTimeEstimateTimers,
  pace: IWorkoutPace = WorkoutTimeEstimate_defaultPace
): number {
  const parts = WorkoutTimeEstimate_dayParts(exercises, timers, pace);
  return parts.workMs + parts.restMs;
}


export function WorkoutTimeEstimate_dayParts(
  exercises: IWorkoutTimeEstimateExercise[],
  timers: IWorkoutTimeEstimateTimers,
  pace: IWorkoutPace = WorkoutTimeEstimate_defaultPace
): IWorkoutTimeEstimateParts {
  let workMs = 0;
  let restMs = 0;
  for (const exercise of exercises) {
    const rest = defaultRest(exercise, timers);
    for (const set of exercise.sets) {
      workMs += setWorkMs(set, exercise.isUnilateral, pace);
      restMs += (set.timer ?? rest) * 1000;
    }
  }
  return { workMs, restMs };
}


// Mirrors the rest Progress_startTimer starts after each set, so the estimate matches the workout.
function defaultRest(exercise: IWorkoutTimeEstimateExercise, timers: IWorkoutTimeEstimateTimers): number {
  return exercise.superset != null ? (timers.superset ?? timers.rest) : timers.rest;
}
