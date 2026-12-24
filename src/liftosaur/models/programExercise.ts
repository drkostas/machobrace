import { ISettings, IPercentage } from "../types";
import { IEvaluatedProgram, Program_getProgramDayExercises } from "./program";
import { ProgramSet_isEligibleForInferredWeight, ProgramSet_getEvaluatedWeight } from "./programSet";
import { IWeight } from "../types";
import { ObjectUtils_clone } from "../utils/object";
import { Weight_isPct, Weight_build, Weight_applyOp, Weight_is } from "./weight";
import { Exercise_onerm } from "./exercise";
import { IAssignmentOp, ILiftoscriptEvaluatorUpdate } from "../liftoscriptEvaluator";
import { MathUtils_applyOp } from "../utils/math";
import { IPlannerProgramExerciseEvaluatedSet, IPlannerProgramExerciseWithType } from "../pages/planner/models/types";
import { PlannerProgramExercise_currentEvaluatedSetVariationIndex, PlannerProgramExercise_currentExerciseVariationIndex, PlannerProgramExercise_currentDescriptionIndex } from "../pages/planner/models/plannerProgramExercise";


export function ProgramExercise_applyVariables(
  programExerciseKey: string,
  program: IEvaluatedProgram,
  updates: ILiftoscriptEvaluatorUpdate[],
  settings: ISettings
): void {
  for (const update of updates) {
    const key = update.type;
    const value = update.value;
    const target = value.target;
    const [week, day, variation, set] = target;
    let dayIndex = 0;
    for (let weekIndex = 0; weekIndex < program.weeks.length; weekIndex += 1) {
      const programWeek = program.weeks[weekIndex];
      for (let dayInWeekIndex = 0; dayInWeekIndex < programWeek.days.length; dayInWeekIndex += 1) {
        const programDay = programWeek.days[dayInWeekIndex];
        const dayExercises = Program_getProgramDayExercises(programDay);
        for (const exercise of dayExercises) {
          if (exercise.key !== programExerciseKey) {
            continue;
          }
          for (let variationIndex = 0; variationIndex < exercise.evaluatedSetVariations.length; variationIndex += 1) {
            const setVariation = exercise.evaluatedSetVariations[variationIndex];
            const sets = setVariation.sets;
            if (
              (week === "*" || week === weekIndex + 1) &&
              (day === "*" || day === dayInWeekIndex + 1) &&
              (variation === "*" || variation === variationIndex + 1)
            ) {
              if (key === "numberOfSets" && typeof value.value === "number") {
                const newValue = MathUtils_applyOp(sets.length, value.value, value.op);
                const defaultSet: IPlannerProgramExerciseEvaluatedSet = {
                  maxrep: 1,
                  weight: Weight_build(100, "lb"),
                  logRpe: false,
                  isAmrap: false,
                  isQuickAddSet: false,
                  askWeight: false,
                };
                const lastSet = sets[sets.length - 1] || defaultSet;
                sets.splice(newValue);
                for (let i = sets.length; i < newValue; i += 1) {
                  sets.push(ObjectUtils_clone(lastSet));
                }
              }
            }
            for (let setIndex = 0; setIndex < sets.length; setIndex += 1) {
              if (
                (week === "*" || week === weekIndex + 1) &&
                (day === "*" || day === dayInWeekIndex + 1) &&
                (variation === "*" || variation === variationIndex + 1) &&
                (set === "*" || set === setIndex + 1)
              ) {
                if (key === "RPE") {
                  operation(exercise, sets[setIndex], settings, "rpe", value.value, value.op);
                } else if (key === "reps") {
                  operation(exercise, sets[setIndex], settings, "maxrep", value.value, value.op);
                } else if (key === "minReps") {
                  operation(exercise, sets[setIndex], settings, "minrep", value.value, value.op);
                } else if (key === "timers") {
                  operation(exercise, sets[setIndex], settings, "timer", value.value, value.op);
                } else if (key === "setTime") {
                  operation(exercise, sets[setIndex], settings, "setTimer", value.value, value.op);
                } else if (key === "weights") {
                  operation(exercise, sets[setIndex], settings, "weight", value.value, value.op);
                } else if (key === "amraps") {
                  operation(exercise, sets[setIndex], settings, "isAmrap", value.value, value.op);
                } else if (key === "logrpes") {
                  operation(exercise, sets[setIndex], settings, "logRpe", value.value, value.op);
                } else if (key === "askweights") {
                  operation(exercise, sets[setIndex], settings, "askWeight", value.value, value.op);
                }
              }
            }
          }
          if ((week === "*" || week === weekIndex + 1) && (day === "*" || day === dayInWeekIndex + 1)) {
            if (key === "setVariationIndex" && typeof update.value.value === "number") {
              let indexValue: number;
              if (update.value.op === "=") {
                indexValue = update.value.value - 1;
              } else {
                const currentSetVariationIndex = PlannerProgramExercise_currentEvaluatedSetVariationIndex(exercise);
                indexValue = Weight_applyOp(
                  undefined,
                  currentSetVariationIndex,
                  update.value.value,
                  update.value.op
                ) as number;
              }
              indexValue = indexValue % exercise.evaluatedSetVariations.length;
              exercise.evaluatedSetVariations.forEach((s) => (s.isCurrent = false));
              const sv = exercise.evaluatedSetVariations[indexValue];
              if (sv != null) {
                sv.isCurrent = true;
              }
            } else if (key === "exerciseVariationIndex" && typeof update.value.value === "number") {
              const variations = exercise.exerciseVariations ?? [];
              if (variations.length > 0) {
                let indexValue: number;
                if (update.value.op === "=") {
                  indexValue = update.value.value - 1;
                } else {
                  const currentExerciseVariationIndex = PlannerProgramExercise_currentExerciseVariationIndex(exercise);
                  indexValue = Weight_applyOp(
                    undefined,
                    currentExerciseVariationIndex,
                    update.value.value,
                    update.value.op
                  ) as number;
                }
                indexValue = ((indexValue % variations.length) + variations.length) % variations.length;
                variations.forEach((v) => (v.isCurrent = false));
                const nextVariation = variations[indexValue];
                if (nextVariation != null) {
                  nextVariation.isCurrent = true;
                  if (nextVariation.exerciseType != null) {
                    exercise.exerciseType = nextVariation.exerciseType;
                  }
                }
              }
            } else if (key === "descriptionIndex" && typeof update.value.value === "number") {
              let indexValue: number;
              if (update.value.op === "=") {
                indexValue = update.value.value - 1;
              } else {
                const currentDescriptionIndex = PlannerProgramExercise_currentDescriptionIndex(exercise);
                indexValue = Weight_applyOp(
                  undefined,
                  currentDescriptionIndex,
                  update.value.value,
                  update.value.op
                ) as number;
              }
              indexValue = indexValue % exercise.descriptions.values.length;
              exercise.descriptions.values.forEach((s) => (s.isCurrent = false));
              const d = exercise.descriptions.values[indexValue];
              if (d != null) {
                d.isCurrent = true;
              }
            }
          }
        }
        dayIndex += 1;
      }
    }
  }
}


function operation(
  programExercise: IPlannerProgramExerciseWithType,
  set: IPlannerProgramExerciseEvaluatedSet,
  settings: ISettings,
  key: "maxrep" | "minrep" | "weight" | "rpe" | "timer" | "setTimer" | "logRpe" | "isAmrap" | "askWeight",
  value: IWeight | IPercentage | number,
  op: IAssignmentOp
): void {
  if (op === "=") {
    if (key === "weight" && (Weight_is(value) || Weight_isPct(value))) {
      set[key] = value;
    } else if (
      typeof value === "number" &&
      (key === "maxrep" || key === "minrep" || key === "timer" || key === "setTimer" || key === "rpe")
    ) {
      set[key] = value;
    } else if (typeof value === "number" && (key === "askWeight" || key === "isAmrap" || key === "logRpe")) {
      set[key] = value !== 0;
    }
  } else {
    const onerm = Exercise_onerm(programExercise.exerciseType, settings);
    let oldValue = typeof set[key] === "boolean" ? (set[key] ? 1 : 0) : set[key];
    if (oldValue == null && ProgramSet_isEligibleForInferredWeight(set)) {
      const inferredWeight = ProgramSet_getEvaluatedWeight(set, programExercise.exerciseType, settings);
      oldValue = inferredWeight;
    }
    const newValue = Weight_applyOp(onerm, oldValue ?? 0, value, op);
    if (key === "weight" && (Weight_is(newValue) || Weight_isPct(newValue))) {
      set[key] = newValue;
    } else if (
      typeof newValue === "number" &&
      (key === "maxrep" || key === "minrep" || key === "timer" || key === "setTimer" || key === "rpe")
    ) {
      set[key] = newValue;
    } else if (typeof newValue === "number" && (key === "askWeight" || key === "isAmrap" || key === "logRpe")) {
      set[key] = newValue !== 0;
    }
  }
}
