import { IExercise, Exercise_findByNameAndEquipment, Exercise_targetMusclesGroups, Exercise_synergistMusclesGroupMultipliers, Exercise_synergistMusclesGroups, Exercise_getIsUnilateral } from "../../../models/exercise";
import { IPlannerProgramExercise, IPlannerProgramExerciseRepRange, ISetResults, ISetSplit } from "./types";
import { IPlannerEvalResult } from "../plannerExerciseEvaluator";
import { IScreenMuscle, ISettings } from "../../../types";
import { PlannerProgramExercise_sets } from "./plannerProgramExercise";
import { Weight_build } from "../../../models/weight";
import { Muscle_getAvailableMuscleGroups } from "../../../models/muscle";
import { IWorkoutPace, IWorkoutTimeEstimateSet, WorkoutTimeEstimate_dayMs } from "../../../models/workoutTimeEstimate";


type IResultsSetSplit = Omit<ISetResults, "total" | "strength" | "hypertrophy" | "muscleGroup" | "volume">;


export function PlannerStatsUtils_dayApproxTimeMs(
  exercises: IPlannerProgramExercise[],
  restTimer: number,
  settings: ISettings,
  pace?: IWorkoutPace
): number {
  const estimateExercises = exercises
    .filter((e) => !e.notused)
    .map((e) => ({
      superset: e.superset?.name,
      isUnilateral: e.exerciseType != null && Exercise_getIsUnilateral(e.exerciseType, settings),
      sets: PlannerProgramExercise_sets(e).flatMap((set) => {
        const { repRange, timer, setTimer, auto } = set;
        return repRange
          ? Array<IWorkoutTimeEstimateSet>(repRange.numberOfSets).fill({ reps: repRange.maxrep, timer, setTimer, auto })
          : [];
      }),
    }));
  return WorkoutTimeEstimate_dayMs(estimateExercises, {
    rest: restTimer,
    superset: settings.timers.superset ?? undefined,
  }, pace);
}


export function PlannerStatsUtils_calculateSetResults(
  evaluatedDays: IPlannerEvalResult[],
  settings: ISettings
): ISetResults {
  const results: ISetResults = {
    volume: Weight_build(0, settings.units),
    total: 0,
    strength: 0,
    hypertrophy: 0,
    upper: { strength: 0, hypertrophy: 0, frequency: {}, exercises: [] },
    lower: { strength: 0, hypertrophy: 0, frequency: {}, exercises: [] },
    core: { strength: 0, hypertrophy: 0, frequency: {}, exercises: [] },
    push: { strength: 0, hypertrophy: 0, frequency: {}, exercises: [] },
    pull: { strength: 0, hypertrophy: 0, frequency: {}, exercises: [] },
    legs: { strength: 0, hypertrophy: 0, frequency: {}, exercises: [] },
    muscleGroup: {},
  };

  for (const muscleGroup of Muscle_getAvailableMuscleGroups(settings)) {
    results.muscleGroup[muscleGroup] = results.muscleGroup[muscleGroup] || {
      strength: 0,
      hypertrophy: 0,
      frequency: {},
      exercises: [],
    };
  }

  for (let dayIndex = 0; dayIndex < evaluatedDays.length; dayIndex += 1) {
    const day = evaluatedDays[dayIndex];
    if (!day.success) {
      continue;
    }
    for (const plannerExercise of day.data) {
      if (plannerExercise.notused) {
        continue;
      }
      const exercise = Exercise_findByNameAndEquipment(plannerExercise.shortName, settings.exercises);
      if (exercise == null) {
        continue;
      }
      for (const set of PlannerProgramExercise_sets(plannerExercise)) {
        const repRange = set.repRange;
        if (repRange != null) {
          results.total += repRange.numberOfSets;
          if ((repRange.maxrep ?? 0) < 8) {
            results.strength += repRange.numberOfSets;
          } else {
            results.hypertrophy += repRange.numberOfSets;
          }
          if (exercise.types.indexOf("core") !== -1) {
            add(results, "core", repRange, dayIndex, exercise);
          }
          if (exercise.types.indexOf("push") !== -1) {
            add(results, "push", repRange, dayIndex, exercise);
          }
          if (exercise.types.indexOf("pull") !== -1) {
            add(results, "pull", repRange, dayIndex, exercise);
          }
          if (exercise.types.indexOf("legs") !== -1) {
            add(results, "legs", repRange, dayIndex, exercise);
          }
          if (exercise.types.indexOf("upper") !== -1) {
            add(results, "upper", repRange, dayIndex, exercise);
          }
          if (exercise.types.indexOf("lower") !== -1) {
            add(results, "lower", repRange, dayIndex, exercise);
          }
          const targetMuscleGroups = Exercise_targetMusclesGroups(exercise, settings);
          const synergistMusclesGroupMultipliers = Exercise_synergistMusclesGroupMultipliers(exercise, settings);
          for (const muscle of targetMuscleGroups) {
            const synergistMultiplier =
              synergistMusclesGroupMultipliers[muscle] ?? settings.planner.synergistMultiplier;
            addMuscleGroup(results.muscleGroup, muscle, repRange, dayIndex, true, synergistMultiplier, exercise);
          }
          for (const muscle of Exercise_synergistMusclesGroups(exercise, settings)) {
            if (targetMuscleGroups.indexOf(muscle) === -1) {
              const synergistMultiplier =
                synergistMusclesGroupMultipliers[muscle] ?? settings.planner.synergistMultiplier;
              addMuscleGroup(results.muscleGroup, muscle, repRange, dayIndex, false, synergistMultiplier, exercise);
            }
          }
        }
      }
    }
  }
  return results;
}


function add(
  results: IResultsSetSplit,
  key: keyof IResultsSetSplit,
  repRange: IPlannerProgramExerciseRepRange,
  dayIndex: number,
  exercise: IExercise
): void {
  let isStrength = false;
  if ((repRange.maxrep ?? 0) < 8) {
    isStrength = true;
    results[key].strength += repRange.numberOfSets;
  } else {
    results[key].hypertrophy += repRange.numberOfSets;
  }
  results[key].frequency[dayIndex] = true;
  if (results[key].exercises.every((e) => e.exerciseName !== exercise.name)) {
    results[key].exercises.push({
      exerciseName: exercise.name,
      dayIndex: dayIndex,
      isSynergist: false,
      strengthSets: 0,
      hypertrophySets: 0,
    });
  }
  const ex = results[key].exercises.find((e) => e.exerciseName === exercise.name);
  if (ex) {
    if (isStrength) {
      ex.strengthSets += repRange.numberOfSets;
    } else {
      ex.hypertrophySets += repRange.numberOfSets;
    }
  }
}


function addMuscleGroup(
  results: { [k in IScreenMuscle]: ISetSplit },
  key: IScreenMuscle,
  repRange: IPlannerProgramExerciseRepRange,
  dayIndex: number,
  isTarget: boolean,
  synergistMultiplier: number,
  exercise: IExercise
): void {
  synergistMultiplier = synergistMultiplier ?? 0.5;
  let isStrength = false;
  results[key] = results[key] || { strength: 0, hypertrophy: 0, frequency: {}, exercises: [] };
  if ((repRange.maxrep ?? 0) < 8) {
    isStrength = true;
    results[key].strength += isTarget ? repRange.numberOfSets : repRange.numberOfSets * synergistMultiplier;
  } else {
    results[key].hypertrophy += isTarget ? repRange.numberOfSets : repRange.numberOfSets * synergistMultiplier;
  }
  results[key].frequency[dayIndex] = true;
  if (results[key].exercises.every((e) => e.exerciseName !== exercise.name)) {
    results[key].exercises.push({
      exerciseName: exercise.name,
      dayIndex: dayIndex,
      isSynergist: !isTarget,
      strengthSets: 0,
      hypertrophySets: 0,
    });
  }
  const ex = results[key].exercises.find((e) => e.exerciseName === exercise.name);
  if (ex) {
    if (isStrength) {
      ex.strengthSets += isTarget ? repRange.numberOfSets : repRange.numberOfSets * synergistMultiplier;
    } else {
      ex.hypertrophySets += isTarget ? repRange.numberOfSets : repRange.numberOfSets * synergistMultiplier;
    }
  }
}
