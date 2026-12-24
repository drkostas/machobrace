import { IPlannerProgramExerciseEvaluatedSet } from "../pages/planner/models/types";
import { IExerciseType, ISettings, IWeight } from "../types";
import { Rm1Formula_fromSettings } from "./rm1Formula";
import { Equipment_getUnitOrDefaultForExerciseType } from "./equipment";
import { Weight_evaluateWeight, Weight_rpePct, Weight_roundConvertTo } from "./weight";


export function ProgramSet_isEligibleForInferredWeight(set: IPlannerProgramExerciseEvaluatedSet): boolean {
  return set.weight == null && set.maxrep != null && set.rpe != null;
}


export function ProgramSet_getEvaluatedWeight(
  programSet: IPlannerProgramExerciseEvaluatedSet,
  exerciseType: IExerciseType,
  settings: ISettings
): IWeight | undefined {
  const originalWeight = programSet.weight;
  const unit = Equipment_getUnitOrDefaultForExerciseType(settings, exerciseType);
  const evaluatedWeight = originalWeight
    ? Weight_evaluateWeight(originalWeight, exerciseType, settings)
    : ProgramSet_isEligibleForInferredWeight(programSet) && programSet.maxrep != null && programSet.rpe != null
      ? Weight_evaluateWeight(
          Weight_rpePct(programSet.maxrep, programSet.rpe, Rm1Formula_fromSettings(settings)),
          exerciseType,
          settings
        )
      : undefined;
  return evaluatedWeight ? Weight_roundConvertTo(evaluatedWeight, settings, unit, exerciseType) : undefined;
}
