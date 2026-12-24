import { ISettings, IPlannerSettings, IUnit } from "../types";
import { EquipmentDefaults_build } from "./equipmentDefaults";
import { MuscleRangePresets_apply } from "./muscleRangePresets";


export function Settings_programContentBuild(): Pick<ISettings, "timers" | "units" | "planner"> {
  return {
    timers: {
      warmup: 90,
      workout: 180,
      reminder: 900,
      getReady: 5,
    },
    units: "lb",
    planner: Settings_buildPlannerSettings(),
  };
}


export function Settings_build(units: IUnit = "lb"): ISettings {
  return {
    ...Settings_programContentBuild(),
    units,
    graphsSettings: {
      isSameXAxis: false,
      isWithBodyweight: false,
      isWithOneRm: true,
    },
    exerciseData: {},
    graphOptions: {},
    exerciseStatsSettings: {
      ascendingSort: false,
    },
    gyms: [
      {
        vtype: "gym",
        id: "default",
        name: "Main",
        equipment: EquipmentDefaults_build(units),
      },
    ],
    // Builds before 2026-09-26 require deletedGyms in VSettings. Drop with its removal migration.
    deletedGyms: [],
    volume: 1.0,
    vibration: false,
    startWeekFromMonday: false,
    lengthUnits: "in",
    workoutSettings: {
      targetType: "target",
    },
    statsEnabled: { weight: { weight: true }, length: {}, percentage: {} },
    exercises: {},
    graphs: { graphs: [], vtype: "graphs" },
    planner: Settings_buildPlannerSettings(),
    muscleGroups: {
      vtype: "muscle_groups_settings",
      data: {},
    },
  };
}


export function Settings_buildPlannerSettings(): IPlannerSettings {
  const planner = MuscleRangePresets_apply(
    {
      strengthSetsPct: 30,
      hypertrophySetsPct: 70,
      weeklyRangeSets: {},
      weeklyFrequency: {},
      synergistMultiplier: 0.5,
    },
    "moderate"
  );
  // Builds before the muscle group split list shoulders, back and forearms, and show empty ranges without these.
  return {
    ...planner,
    weeklyRangeSets: { ...planner.weeklyRangeSets, shoulders: [10, 12], back: [10, 12], forearms: [10, 12] },
    weeklyFrequency: { ...planner.weeklyFrequency, shoulders: 2, back: 2, forearms: 2 },
  };
}
