import { Exercise_getIsUnilateral, Exercise_toKey, Exercise_onerm } from "./exercise";
import { ScriptRunner } from "../parser";
import { Dialog_alert } from "../utils/dialog";
import { IScriptBindings, Progress_getEntryId, Progress_runUpdateScriptForEntry, Progress_createScriptBindings, Progress_createScriptFunctions, Progress_getDayData, Progress_scriptExerciseContext } from "./progress";
import { IEither } from "../utils/types";
import { Weight_eq, Weight_roundTo005 } from "./weight";
import { UidFactory_generateUid } from "../utils/generator";
import { IProgram, ISettings, IHistoryEntry, IProgramState, ISet, IHistoryRecord, IDayData, IExerciseData, IStats } from "../types";
import { ObjectUtils_clone, ObjectUtils_diff, ObjectUtils_keys, ObjectUtils_isEqual } from "../utils/object";
import { IPlannerProgram, IScriptErrorHandler } from "../types";
import { ProgramExercise_applyVariables } from "./programExercise";
import { ILiftoscriptEvaluatorUpdate } from "../liftoscriptEvaluator";
import { ProgramToPlanner } from "./programToPlanner";
import { IPlannerProgramExercise, IPlannerProgramExerciseWithType } from "../pages/planner/models/types";
import memoize from "micro-memoize";
import { IByTag, PlannerEvaluator_forceEvaluate } from "../pages/planner/plannerEvaluator";
import { PP_iterate2, PP_iterate } from "./pp";
import { WarmupScheme_build } from "./warmupScheme";
import { PlannerProgramExercise_currentEvaluatedSetVariation, PlannerProgramExercise_warmups, PlannerProgramExercise_getProgressScript, PlannerProgramExercise_currentEvaluatedSetVariationIndex, PlannerProgramExercise_currentExerciseVariationIndex, PlannerProgramExercise_currentDescriptionIndex, PlannerProgramExercise_getState } from "../pages/planner/models/plannerProgramExercise";
import { CollectionUtils_sortBy } from "../utils/collection";
import { IPlannerEvalResult, PlannerSyntaxError } from "../pages/planner/plannerExerciseEvaluator";
import { ProgramSet_getEvaluatedWeight } from "./programSet";
import { Stats_getCurrentMovingAverageBodyweight } from "./stats";
import { LiftoscriptRandom_init, LiftoscriptRandom_seed } from "../liftoscriptRandom";


export interface IEvaluatedProgramWeek {
  name: string;
  description?: string;
  days: IEvaluatedProgramDay[];
}


export interface IEvaluatedProgramDay {
  name: string;
  dayData: Required<IDayData>;
  description?: string;
  exercises: IPlannerProgramExercise[];
}


export interface IEvaluatedProgramError {
  error: PlannerSyntaxError;
  dayData: Required<IDayData>;
}


export interface IEvaluatedProgram {
  type: "evaluatedProgram";
  id: string;
  planner: IPlannerProgram;
  name: string;
  nextDay: number;
  errors: IEvaluatedProgramError[];
  weeks: IEvaluatedProgramWeek[];
  states: IByTag<IProgramState>;
}


export type IProgramMode = "planner" | "update";


export function Program_nextHistoryEntry(
  program: IEvaluatedProgram,
  dayData: IDayData,
  index: number,
  programExercise: IPlannerProgramExerciseWithType,
  stats: IStats,
  settings: ISettings,
  startTime: number
): IHistoryEntry {
  const exercise = programExercise.exerciseType;
  const programSets = PlannerProgramExercise_currentEvaluatedSetVariation(programExercise)?.sets;
  const warmupSets = PlannerProgramExercise_warmups(programExercise);
  const sets: ISet[] = [];
  for (let i = 0; i < programSets.length; i++) {
    const programSet = programSets[i];
    const minReps =
      programSet.minrep != null && programSet.minrep !== programSet.maxrep ? programSet.minrep : undefined;
    const weight = ProgramSet_getEvaluatedWeight(programSet, programExercise.exerciseType, settings);
    sets.push({
      vtype: "set",
      id: UidFactory_generateUid(6),
      reps: programSet.maxrep,
      index: i,
      minReps,
      weight,
      isUnilateral: Exercise_getIsUnilateral(exercise, settings),
      rpe: programSet.rpe,
      timer: programSet.timer,
      setTimer: programSet.setTimer,
      isOverflowSetTimer: programSet.isOverflowSetTimer,
      auto: programSet.auto,
      logRpe: programSet.logRpe,
      askWeight: programSet.askWeight,
      originalWeight: programSet.weight,
      isAmrap: programSet.isAmrap,
      label: programSet.label,
      isCompleted: false,
      programSetIndex: i,
    });
  }

  const entry: IHistoryEntry = {
    vtype: "history_entry",
    id: Progress_getEntryId(exercise, programExercise.label),
    index,
    exercise: exercise,
    programExerciseId: programExercise.key,
    sets,
    superset: programExercise.superset?.name,
    warmupSets: WarmupScheme_build(exercise, sets[0]?.weight, settings, warmupSets),
  };
  try {
    return Progress_runUpdateScriptForEntry(
      entry,
      dayData,
      programExercise,
      program.states,
      -1,
      settings,
      stats,
      startTime
    );
  } catch (error) {
    console.error(error);
    return entry;
  }
}


export function Program_nextHistoryRecord(
  aProgram: IProgram,
  settings: ISettings,
  stats: IStats,
  dayIndex?: number
): IHistoryRecord {
  const program = Program_evaluate(aProgram, settings);
  return Program_nextHistoryRecordFromEvaluated(program, settings, stats, dayIndex);
}


// The canonical order of a day's exercises. `order` is not a position — it defaults to 0 and only carries a
// value when the text disambiguates with `Squat[order]`, so this is document order with those markers floated
// into place. Everything that needs a day's order goes through here rather than sorting for itself: a workout
// reconciled mid-session has to end up in the same order as one freshly started from the same program.
export function Program_getDayExercisesInOrder(
  program: IEvaluatedProgram,
  day: number
): IPlannerProgramExerciseWithType[] {
  const programDay = Program_getProgramDay(program, day);
  return CollectionUtils_sortBy(programDay ? Program_getProgramDayUsedExercises(programDay) : [], "order");
}


export function Program_nextHistoryRecordFromEvaluated(
  program: IEvaluatedProgram,
  settings: ISettings,
  stats: IStats,
  dayIndex?: number,
  startTime: number = Date.now()
): IHistoryRecord {
  const day = Math.max(1, Math.min(Program_numberOfDays(program), Math.max(1, (dayIndex || program.nextDay) ?? 0)));
  const dayData = Program_getDayData(program, day);
  const { week, dayInWeek } = dayData;

  const fullDayName = Program_getDayName(program, day);
  const now = startTime;
  const sortedDayExercises = Program_getDayExercisesInOrder(program, day);
  const entries = sortedDayExercises.map((exercise, i) => {
    return Program_nextHistoryEntry(program, dayData, i, exercise, stats, settings, startTime);
  });
  return {
    vtype: "progress",
    id: 0,
    date: new Date().toISOString(),
    programId: program.id,
    programName: program.name,
    intervals: [],
    day,
    week,
    dayInWeek,
    dayName: fullDayName,
    startTime: now,
    updatedAt: now,
    entries,
    ui: {},
  };
}


export function Program_runFinishDayScript(
  programExercise: IPlannerProgramExercise,
  program: IEvaluatedProgram,
  dayData: IDayData,
  entry: IHistoryEntry,
  settings: ISettings,
  stats: IStats,
  startTime: number,
  userPromptedStateVars?: IProgramState
): IEither<
  {
    state: IProgramState;
    otherStates: Record<number, IProgramState>;
    updates: ILiftoscriptEvaluatorUpdate[];
    bindings: IScriptBindings;
  },
  string
> {
  const state = PlannerProgramExercise_getState(programExercise);
  const setVariationIndex = PlannerProgramExercise_currentEvaluatedSetVariationIndex(programExercise);
  const descriptionIndex = PlannerProgramExercise_currentDescriptionIndex(programExercise);
  const exerciseVariationIndex = PlannerProgramExercise_currentExerciseVariationIndex(programExercise);
  const bindings = Progress_createScriptBindings(
    dayData,
    entry,
    settings,
    programExercise.evaluatedSetVariations[setVariationIndex]?.sets.length ?? 0,
    Stats_getCurrentMovingAverageBodyweight(stats, settings),
    undefined,
    setVariationIndex + 1,
    descriptionIndex + 1,
    exerciseVariationIndex + 1,
    programExercise.label
  );
  const fns = Progress_createScriptFunctions(settings);

  const newState: IProgramState = {
    ...state,
    ...userPromptedStateVars,
  };
  const otherStates = ObjectUtils_clone(program.states);

  const script = PlannerProgramExercise_getProgressScript(programExercise) || "";
  let updates: ILiftoscriptEvaluatorUpdate[] = [];
  try {
    const runner = new ScriptRunner(
      script,
      newState,
      otherStates,
      { kind: "progress", mode: "planner", bindings, fns },
      settings.units,
      {
        exerciseType: programExercise.exerciseType,
        ...Progress_scriptExerciseContext(entry, programExercise),
        unit: settings.units,
        prints: [],
        random: LiftoscriptRandom_init(LiftoscriptRandom_seed(startTime, programExercise.key, { kind: "finish" })),
      }
    );
    runner.execute();
    updates = runner.getUpdates();
  } catch (e) {
    if (e instanceof SyntaxError) {
      return { success: false, error: e.message };
    } else {
      throw e;
    }
  }

  const diffOtherStates = ObjectUtils_keys(otherStates).reduce<IByTag<IProgramState>>((memo, key) => {
    if (!ObjectUtils_isEqual(otherStates[key], program.states[key])) {
      const diffState = ObjectUtils_keys(otherStates[key]).reduce<IProgramState>((memo2, key2) => {
        const oldValue = program.states[key]?.[key2];
        if (oldValue == null || !Weight_eq(otherStates[key][key2], oldValue)) {
          memo2[key2] = otherStates[key][key2];
        }
        return memo2;
      }, {});
      memo[key] = diffState;
    }
    return memo;
  }, {});

  const stateDiff = ObjectUtils_diff(state, newState);
  return { success: true, data: { state: stateDiff, otherStates: diffOtherStates, updates, bindings } };
}


export function Program_getProgramExerciseForKeyAndDay(
  program: IEvaluatedProgram,
  day: number,
  key: string
): IPlannerProgramExerciseWithType | undefined {
  const programDay = program ? Program_getProgramDay(program, day) : undefined;
  const dayExercises = programDay ? Program_getProgramDayUsedExercises(programDay) : [];
  let programExercise = dayExercises.find((pe) => pe.key === key);
  if (programExercise == null) {
    const allExercises = program ? Program_getAllProgramExercisesWithType(program) : [];
    programExercise = allExercises.find((pe) => pe.key === key);
    if (programExercise != null) {
      programExercise = { ...programExercise, dayData: Program_getDayData(program, day) };
    }
  }
  return programExercise;
}


export function Program_runAllFinishDayScripts(
  program: IProgram,
  progress: IHistoryRecord,
  stats: IStats,
  settings: ISettings,
  onError?: IScriptErrorHandler
): { program: IProgram; exerciseData: IExerciseData } {
  const exerciseData: IExerciseData = {};
  const newEvaluatedProgram = Program_forceEvaluate(program, settings);
  const dayData = Progress_getDayData(progress);
  const programDay = Program_getProgramDay(newEvaluatedProgram, progress.day);
  if (!programDay) {
    return { program, exerciseData };
  }
  for (const entry of progress.entries) {
    if (entry != null && !entry.isSuppressed && entry.sets.some((s) => s.isCompleted)) {
      const programExercise =
        program && entry.programExerciseId
          ? Program_getProgramExerciseForKeyAndDay(newEvaluatedProgram, dayData.day, entry.programExerciseId)
          : undefined;
      if (programExercise) {
        const newStateResult = Program_runFinishDayScript(
          programExercise,
          newEvaluatedProgram,
          dayData,
          entry,
          settings,
          stats,
          progress.startTime,
          progress.userPromptedStateVars?.[programExercise.key]
        );
        if (newStateResult.success) {
          const { state, updates, bindings, otherStates } = newStateResult.data;
          const exerciseKey = Exercise_toKey(entry.exercise);
          const onerm = Exercise_onerm(entry.exercise, settings);
          if (!Weight_eq(bindings.rm1, onerm)) {
            exerciseData[exerciseKey] = { rm1: Weight_roundTo005(bindings.rm1) };
          }
          PP_iterate2(newEvaluatedProgram.weeks, (exercise) => {
            if (exercise.key === programExercise.key && exercise.progress) {
              exercise.progress.state = { ...exercise.progress.state, ...entry.state, ...state };
            }
          });
          ProgramExercise_applyVariables(programExercise.key, newEvaluatedProgram, updates, settings);
          for (const key of ObjectUtils_keys(otherStates || {})) {
            PP_iterate2(newEvaluatedProgram.weeks, (exercise) => {
              if (exercise.tags?.includes(Number(key)) && exercise.progress) {
                exercise.progress.state = { ...exercise.progress.state, ...otherStates[key] };
              }
            });
          }
        } else {
          const message = `There was an error executing progress script: ${newStateResult.error}`;
          if (onError) {
            onError(message);
          } else {
            Dialog_alert(message);
          }
        }
      }
    }
  }
  const theNextDay = Program_nextDay(newEvaluatedProgram, progress.day);
  const newPlanner = new ProgramToPlanner(newEvaluatedProgram, settings).convertToPlanner();
  const newProgram = ObjectUtils_clone(program);
  newProgram.nextDay = theNextDay;
  newProgram.planner = newPlanner;

  return {
    program: newProgram,
    exerciseData,
  };
}


export function Program_getAllProgramExercises(evaluatedProgram: IEvaluatedProgram): IPlannerProgramExercise[] {
  return evaluatedProgram.weeks.flatMap((w) => w.days.flatMap((d) => d.exercises));
}


export function Program_getAllProgramExercisesWithType(
  evaluatedProgram: IEvaluatedProgram
): IPlannerProgramExerciseWithType[] {
  const used = Program_getAllProgramExercises(evaluatedProgram).filter((e) => e.exerciseType != null);
  return used as IPlannerProgramExerciseWithType[];
}


function Program_emptyEvaluatedProgram(program: IProgram): IEvaluatedProgram {
  return {
    type: "evaluatedProgram",
    id: program.id,
    planner: {
      vtype: "planner",
      name: program.name,
      weeks: [{ name: "Week 1", days: [{ name: "Day 1", exerciseText: "" }] }],
    },
    name: program.name,
    errors: [],
    nextDay: program.nextDay,
    weeks: [
      {
        name: "Week 1",
        days: [
          {
            name: "Day 1",
            dayData: { day: 1, week: 1, dayInWeek: 1 },
            exercises: [],
          },
        ],
      },
    ],
    states: {},
  };
}


// The half of an evaluation that comes from the planner alone. Split out because it is all some
// surfaces need: an evaluated program's id, name and nextDay are fields it carries, not inputs to
// working out what its weeks contain.
function Program_buildWeeks(
  planner: IPlannerProgram,
  evaluatedWeeks: IPlannerEvalResult[][]
): { weeks: IEvaluatedProgramWeek[]; errors: IEvaluatedProgramError[] } {
  let dayNum = 0;
  const errors: IEvaluatedProgramError[] = [];
  const weeks = planner.weeks.map((week, weekIndex) => {
    const evaluatedWeek = evaluatedWeeks[weekIndex];
    const days = week.days.map((day, dayInWeekIndex) => {
      dayNum += 1;
      const evaluatedDay = evaluatedWeek[dayInWeekIndex];
      const dayData = {
        day: dayNum,
        week: weekIndex + 1,
        dayInWeek: dayInWeekIndex + 1,
      };
      const evaluatedExercises = CollectionUtils_sortBy(evaluatedDay.success ? evaluatedDay.data : [], "order");
      if (!evaluatedDay.success) {
        errors.push({ error: evaluatedDay.error, dayData });
      }
      return {
        name: day.name,
        description: day.description,
        dayData,
        exercises: evaluatedExercises,
      };
    });
    return { name: week.name, description: week.description, days };
  });
  return { weeks, errors };
}


function Program_buildEvaluatedProgram(
  program: IProgram,
  planner: IPlannerProgram,
  evaluatedWeeks: IPlannerEvalResult[][]
): IEvaluatedProgram {
  const { weeks, errors } = Program_buildWeeks(planner, evaluatedWeeks);
  const states: IByTag<IProgramState> = {};
  PP_iterate(evaluatedWeeks, (exercise) => {
    for (const tag of exercise.tags) {
      states[tag] = { ...states[tag], ...PlannerProgramExercise_getState(exercise) };
    }
  });
  return {
    type: "evaluatedProgram",
    id: program.id,
    errors,
    planner,
    name: program.name,
    nextDay: program.nextDay,
    weeks,
    states,
  };
}


export function Program_forceEvaluate(program: IProgram, settings: ISettings): IEvaluatedProgram {
  const planner = program.planner;
  if (!planner) {
    return Program_emptyEvaluatedProgram(program);
  }
  const { evaluatedWeeks } = PlannerEvaluator_forceEvaluate(planner, settings);
  return Program_buildEvaluatedProgram(program, planner, evaluatedWeeks);
}


export function Program_numberOfDays(program: IEvaluatedProgram): number {
  return program.weeks.reduce((memo, week) => memo + week.days.length, 0);
}


export function Program_getWeekFromDay(program: IEvaluatedProgram, day: number): number {
  let daysTotal = 0;
  for (let i = 0; i < program.weeks.length; i += 1) {
    const weekDays = program.weeks[i].days.length;
    daysTotal += weekDays;
    if (daysTotal >= day) {
      return i + 1;
    }
  }
  return 1;
}


export function Program_getDayNumber(
  program: IPlannerProgram | IEvaluatedProgram,
  week: number,
  dayInWeek: number
): number {
  let dayIndex = 1;
  for (let w = 0; w < program.weeks.length; w += 1) {
    for (let d = 0; d < program.weeks[w].days.length; d += 1) {
      if (w === week - 1 && d === dayInWeek - 1) {
        return dayIndex;
      }
      dayIndex += 1;
    }
  }
  return -1;
}


export function Program_getDayData(program: IEvaluatedProgram, day: number): Required<IDayData> {
  return {
    day,
    week: Program_getWeekFromDay(program, day),
    dayInWeek: Program_getDayInWeek(program, day),
  };
}


export function Program_getDayInWeek(program: IEvaluatedProgram, day: number): number {
  let daysTotal = 0;
  for (const week of program.weeks) {
    daysTotal += week.days.length;
    if (daysTotal >= day) {
      return day - (daysTotal - week.days.length);
    }
  }
  return 1;
}


export function Program_getDayName(program: IEvaluatedProgram, day: number): string {
  const dayData = Program_getDayData(program, day);
  const programDay = Program_getProgramDay(program, day);
  const week = program.weeks[(dayData.week || 1) - 1];
  const isMultiweek = program.weeks.length > 1 && week != null;
  return `${isMultiweek ? `${week.name} - ` : ""}${programDay?.name}`;
}


export function Program_getProgramDay(program: IEvaluatedProgram, day: number): IEvaluatedProgramDay | undefined {
  let aDay = 0;
  for (const week of program.weeks || []) {
    for (const d of week.days) {
      aDay += 1;
      if (day === aDay) {
        return d;
      }
    }
  }
  return undefined;
}


export function Program_getProgramDayExercises(programDay: IEvaluatedProgramDay): IPlannerProgramExerciseWithType[] {
  const list = programDay.exercises.filter((e) => e.exerciseType != null);
  return list as IPlannerProgramExerciseWithType[];
}


export function Program_getProgramDayUsedExercises(
  programDay: IEvaluatedProgramDay
): IPlannerProgramExerciseWithType[] {
  const list = programDay.exercises.filter((e) => !e.notused && e.exerciseType != null);
  return list as IPlannerProgramExerciseWithType[];
}


export function Program_getProgramExercise(
  day: number,
  program?: IEvaluatedProgram,
  key?: string
): IPlannerProgramExercise | undefined {
  if (key == null || program == null) {
    return undefined;
  }
  const programDay = Program_getProgramDay(program, day);
  return programDay?.exercises.find((e) => e.key === key);
}


export function Program_nextDay(program: IEvaluatedProgram, day?: number): number {
  const nd = (day != null ? day % Program_numberOfDays(program) : 0) + 1;
  return isNaN(nd) ? 1 : nd;
}


export const Program_evaluate = memoize(Program_forceEvaluate, { maxSize: 10 });
