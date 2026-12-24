import { Exercise_onerm, Exercise_get, Exercise_getIsUnilateral, Exercise_toKey, Exercise_fullName } from "./exercise";
import { Weight_build, Weight_buildAny, Weight_eq, Weight_lt, Weight_increment, Weight_isPct, Weight_buildPct, Weight_decrement, Weight_is, Weight_round, Weight_roundConvertTo, Weight_getTrainingMax, Weight_getOneRepMax, Weight_rpeMultiplier, Weight_convertToWeight, Weight_op, Weight_roundWarmup } from "./weight";
import { ObjectUtils_clone } from "../utils/object";
import { ScriptRunner } from "../parser";
import { IWeight, IHistoryEntry, ISettings, IHistoryRecord, IExerciseType, IProgramState, ISet, IDayData, IUnit, IStats } from "../types";
import { IPercentage } from "../types";
import { Rm1Formula_fromSettings } from "./rm1Formula";
import { CollectionUtils_compact, CollectionUtils_findIndexReverse } from "../utils/collection";
import { Equipment_getUnitForExerciseType, Equipment_getUnitOrDefaultForExerciseType } from "./equipment";
import { IByTag } from "../pages/planner/plannerEvaluator";
import { IPlannerProgramExercise } from "../pages/planner/models/types";
import { PlannerProgramExercise_getUpdateScript, PlannerProgramExercise_getState, PlannerProgramExercise_currentEvaluatedSetVariationIndex, PlannerProgramExercise_currentExerciseVariationIndex, PlannerProgramExercise_currentDescriptionIndex, PlannerProgramExercise_warmups } from "../pages/planner/models/plannerProgramExercise";
import { WarmupScheme_reconcile } from "./warmupScheme";
import { UidFactory_generateUid } from "../utils/generator";
import { Stats_getCurrentMovingAverageBodyweight } from "./stats";
import { LiftoscriptSetWrites_canWrite } from "./liftoscriptSetWrites";
import type { IProgressScriptFunctions, IScriptBindings } from "../liftoscriptFns";
import type { ILiftoscriptScalar } from "../liftoscriptEvaluator";
import { LiftoscriptPrint_formatLine } from "../liftoscriptPrint";
import { LiftoscriptExerciseName_isExercise, LiftoscriptExerciseName_isProgramExercise } from "../liftoscriptExerciseName";
import { ILiftoscriptRandomState, LiftoscriptRandom_init, LiftoscriptRandom_int, LiftoscriptRandom_seed } from "../liftoscriptRandom";


export interface IScriptFnContext {
  prints: string[];
  unit: IUnit;
  exerciseType?: IExerciseType;
  entryExercise?: IExerciseType;
  programExerciseKey?: string;
  random?: ILiftoscriptRandomState;
}


export function Progress_scriptExerciseContext(
  entry: IHistoryEntry,
  programExercise: IPlannerProgramExercise
): Required<Pick<IScriptFnContext, "entryExercise" | "programExerciseKey">> {
  return { entryExercise: entry.exercise, programExerciseKey: programExercise.key };
}


type IScriptArg = number | IWeight | IPercentage;


function applyRounding(num: IScriptArg | undefined, rounder: (n: number) => number): IScriptArg {
  if (num == null) {
    return 0;
  }
  return typeof num === "number" ? rounder(num) : Weight_buildAny(rounder(num.value), num.unit);
}


function isScriptValue(v: unknown): v is IScriptArg {
  return typeof v === "number" || Weight_is(v) || Weight_isPct(v);
}


function flattenScriptArgs(args: unknown[]): IScriptArg[] {
  const result: IScriptArg[] = [];
  for (const arg of args) {
    if (Array.isArray(arg)) {
      for (const item of arg) {
        if (isScriptValue(item)) {
          result.push(item);
        }
      }
    } else if (isScriptValue(arg)) {
      result.push(arg);
    }
  }
  return result;
}


function sum(args: unknown[]): IWeight | IPercentage | number {
  const flat = flattenScriptArgs(args);
  if (flat.length === 0) {
    return 0;
  }
  return flat.reduce<IScriptArg>((acc, a) => Weight_op(undefined, acc, a, (x, y) => x + y), 0);
}


function min(args: unknown[]): IWeight | IPercentage | number {
  const flat = flattenScriptArgs(args);
  if (flat.length === 0) {
    return 0;
  }
  return flat.reduce<IScriptArg>((acc, a) => (Weight_lt(a, acc) ? a : acc), flat[0]);
}


function max(args: unknown[]): IWeight | IPercentage | number {
  const flat = flattenScriptArgs(args);
  if (flat.length === 0) {
    return 0;
  }
  return flat.reduce<IScriptArg>((acc, a) => (Weight_lt(acc, a) ? a : acc), flat[0]);
}


function zeroOrGte(a: (IWeight | number | undefined | null)[], b: (IWeight | number | undefined | null)[]): boolean {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const aVal = a[i];
    const bVal = b[i];
    if (aVal != null && bVal != null && !Weight_eq(aVal, 0) && Weight_lt(aVal, bVal)) {
      return false;
    }
  }
  return true;
}


export function Progress_createEmptyScriptBindings(
  dayData: IDayData,
  settings: ISettings,
  exercise?: IExerciseType,
  label?: string
): IScriptBindings {
  const rm1 = exercise ? Exercise_onerm(exercise, settings) : Weight_build(0, "lb");
  return {
    exercise: exercise ? Exercise_fullName(Exercise_get(exercise, settings.exercises), settings, label) : "",
    day: dayData.day,
    week: dayData.week ?? 1,
    dayInWeek: dayData.dayInWeek ?? dayData.day,
    completedWeights: [],
    originalWeights: [],
    weights: [],
    reps: [],
    minReps: [],
    RPE: [],
    amraps: [],
    logrpes: [],
    askweights: [],
    completedReps: [],
    completedRepsLeft: [],
    completedRPE: [],
    isCompleted: [],
    timers: [],
    setTime: [],
    completedSetTime: [],
    completedSetTimeLeft: [],
    w: [],
    r: [],
    cr: [],
    cw: [],
    mr: [],
    programNumberOfSets: 0,
    numberOfSets: 0,
    completedNumberOfSets: 0,
    ns: 0,
    setVariationIndex: 1,
    exerciseVariationIndex: 1,
    descriptionIndex: 1,
    bodyweight: Weight_build(0, settings.units),
    setIndex: 1,
    rm1,
    ...Progress_emptyWarmupBindings(),
  };
}


export function Progress_emptyWarmupBindings(): Pick<
  IScriptBindings,
  | "warmupWeights"
  | "warmupReps"
  | "warmupTimers"
  | "numberOfWarmupSets"
  | "completedWarmupWeights"
  | "completedWarmupReps"
  | "completedNumberOfWarmupSets"
  | "isWarmupCompleted"
> {
  return {
    warmupWeights: [],
    warmupReps: [],
    warmupTimers: [],
    numberOfWarmupSets: 0,
    completedWarmupWeights: [],
    completedWarmupReps: [],
    completedNumberOfWarmupSets: 0,
    isWarmupCompleted: [],
  };
}


export function Progress_createScriptBindings(
  dayData: IDayData,
  entry: IHistoryEntry,
  settings: ISettings,
  programNumberOfSets: number,
  bodyweight: IWeight | undefined,
  setIndex?: number,
  setVariationIndex?: number,
  descriptionIndex?: number,
  exerciseVariationIndex?: number,
  label?: string
): IScriptBindings {
  const bindings = Progress_createEmptyScriptBindings(dayData, settings, entry.exercise, label);
  for (const set of entry.sets) {
    bindings.weights.push(set.weight);
    bindings.originalWeights.push(set.originalWeight ?? Weight_build(0, settings.units));
    bindings.reps.push(set.reps);
    bindings.minReps.push(set.minReps);
    bindings.completedReps.push(set.completedReps);
    bindings.completedRepsLeft.push(set.completedRepsLeft);
    bindings.completedRPE.push(set.completedRpe);
    bindings.completedWeights.push(set.completedWeight);
    bindings.RPE.push(set.rpe);
    bindings.amraps.push(set.isAmrap ? 1 : undefined);
    bindings.logrpes.push(set.logRpe ? 1 : undefined);
    bindings.askweights.push(set.askWeight ? 1 : undefined);
    bindings.timers.push(set.timer);
    bindings.setTime.push(set.setTimer);
    bindings.completedSetTime.push(set.completedSetTimer);
    bindings.completedSetTimeLeft.push(set.completedSetTimerLeft);
    bindings.isCompleted.push(set.isCompleted ? 1 : 0);
  }
  for (const set of entry.warmupSets) {
    bindings.warmupWeights.push(set.weight);
    bindings.warmupReps.push(set.reps);
    bindings.warmupTimers.push(set.timer);
    bindings.completedWarmupWeights.push(set.completedWeight);
    bindings.completedWarmupReps.push(set.completedReps);
    bindings.isWarmupCompleted.push(set.isCompleted ? 1 : 0);
  }
  bindings.numberOfWarmupSets = entry.warmupSets.length;
  bindings.completedNumberOfWarmupSets = entry.warmupSets.filter((s) => s.isCompleted).length;
  bindings.w = bindings.weights;
  bindings.r = bindings.reps;
  bindings.cr = bindings.completedReps;
  bindings.cw = bindings.completedWeights;
  bindings.mr = bindings.minReps;
  bindings.ns = entry.sets.length;
  bindings.programNumberOfSets = programNumberOfSets;
  bindings.numberOfSets = entry.sets.length;
  bindings.completedNumberOfSets = entry.sets.filter((s) => s.isCompleted).length;
  bindings.setIndex = setIndex ?? 1;
  bindings.setVariationIndex = setVariationIndex ?? 1;
  bindings.exerciseVariationIndex = exerciseVariationIndex ?? 1;
  bindings.descriptionIndex = descriptionIndex ?? 1;
  bindings.bodyweight = bodyweight ?? Weight_build(0, settings.units);
  return bindings;
}


export function Progress_createScriptFunctions(settings: ISettings): IProgressScriptFunctions {
  function toWeight(value: IWeight | number): IWeight {
    return Weight_is(value) ? value : Weight_build(value, settings.units);
  }

  function increment(vals: IWeight | IPercentage | number, context: IScriptFnContext): IWeight | IPercentage | number {
    if (typeof vals === "number") {
      const weight = Weight_build(vals, context.unit);
      return Weight_increment(weight, settings, context.exerciseType);
    } else if (Weight_isPct(vals)) {
      return Weight_buildPct(vals.value + 1);
    } else {
      return Weight_increment(vals, settings, context.exerciseType);
    }
  }

  function decrement(vals: IWeight | IPercentage | number, context: IScriptFnContext): IWeight | IPercentage | number {
    if (typeof vals === "number") {
      const weight = Weight_build(vals, context.unit);
      return Weight_decrement(weight, settings, context.exerciseType);
    } else if (Weight_isPct(vals)) {
      return Weight_buildPct(vals.value - 1);
    } else {
      return Weight_decrement(vals, settings, context.exerciseType);
    }
  }

  const fns: IProgressScriptFunctions = {
    roundWeight: ([num], context) => {
      const unit = Equipment_getUnitForExerciseType(settings, context?.exerciseType);
      return Weight_round(toWeight(num), settings, unit ?? settings.units, context?.exerciseType);
    },
    roundConvertWeight: ([num], context) => {
      const unit = Equipment_getUnitForExerciseType(settings, context?.exerciseType);
      return Weight_roundConvertTo(toWeight(num), settings, unit ?? settings.units, context?.exerciseType);
    },
    calculateTrainingMax: ([weight, reps]) => {
      return Weight_getTrainingMax(toWeight(weight), reps || 0, settings);
    },
    calculate1RM: ([weight, reps]) => {
      return Weight_getOneRepMax(toWeight(weight), reps, Rm1Formula_fromSettings(settings));
    },
    rpeMultiplier: ([repsRaw, rpeRaw]) => {
      const reps = Weight_is(repsRaw) ? repsRaw.value : repsRaw;
      const rpe = rpeRaw == null ? 10 : Weight_is(rpeRaw) ? rpeRaw.value : rpeRaw;
      return Weight_rpeMultiplier(reps, rpe, Rm1Formula_fromSettings(settings));
    },
    floor: ([num]) => applyRounding(num, Math.floor),
    ceil: ([num]) => applyRounding(num, Math.ceil),
    round: ([num]) => applyRounding(num, Math.round),
    random: ([lo, hi], context) => {
      context.random ??= LiftoscriptRandom_init(0);
      return LiftoscriptRandom_int(context.random, lo, hi);
    },
    sum: (args) => sum(args),
    min: (args) => min(args),
    max: (args) => max(args),
    increment: ([vals], context) => increment(vals, context),
    decrement: ([vals], context) => decrement(vals, context),
    zeroOrGte: ([a, b]) => zeroOrGte(a, b),
    print: (args, context) => {
      // flat() without filtering: booleans must survive so `if (print(cond))` keeps working.
      const flatArgs: ILiftoscriptScalar[] = [...args.flat()].map((arg) => arg ?? 0);
      context.prints = context.prints || [];
      context.prints.push(LiftoscriptPrint_formatLine(flatArgs));
      return flatArgs[0] ?? 0;
    },
    isProgramExercise: ([pattern], context) => {
      if (context.programExerciseKey == null) {
        return false;
      }
      return LiftoscriptExerciseName_isProgramExercise(pattern, context.programExerciseKey, settings.exercises);
    },
    isExercise: ([pattern], context) => {
      if (context.entryExercise == null) {
        return false;
      }
      return LiftoscriptExerciseName_isExercise(pattern, context.entryExercise, settings.exercises);
    },
    sets: ([from, to, minReps, reps, isAmrap, weight, timer, rpe, logRpe], context, bindings) => {
      for (let i = 0; i < bindings.numberOfSets; i++) {
        if (i >= from - 1 && i < to) {
          const weightValue = Weight_convertToWeight(bindings.rm1, weight, context.unit);
          bindings.minReps[i] = reps !== minReps ? minReps : undefined;
          bindings.reps[i] = reps;
          bindings.originalWeights[i] = weightValue;
          bindings.weights[i] = Weight_round(weightValue, settings, context.unit, context.exerciseType);
          bindings.RPE[i] = rpe !== 0 ? rpe : undefined;
          bindings.amraps[i] = isAmrap !== 0 ? 1 : 0;
          bindings.logrpes[i] = logRpe !== 0 ? 1 : 0;
          bindings.timers[i] = timer !== 0 ? timer : undefined;
        }
      }
      return to - from;
    },
  };
  return fns;
}


export function Progress_runUpdateScriptForEntry(
  entry: IHistoryEntry,
  dayData: IDayData,
  programExercise: IPlannerProgramExercise,
  otherStates: IByTag<IProgramState>,
  setIndex: number,
  settings: ISettings,
  stats: IStats,
  startTime: number,
  baselineEntry?: IHistoryEntry
): IHistoryEntry {
  const result = runUpdateScript(entry, dayData, programExercise, otherStates, setIndex, settings, stats, startTime);
  if (setIndex !== -1 || result.entry.changed) {
    return result.entry;
  }
  return WarmupScheme_reconcile(
    baselineEntry ?? entry,
    result.entry,
    PlannerProgramExercise_warmups(programExercise),
    settings,
    result.didWriteWarmups
  );
}


function runUpdateScript(
  entry: IHistoryEntry,
  dayData: IDayData,
  programExercise: IPlannerProgramExercise,
  otherStates: IByTag<IProgramState>,
  setIndex: number,
  settings: ISettings,
  stats: IStats,
  startTime: number
): { entry: IHistoryEntry; didWriteWarmups: boolean } {
  if (setIndex !== -1 && !entry?.sets[setIndex]?.isCompleted) {
    return { entry, didWriteWarmups: false };
  }
  const script = PlannerProgramExercise_getUpdateScript(programExercise);
  if (!script) {
    return { entry, didWriteWarmups: false };
  }
  const exercise = programExercise.exerciseType;
  const state = ObjectUtils_clone(PlannerProgramExercise_getState(programExercise));
  const setVariationIndex = PlannerProgramExercise_currentEvaluatedSetVariationIndex(programExercise);
  const descriptionIndex = PlannerProgramExercise_currentDescriptionIndex(programExercise);
  const exerciseVariationIndex = PlannerProgramExercise_currentExerciseVariationIndex(programExercise);
  const bindings = Progress_createScriptBindings(
    dayData,
    entry,
    settings,
    programExercise.evaluatedSetVariations[setVariationIndex]?.sets.length ?? 0,
    Stats_getCurrentMovingAverageBodyweight(stats, settings),
    setIndex + 1,
    setVariationIndex,
    descriptionIndex,
    exerciseVariationIndex,
    programExercise.label
  );
  const fnContext: IScriptFnContext = {
    exerciseType: exercise,
    ...Progress_scriptExerciseContext(entry, programExercise),
    unit: settings.units,
    prints: [],
    random: LiftoscriptRandom_init(
      LiftoscriptRandom_seed(startTime, programExercise.key, { kind: "update", setIndex })
    ),
  };
  const runner = new ScriptRunner(
    script,
    state,
    ObjectUtils_clone(otherStates),
    { kind: "progress", mode: "update", bindings, fns: Progress_createScriptFunctions(settings) },
    settings.units,
    fnContext
  );
  runner.execute();
  const didWriteWarmups = runner.didWriteWarmups;
  const { updatePrints, ...newEntry } = Progress_applyBindings(entry, bindings, settings, didWriteWarmups);
  return {
    entry: { ...newEntry, state: { ...newEntry.state, ...state }, updatePrintLines: fnContext.prints },
    didWriteWarmups,
  };
}


function warmupSetsFromBindings(
  oldEntry: IHistoryEntry,
  firstWorkingWeight: IWeight | undefined,
  bindings: IScriptBindings,
  settings: ISettings
): ISet[] {
  const unit = Equipment_getUnitOrDefaultForExerciseType(settings, oldEntry.exercise);
  const isUnilateral = Exercise_getIsUnilateral(oldEntry.exercise, settings);
  const sets: ISet[] = [];
  for (let index = 0; index < bindings.numberOfWarmupSets; index += 1) {
    const old = oldEntry.warmupSets[index];
    if (old?.isCompleted) {
      sets.push(old);
      continue;
    }
    const originalWeight = bindings.warmupWeights[index];
    const timer = bindings.warmupTimers[index];
    sets.push({
      ...(old ?? { vtype: "set", id: UidFactory_generateUid(6), isUnilateral, isCompleted: false }),
      index,
      reps: bindings.warmupReps[index],
      originalWeight,
      weight:
        originalWeight != null
          ? Weight_roundWarmup(originalWeight, settings, unit, oldEntry.exercise, firstWorkingWeight)
          : undefined,
      timer: timer != null && timer >= 0 ? timer : undefined,
    });
  }
  return sets;
}


export function Progress_applyBindings(
  oldEntry: IHistoryEntry,
  bindings: IScriptBindings,
  settings: ISettings,
  didWriteWarmups: boolean = false
): IHistoryEntry {
  const keys = [
    "RPE",
    "minReps",
    "reps",
    "weights",
    "amraps",
    "logrpes",
    "timers",
    "setTime",
    "originalWeights",
    "askweights",
  ] as const;
  // Deep-clone ONLY `sets` (the part the loop below mutates) and shallow-spread the rest of the entry,
  // so `exercise`/`warmupSets` keep their reference. The previous whole-entry ObjectUtils_clone gave
  // entry.exercise a value-identical NEW reference on every set completion, which defeated the
  // O(per-exercise-history) memos in the graph/history workout cards downstream.
  const lastCompletedIndex = CollectionUtils_findIndexReverse(bindings.completedReps, (r) => r != null) + 1;
  const entry: IHistoryEntry = {
    ...oldEntry,
    sets: ObjectUtils_clone(oldEntry.sets.slice(0, Math.max(lastCompletedIndex, bindings.numberOfSets, 0))),
  };
  for (const key of keys) {
    for (let i = 0; i < bindings[key].length; i += 1) {
      if (entry.sets[i] == null) {
        entry.sets[i] = {
          vtype: "set",
          id: UidFactory_generateUid(6),
          index: i,
          isUnilateral: Exercise_getIsUnilateral(entry.exercise, settings),
          reps: 0,
          weight: Weight_build(0, "lb"),
          originalWeight: Weight_build(0, "lb"),
          askWeight: false,
          isCompleted: false,
        };
      }
      if (LiftoscriptSetWrites_canWrite(key, !!entry.sets[i].isCompleted, i + 1, bindings.setIndex)) {
        if (key === "RPE") {
          const value = bindings.RPE[i];
          entry.sets[i].rpe = value !== 0 ? value : undefined;
        } else if (key === "reps") {
          const value = bindings.reps[i];
          entry.sets[i].reps = value;
        } else if (key === "minReps") {
          const value = bindings.minReps[i];
          entry.sets[i].minReps = value !== 0 ? value : undefined;
        } else if (key === "weights") {
          const value = bindings.weights[i];
          entry.sets[i].weight = value;
        } else if (key === "originalWeights") {
          const value = bindings.originalWeights[i];
          entry.sets[i].originalWeight = value;
        } else if (key === "amraps") {
          const value = bindings.amraps[i];
          entry.sets[i].isAmrap = !!value;
        } else if (key === "logrpes") {
          const value = bindings.logrpes[i];
          entry.sets[i].logRpe = !!value;
        } else if (key === "askweights") {
          const value = bindings.askweights[i];
          entry.sets[i].askWeight = !!value;
        } else if (key === "timers") {
          const value = bindings.timers[i];
          entry.sets[i].timer = value != null && value >= 0 ? value : undefined;
        } else if (key === "setTime") {
          const value = bindings.setTime[i];
          entry.sets[i].setTimer = value != null && value >= 0 ? value : undefined;
        }
      }
    }
  }
  if (didWriteWarmups) {
    entry.warmupSets = warmupSetsFromBindings(oldEntry, entry.sets[0]?.weight, bindings, settings);
  }
  return entry;
}


export function Progress_getDayData(progress: IHistoryRecord): IDayData {
  return {
    day: progress.day,
    week: progress.week,
    dayInWeek: progress.dayInWeek,
  };
}


export function Progress_getEntryId(exerciseType: IExerciseType, label?: string): string {
  return CollectionUtils_compact([label, Exercise_toKey(exerciseType)]).join("_");
}
