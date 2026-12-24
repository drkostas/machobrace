import { IPlannerProgramExercise, IPlannerProgramExerciseEvaluatedSet, IPlannerProgramExerciseEvaluatedSetVariation, IPlannerProgramExerciseSet, IPlannerProgramExerciseSetVariation, IPlannerProgramExerciseWarmupSet, IProgramExerciseProgress, IProgramExerciseProgressType } from "./types";
import { PlannerExerciseEvaluator } from "../plannerExerciseEvaluator";
import type { IPlannerErrorDetails } from "../../../syntaxErrorTypes";
import { ObjectUtils_clone, ObjectUtils_filter } from "../../../utils/object";
import { Weight_build, Weight_buildPct, Weight_eq, Weight_parsePct } from "../../../models/weight";
import { IProgramState, IProgramStateMetadata, ISettings } from "../../../types";
import { equipmentName, IExercise, Exercise_findByName } from "../../../models/exercise";
import { IEither } from "../../../utils/types";


export function PlannerProgramExercise_getExercise(
  plannerExercise: IPlannerProgramExercise,
  settings: ISettings
): IExercise | undefined {
  const exercise = Exercise_findByName(plannerExercise.name, settings.exercises);
  if (exercise == null) {
    return undefined;
  }
  exercise.equipment = plannerExercise.equipment || exercise?.equipment || exercise?.defaultEquipment;
  return exercise;
}


export function PlannerProgramExercise_setVariations(
  exercise: IPlannerProgramExercise
): IPlannerProgramExerciseSetVariation[] {
  const originalSetVariations = exercise.setVariations;
  const reuseSetVariations = exercise.reuse?.exercise?.setVariations;
  const setVariations = (originalSetVariations?.length > 0 ? originalSetVariations : reuseSetVariations) || [];
  return setVariations.length === 0
    ? [{ sets: PlannerProgramExercise_sets(exercise), isCurrent: true }]
    : setVariations;
}


export function PlannerProgramExercise_warmups(
  exercise: IPlannerProgramExercise
): IPlannerProgramExerciseWarmupSet[] | undefined {
  return exercise.resolvedWarmups?.sets ?? exercise.warmupSets ?? exercise.reuse?.exercise?.warmupSets;
}


export function PlannerProgramExercise_evaluateSetVariations(
  exercise: IPlannerProgramExercise,
  setVariations: IPlannerProgramExerciseSetVariation[]
): IPlannerProgramExerciseEvaluatedSetVariation[] {
  const evaluatedSetVariations: IPlannerProgramExerciseEvaluatedSetVariation[] = [];
  for (let i = 0; i < setVariations.length; i++) {
    const sets = PlannerProgramExercise_sets(exercise, i);
    const evaluatedSets: IPlannerProgramExerciseEvaluatedSet[] = [];
    for (const aSet of sets) {
      if (aSet.repRange == null) {
        continue;
      }
      for (let j = 0; j < aSet.repRange.numberOfSets; j++) {
        evaluatedSets.push({
          maxrep: aSet.repRange.maxrep,
          minrep: aSet.repRange.minrep,
          weight: aSet.weight ? aSet.weight : aSet.percentage ? Weight_buildPct(aSet.percentage) : undefined,
          timer: aSet.timer,
          setTimer: aSet.setTimer,
          isOverflowSetTimer: aSet.isOverflowSetTimer,
          auto: aSet.auto,
          rpe: aSet.rpe,
          logRpe: !!aSet.logRpe,
          label: aSet.label,
          isAmrap: !!aSet.repRange.isAmrap,
          isQuickAddSet: !!aSet.repRange.isQuickAddSet,
          askWeight: !!aSet.askWeight,
        });
      }
    }
    evaluatedSetVariations.push({ sets: evaluatedSets, isCurrent: setVariations[i].isCurrent });
  }
  return evaluatedSetVariations;
}


export function PlannerProgramExercise_sets(
  exercise: IPlannerProgramExercise,
  variationIndex?: number
): IPlannerProgramExerciseSet[] {
  const reusedSets = exercise.reuse?.exercise
    ? exercise.reuse?.exercise?.setVariations[
        variationIndex ?? PlannerProgramExercise_currentSetVariationIndex(exercise.reuse?.exercise)
      ]?.sets
    : undefined;
  const reusedGlobals = exercise.reuse?.exercise?.globals || {};
  variationIndex = variationIndex ?? PlannerProgramExercise_currentSetVariationIndex(exercise);
  const currentSets = exercise.setVariations[variationIndex]?.sets;
  const currentGlobals = exercise.globals;
  const sets = currentSets || reusedSets || [];
  return sets.map((aSet) => {
    const set: IPlannerProgramExerciseSet = ObjectUtils_clone(aSet);
    set.rpe = currentGlobals.rpe != null ? currentGlobals.rpe : (set.rpe ?? reusedGlobals.rpe);
    set.timer = currentGlobals.timer != null ? currentGlobals.timer : (set.timer ?? reusedGlobals.timer);
    set.setTimer = currentGlobals.setTimer != null ? currentGlobals.setTimer : (set.setTimer ?? reusedGlobals.setTimer);
    // The overflow `+` modifier is part of the set timer, so a global/override that sets the set timer
    // also dictates the overflow flag (absent `+` means off) - it must not leak from the reused exercise.
    set.isOverflowSetTimer =
      currentGlobals.setTimer != null
        ? !!currentGlobals.isOverflowSetTimer
        : (set.isOverflowSetTimer ?? reusedGlobals.isOverflowSetTimer);
    set.auto = currentGlobals.auto != null ? currentGlobals.auto : (set.auto ?? reusedGlobals.auto);
    if (currentGlobals.weight != null || currentGlobals.percentage != null) {
      if (currentGlobals.weight != null) {
        set.weight = currentGlobals.weight;
        set.percentage = undefined;
      } else {
        set.percentage = currentGlobals.percentage;
        set.weight = undefined;
      }
    } else {
      set.weight = set.weight ?? reusedGlobals.weight;
      set.percentage = set.percentage ?? reusedGlobals.percentage;
    }

    set.logRpe = !!(currentGlobals.rpe != null && currentGlobals.logRpe != null
      ? currentGlobals.logRpe
      : (set.logRpe ?? reusedGlobals.logRpe));
    set.askWeight = !!((currentGlobals.weight != null || currentGlobals.percentage != null) &&
    currentGlobals.askWeight != null
      ? currentGlobals.askWeight
      : (set.askWeight ?? reusedGlobals.askWeight));
    return set;
  });
}


export function PlannerProgramExercise_currentSetVariationIndex(exercise: IPlannerProgramExercise): number {
  const index = exercise.setVariations.findIndex((sv) => sv.isCurrent);
  return index === -1 ? 0 : index;
}


export function PlannerProgramExercise_currentEvaluatedSetVariationIndex(exercise: IPlannerProgramExercise): number {
  const index = exercise.evaluatedSetVariations.findIndex((sv) => sv.isCurrent);
  return index === -1 ? 0 : index;
}


export function PlannerProgramExercise_currentEvaluatedSetVariation(
  exercise: IPlannerProgramExercise
): IPlannerProgramExerciseEvaluatedSetVariation {
  const index = PlannerProgramExercise_currentEvaluatedSetVariationIndex(exercise);
  return exercise.evaluatedSetVariations[index];
}


export function PlannerProgramExercise_currentExerciseVariationIndex(exercise: IPlannerProgramExercise): number {
  const index = (exercise.exerciseVariations ?? []).findIndex((v) => v.isCurrent);
  return index === -1 ? 0 : index;
}


export function PlannerProgramExercise_currentDescriptionIndex(exercise: IPlannerProgramExercise): number {
  const index = exercise.descriptions.values.findIndex((d) => d.isCurrent);
  return index === -1 ? 0 : index;
}


export function PlannerProgramExercise_getProgressScript(exercise: IPlannerProgramExercise): string | undefined {
  if (exercise.progress?.type === "none") {
    return undefined;
  }
  return (
    exercise.progress?.script ??
    exercise.progress?.reuse?.exercise?.progress?.script ??
    exercise.progress?.reuse?.exercise?.progress?.reuse?.exercise?.progress?.script ??
    exercise.reuse?.exercise?.progress?.script ??
    exercise.reuse?.exercise?.progress?.reuse?.exercise?.progress?.script
  );
}


// `visited` only matters while a program is being evaluated: PlannerEvaluator_checkReuseLoops
// rejects reuse loops, but it can't run until every reuse is wired, and the evaluator calls this
// before then. Without the guard a loop is an unbounded recursion that kills the whole process
// instead of failing that one program.
export function PlannerProgramExercise_getState(
  exercise: IPlannerProgramExercise,
  visited?: Set<IPlannerProgramExercise>
): IProgramState {
  if (exercise.progress?.state && !exercise.progress.reuse) {
    return exercise.progress.state;
  } else {
    const seen = visited ?? new Set<IPlannerProgramExercise>();
    if (seen.has(exercise)) {
      return {};
    }
    seen.add(exercise);
    const originalState = exercise.progress?.reuse?.exercise
      ? PlannerProgramExercise_getState(exercise.progress.reuse.exercise, seen)
      : exercise.reuse?.exercise
        ? PlannerProgramExercise_getState(exercise.reuse.exercise, seen)
        : {};

    return { ...originalState, ...exercise.progress?.state };
  }
}


export function PlannerProgramExercise_getOnlyChangedState(exercise: IPlannerProgramExercise): IProgramState {
  const originalState = exercise.progress?.reuse?.exercise
    ? exercise.progress.reuse.exercise.progress?.state || {}
    : exercise.reuse?.exercise
      ? exercise.reuse.exercise.progress?.state || {}
      : {};
  const originalStateMetadata = exercise.progress?.reuse?.exercise
    ? exercise.progress.reuse.exercise.progress?.stateMetadata || {}
    : exercise.reuse?.exercise
      ? exercise.reuse.exercise.progress?.stateMetadata || {}
      : {};
  const state = exercise.progress?.state || {};
  const stateMetadata = exercise.progress?.stateMetadata || {};
  return ObjectUtils_filter(
    state,
    (key, value) =>
      originalState[key] == null ||
      !Weight_eq(originalState[key], value) ||
      originalStateMetadata[key]?.userPrompted !== stateMetadata[key]?.userPrompted
  ) as IProgramState;
}


export function PlannerProgramExercise_getStateMetadata(
  exercise: IPlannerProgramExercise,
  visited?: Set<IPlannerProgramExercise>
): IProgramStateMetadata {
  if (exercise.progress?.stateMetadata && !exercise.progress.reuse) {
    return exercise.progress.stateMetadata;
  } else {
    const seen = visited ?? new Set<IPlannerProgramExercise>();
    if (seen.has(exercise)) {
      return {};
    }
    seen.add(exercise);
    const originalState = exercise.progress?.reuse?.exercise
      ? PlannerProgramExercise_getStateMetadata(exercise.progress.reuse.exercise, seen)
      : exercise.reuse?.exercise
        ? PlannerProgramExercise_getStateMetadata(exercise.reuse.exercise, seen)
        : {};

    return { ...originalState, ...exercise.progress?.stateMetadata };
  }
}


export function PlannerProgramExercise_getUpdateScript(exercise: IPlannerProgramExercise): string | undefined {
  return (
    exercise.update?.script ??
    exercise.update?.reuse?.exercise?.update?.script ??
    exercise.update?.reuse?.exercise?.update?.reuse?.exercise?.update?.script ??
    exercise.reuse?.exercise?.update?.script ??
    exercise.reuse?.exercise?.update?.reuse?.exercise?.update?.script
  );
}


function buildDpScript(): string {
  return `for (var.i in completedReps) {
  if (weights[var.i] == 0 && completedWeights[var.i] != 0) {
    weights[var.i] = completedWeights[var.i]
  }
}
if (completedReps >= reps && completedRPE <= RPE) {
  if (completedReps >= state.maxReps) {
    reps = state.minReps
    for (var.i in completedReps) {
      var.isInitial = weights[var.i] == 0 && completedWeights[var.i] != 0
      if (var.isInitial) {
        weights[var.i] = completedWeights[var.i] + state.increment
      } else {
        weights[var.i] += (completedWeights[var.i] - weights[var.i]) + state.increment
      }
    }
  } else {
    for (var.i in completedReps) {
      reps[var.i] = completedReps[var.i] + 1 > state.maxReps ?
        state.maxReps :
        completedReps[var.i] + 1
    }
  }
}`;
}


export function PlannerProgramExercise_buildDpRangeScript(): string {
  return `for (var.i in completedReps) {
  if (weights[var.i] == 0 && completedWeights[var.i] != 0) {
    weights[var.i] = completedWeights[var.i]
  }
}
if (completedReps >= reps && completedRPE <= RPE) {
  minReps = state.minReps
  for (var.i in completedReps) {
    var.isInitial = weights[var.i] == 0 && completedWeights[var.i] != 0
    if (var.isInitial) {
      weights[var.i] = completedWeights[var.i] + state.increment
    } else {
      weights[var.i] += (completedWeights[var.i] - weights[var.i]) + state.increment
    }
  }
} else {
  for (var.i in completedReps) {
    minReps[var.i] = completedReps[var.i] + 1 > reps[var.i] ?
      reps[var.i] :
      completedReps[var.i] + 1
  }
}`;
}


export function PlannerProgramExercise_buildProgress(
  type: IProgramExerciseProgressType,
  args: string[],
  opts: {
    reuseFullname?: string;
    script?: string;
  } = {}
): IEither<IProgramExerciseProgress, { message: string; details: IPlannerErrorDetails }> {
  switch (type) {
    case "none": {
      return {
        success: true,
        data: {
          type: "none",
          state: {},
          stateMetadata: {},
        },
      };
    }
    case "lp": {
      const increment = args[0] ? Weight_parsePct(args[0]) : Weight_build(0, "lb");
      const decrement = args[3] ? Weight_parsePct(args[3]) : Weight_build(0, "lb");
      const state: IProgramState = {
        increment: increment ?? Weight_build(0, "lb"),
        successes: args[1] ? parseInt(args[1], 10) : 1,
        successCounter: args[2] ? parseInt(args[2], 10) : 0,
        decrement: decrement ?? Weight_build(0, "lb"),
        failures: args[4] ? parseInt(args[4], 10) : (decrement?.value ?? 0) > 0 ? 1 : 0,
        failureCounter: args[5] ? parseInt(args[5], 10) : 0,
      };
      const script = `for (var.i in completedReps) {
  if (weights[var.i] == 0 && completedWeights[var.i] != 0) {
    weights[var.i] = completedWeights[var.i]
  }
}
if (completedReps >= reps && completedRPE <= RPE) {
  state.successCounter += 1
  if (state.successCounter >= state.successes) {
    for (var.i in completedReps) {
      var.isInitial = weights[var.i] == 0 && completedWeights[var.i] != 0
      if (var.isInitial) {
        weights[var.i] = completedWeights[var.i] + state.increment
      } else {
        weights[var.i] += (completedWeights[var.i] - weights[var.i]) + state.increment
      }
    }
    state.successCounter = 0
    state.failureCounter = 0
  }
}
if (state.decrement > 0 && state.failures > 0) {
  if (!(completedReps >= minReps && completedRPE <= RPE)) {
    state.failureCounter += 1
    if (state.failureCounter >= state.failures) {
      weights -= state.decrement
      state.failureCounter = 0
      state.successCounter = 0
    }
  }
}`;
      return {
        success: true,
        data: {
          type: "lp",
          state,
          stateMetadata: {},
          script,
        },
      };
    }
    case "dp": {
      const increment = args[0] ? Weight_parsePct(args[0]) : Weight_build(0, "lb");
      const state: IProgramState = {
        increment: increment ?? Weight_build(0, "lb"),
        minReps: args[1] ? parseInt(args[1], 10) : 0,
        maxReps: args[2] ? parseInt(args[2], 10) : 0,
      };
      const script = buildDpScript();
      return {
        success: true,
        data: {
          type: "dp",
          state,
          stateMetadata: {},
          script,
        },
      };
    }
    case "sum": {
      const increment = args[1] ? Weight_parsePct(args[1]) : Weight_build(0, "lb");
      const state: IProgramState = {
        reps: args[0] ? parseInt(args[0], 10) : 0,
        increment: increment ?? Weight_build(0, "lb"),
      };
      const script = `for (var.i in completedReps) {
if (weights[var.i] == 0 && completedWeights[var.i] != 0) {
  weights[var.i] = completedWeights[var.i]
}
}
if (sum(completedReps) >= state.reps) {
for (var.i in completedReps) {
  weights[var.i] = completedWeights[var.i] + state.increment
}
}`;
      return {
        success: true,
        data: {
          type: "sum",
          state,
          stateMetadata: {},
          script,
        },
      };
    }
    case "custom": {
      const script = opts.script;
      let error: { message: string; details: IPlannerErrorDetails } | undefined;
      const { state, stateMetadata } = PlannerExerciseEvaluator.fnArgsToStateVars(args, (message, value) => {
        error = { message, details: { type: "invalidStateVariable", data: { value } } };
      });
      if (error) {
        return {
          success: false,
          error,
        };
      }
      return {
        success: true,
        data: {
          type: "custom",
          state,
          stateMetadata,
          script,
          reuse: opts.reuseFullname ? { fullName: opts.reuseFullname, source: "specific" } : undefined,
        },
      };
    }
  }
}


export function PlannerProgramExercise_shortNameFromFullName(fullName: string, settings: ISettings): string {
  const { name, equipment } = PlannerExerciseEvaluator.extractNameParts(fullName, settings.exercises);
  const shortName = `${name}${equipment ? `, ${equipmentName(equipment)}` : ""}`;
  return shortName;
}
