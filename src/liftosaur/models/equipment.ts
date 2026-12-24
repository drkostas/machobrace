import { IEquipmentData, IAllEquipment, ISettings, IUnit, IExerciseType, IGym, IEquipmentSetup } from "../types";
import { EquipmentSetup_fromLegacy, EquipmentSetup_legacyHash } from "./equipmentSetup";
import { Exercise_toKey } from "./exercise";
import { Weight_build } from "./weight";


export function Equipment_build(name: string): IEquipmentData {
  return {
    vtype: "equipment_data",
    name,
    multiplier: 1,
    bar: {
      lb: Weight_build(0, "lb"),
      kg: Weight_build(0, "kg"),
    },
    plates: [
      { weight: Weight_build(10, "lb"), num: 4 },
      { weight: Weight_build(5, "kg"), num: 4 },
    ],
    fixed: [],
    isFixed: false,
  };
}


export function Equipment_getGymByIdOrCurrent(settings: ISettings, gymId?: string): IGym {
  return settings.gyms.find((g) => g.id === (gymId ?? settings.currentGymId)) ?? settings.gyms[0];
}


export function Equipment_getCurrentGym(settings: ISettings): IGym {
  return settings.gyms.find((g) => g.id === settings.currentGymId) ?? settings.gyms[0];
}


export function Equipment_getEquipmentIdForExerciseType(
  settings: ISettings,
  exerciseType?: IExerciseType,
  gymId?: string
): string | undefined {
  if (exerciseType == null) {
    return undefined;
  }

  const key = Exercise_toKey(exerciseType);
  if (
    !(
      settings.exerciseData[key] &&
      ("equipment" in settings.exerciseData[key] || "rounding" in settings.exerciseData[key])
    )
  ) {
    return exerciseType.equipment;
  }
  const exerciseData = settings.exerciseData[key];
  const exerciseEquipment = exerciseData?.equipment;
  if (exerciseEquipment == null) {
    return undefined;
  }

  const currentGym = Equipment_getGymByIdOrCurrent(settings, gymId);
  return exerciseEquipment[currentGym.id];
}


export function Equipment_getEquipmentDataForExerciseType(
  settings: ISettings,
  exerciseType?: IExerciseType
): IEquipmentData | undefined {
  const equipment = Equipment_getEquipmentIdForExerciseType(settings, exerciseType);
  const currentGym = Equipment_getCurrentGym(settings);
  return equipment ? currentGym.equipment[equipment] : undefined;
}


export function Equipment_legacyChanged(data: IEquipmentData): boolean {
  return data.setup != null && data.setupLegacyHash !== EquipmentSetup_legacyHash(data);
}


export function Equipment_setupIn(data: IEquipmentData, unit: IUnit): IEquipmentSetup {
  if (data.setup != null && !Equipment_legacyChanged(data)) {
    return data.setup;
  }
  return EquipmentSetup_fromLegacy(data, unit);
}


export function Equipment_getUnitOrDefaultForExerciseType(settings: ISettings, exerciseType?: IExerciseType): IUnit {
  const equipment = Equipment_getEquipmentDataForExerciseType(settings, exerciseType);
  return equipment?.unit ?? settings.units;
}


export function Equipment_getUnitForExerciseType(settings: ISettings, exerciseType?: IExerciseType): IUnit | undefined {
  const equipment = Equipment_getEquipmentDataForExerciseType(settings, exerciseType);
  const equipmentUnit = equipment?.unit;
  return equipmentUnit == null || equipmentUnit === settings.units ? undefined : equipmentUnit;
}


export function Equipment_currentEquipment(settings: ISettings): IAllEquipment {
  const currentGym = settings.gyms.find((g) => g.id === settings.currentGymId) ?? settings.gyms[0];
  return currentGym?.equipment;
}
