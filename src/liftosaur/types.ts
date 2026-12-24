import * as v from "valibot";


export const equipments = [
  "barbell",
  "cable",
  "dumbbell",
  "smith",
  "band",
  "kettlebell",
  "bodyweight",
  "leverageMachine",
  "medicineball",
  "ezbar",
  "trapbar",
] as const;

export const availableMuscles = [
  "Adductor Brevis",
  "Adductor Longus",
  "Adductor Magnus",
  "Biceps Brachii",
  "Brachialis",
  "Brachioradialis",
  "Deltoid Anterior",
  "Deltoid Lateral",
  "Deltoid Posterior",
  "Erector Spinae",
  "Gastrocnemius",
  "Gluteus Maximus",
  "Gluteus Medius",
  "Hamstrings",
  "Iliopsoas",
  "Infraspinatus",
  "Latissimus Dorsi",
  "Levator Scapulae",
  "Obliques",
  "Pectineous",
  "Pectoralis Major Clavicular Head",
  "Pectoralis Major Sternal Head",
  "Quadriceps",
  "Rectus Abdominis",
  "Sartorius",
  "Serratus Anterior",
  "Soleus",
  "Splenius",
  "Sternocleidomastoid",
  "Tensor Fasciae Latae",
  "Teres Major",
  "Teres Minor",
  "Tibialis Anterior",
  "Trapezius Lower Fibers",
  "Trapezius Middle Fibers",
  "Trapezius Upper Fibers",
  "Triceps Brachii",
  "Wrist Extensors",
  "Wrist Flexors",
] as const;


export const availableBodyParts: string[] = [
  "Back",
  "Calves",
  "Chest",
  "Forearms",
  "Hips",
  "Shoulders",
  "Thighs",
  "Upper Arms",
  "Waist",
];


export const exerciseKinds = ["core", "pull", "push", "legs", "upper", "lower"] as const;

export const graphExerciseSelectedTypes = ["weight", "volume"] as const;

export const graphMuscleGroupSelectedTypes = ["volume", "sets"] as const;

export const units = ["kg", "lb"] as const;

export const percentageUnits = ["%"] as const;

export const lengthUnits = ["in", "cm"] as const;

export const historyRecordChange = ["order"] as const;

export const targetTypes = ["target", "lasttime", "platescalculator", "e1rm"] as const;

export const exercisePickerSorts = ["name_asc", "similar_muscles"] as const;


export const screenMuscles: string[] = [
  "chest",
  "lats",
  "upperBack",
  "frontDelts",
  "sideDelts",
  "rearDelts",
  "biceps",
  "triceps",
  "quadriceps",
  "hamstrings",
  "glutes",
  "calves",
  "abs",
  "upperTraps",
  "lowerBack",
  "neck",
  "rotatorCuff",
  "forearmFlexors",
  "forearmExtensors",
  "obliques",
  "hipFlexors",
  "abductors",
  "adductors",
];


export const statsWeightDef = ["weight"] as const;

export const statsLengthDef = [
  "neck",
  "shoulders",
  "bicepLeft",
  "bicepRight",
  "forearmLeft",
  "forearmRight",
  "chest",
  "waist",
  "hips",
  "thighLeft",
  "thighRight",
  "calfLeft",
  "calfRight",
] as const;

export const statsPercentageDef = ["bodyfat"] as const;

export const statsHealthDef = ["sleep", "calories", "protein"] as const;


export const VUnit = v.picklist(units);

export type IUnit = v.InferOutput<typeof VUnit>;


export const rm1Formulas = ["rts", "epley", "brzycki", "lombardi"] as const;

export const VRm1Formula = v.picklist(rm1Formulas);

export type I1RMFormula = v.InferOutput<typeof VRm1Formula>;


export const VPercentageUnit = v.picklist(percentageUnits);

export type IPercentageUnit = v.InferOutput<typeof VPercentageUnit>;


export const VLengthUnit = v.picklist(lengthUnits);

export type ILengthUnit = v.InferOutput<typeof VLengthUnit>;


export const VExerciseKind = v.picklist(exerciseKinds);

export type IExerciseKind = v.InferOutput<typeof VExerciseKind>;


export const VMuscle = v.picklist(availableMuscles);

export type IMuscle = v.InferOutput<typeof VMuscle>;


export const VBodyPart = v.picklist(availableBodyParts as readonly string[]);

export type IBodyPart = v.InferOutput<typeof VBodyPart>;


export const VBuiltinEquipment = v.picklist(equipments);

export type IBuiltinEquipment = v.InferOutput<typeof VBuiltinEquipment>;


export const VExercisePickerSort = v.picklist(exercisePickerSorts);

export type IExercisePickerSort = v.InferOutput<typeof VExercisePickerSort>;


export const VExercisePickerScreen = v.picklist(["exercisePicker", "customExercise", "filter", "settings"] as const);

export type IExercisePickerScreen = v.InferOutput<typeof VExercisePickerScreen>;


export const VHistoryRecordChange = v.picklist(historyRecordChange);

export type IHistoryRecordChange = v.InferOutput<typeof VHistoryRecordChange>;


export const VTargetType = v.picklist(targetTypes);

export type ITargetType = v.InferOutput<typeof VTargetType>;


export const VProgressMode = v.picklist(["warmup", "workout"] as const);

export type IProgressMode = v.InferOutput<typeof VProgressMode>;


export const VTimedSetSide = v.picklist(["left", "right", "bilateral"] as const);

export type ITimedSetSide = v.InferOutput<typeof VTimedSetSide>;


// Liftoscript runtime failures are shown to the user as an alert and the offending change is dropped. Callers
// with no UI (the public API in lambda) pass this instead, so a failed script can be surfaced as an error
// response rather than silently no-opping.
export type IScriptErrorHandler = (message: string) => void;


export const VProgramTag = v.picklist([
  "first-starter",
  "beginner",
  "barbell",
  "dumbbell",
  "intermediate",
  "woman",
  "ppl",
  "hypertrophy",
] as const);

export type IProgramTag = v.InferOutput<typeof VProgramTag>;


export const VGraphExerciseSelectedType = v.picklist(graphExerciseSelectedTypes);

export type IGraphExerciseSelectedType = v.InferOutput<typeof VGraphExerciseSelectedType>;


export const VGraphMuscleGroupSelectedType = v.picklist(graphMuscleGroupSelectedTypes);

export type IGraphMuscleGroupSelectedType = v.InferOutput<typeof VGraphMuscleGroupSelectedType>;


export const VScreenMuscle = v.union([v.picklist(screenMuscles as readonly string[]), v.string()]);

export type IScreenMuscle = v.InferOutput<typeof VScreenMuscle>;


export const VEquipment = v.string();

export type IEquipment = v.InferOutput<typeof VEquipment>;


export const VExerciseId = v.string();

export type IExerciseId = v.InferOutput<typeof VExerciseId>;


export interface IWeight {
  value: number;
  unit: IUnit;
}

const _VWeight = v.object({
  value: v.number(),
  unit: VUnit,
});

export const VWeight: v.GenericSchema<IWeight> = _VWeight;


export interface IPercentage {
  value: number;
  unit: IPercentageUnit;
}

const _VPercentage = v.object({
  value: v.number(),
  unit: VPercentageUnit,
});

export const VPercentage: v.GenericSchema<IPercentage> = _VPercentage;


export interface ILength {
  value: number;
  unit: ILengthUnit;
}


export interface IPlate {
  weight: IWeight;
  num: number;
}


export interface IMetaExercises {
  bodyParts: IBodyPart[];
  targetMuscles: IMuscle[];
  synergistMuscles: IMuscle[];
  sortedEquipment?: IEquipment[];
}


export interface IExerciseType {
  id: IExerciseId;
  equipment?: IEquipment;
}

const _VExerciseType = v.object({
  id: VExerciseId,
  equipment: v.optional(VEquipment),
});

export const VExerciseType: v.GenericSchema<IExerciseType> = _VExerciseType;


export interface ICustomExercise {
  vtype: "custom_exercise";
  id: IExerciseId;
  name: string;
  isDeleted: boolean;
  meta: IMetaExercises;
  defaultEquipment?: IEquipment;
  types?: IExerciseKind[];
  clonedFrom?: IExerciseType;
  reuseImageFrom?: IExerciseType;
  largeImageUrl?: string;
  smallImageUrl?: string;
}

export type IAllCustomExercises = Partial<Record<string, ICustomExercise>>;


export interface ISet {
  vtype: "set";
  index: number;
  id: string;
  reps?: number;
  originalWeight?: IWeight | IPercentage;
  weight?: IWeight;
  minReps?: number;
  rpe?: number;
  logRpe?: boolean;
  timestamp?: number;
  isAmrap?: boolean;
  label?: string;
  timer?: number;
  setTimer?: number;
  isOverflowSetTimer?: boolean;
  auto?: boolean;
  askWeight?: boolean;
  isCompleted?: boolean;
  isUnilateral?: boolean;
  completedRepsLeft?: number;
  completedReps?: number;
  completedWeight?: IWeight;
  completedRpe?: number;
  completedSetTimer?: number;
  completedSetTimerLeft?: number;
  programSetIndex?: number;
}


export const VProgramState = v.record(v.string(), v.union([v.number(), VWeight, VPercentage]));

export type IProgramState = v.InferOutput<typeof VProgramState>;


export interface IHistoryEntryProgressSnapshot {
  diffState?: Record<string, string>;
  diffVars?: Record<string, string>;
  prints?: (number | IWeight | IPercentage)[][];
  updatePrints?: (number | IWeight | IPercentage)[][];
  printLines?: string[];
  updatePrintLines?: string[];
}


export interface IHistoryEntry {
  vtype: "history_entry";
  exercise: IExerciseType;
  sets: ISet[];
  warmupSets: ISet[];
  index: number;
  id: string;
  programExerciseId?: string;
  state?: IProgramState;
  vars?: IProgramState;
  notes?: string;
  changed?: boolean;
  isSuppressed?: boolean;
  superset?: string;
  updatePrints?: (number | IWeight | IPercentage)[][];
  updatePrintLines?: string[];
  descriptionSnapshot?: string;
  progressSnapshot?: IHistoryEntryProgressSnapshot;
}


export interface IProgramStateMetadataValue {
  userPrompted?: boolean;
}

const _VProgramStateMetadataValue = v.object({
  userPrompted: v.optional(v.boolean()),
});

export const VProgramStateMetadataValue: v.GenericSchema<IProgramStateMetadataValue> = _VProgramStateMetadataValue;


export const VProgramStateMetadata = v.record(v.string(), v.optional(VProgramStateMetadataValue));

export type IProgramStateMetadata = v.InferOutput<typeof VProgramStateMetadata>;


export interface IProgramSet {
  repsExpr: string;
  weightExpr: string;
  isAmrap?: boolean;
  rpeExpr?: string;
  minRepsExpr?: string;
  logRpe?: boolean;
  askWeight?: boolean;
  label?: string;
  timerExpr?: string;
}

const _VProgramSet = v.object({
  repsExpr: v.string(),
  weightExpr: v.string(),
  isAmrap: v.optional(v.boolean()),
  rpeExpr: v.optional(v.string()),
  minRepsExpr: v.optional(v.string()),
  logRpe: v.optional(v.boolean()),
  askWeight: v.optional(v.boolean()),
  label: v.optional(v.string()),
  timerExpr: v.optional(v.string()),
});

export const VProgramSet: v.GenericSchema<IProgramSet> = _VProgramSet;


export interface IProgramExerciseVariation {
  sets: IProgramSet[];
  quickAddSets?: boolean;
}

const _VProgramExerciseVariation = v.object({
  sets: v.array(VProgramSet),
  quickAddSets: v.optional(v.boolean()),
});

export const VProgramExerciseVariation: v.GenericSchema<IProgramExerciseVariation> = _VProgramExerciseVariation;


export interface IProgramExerciseWarmupSet {
  reps: number;
  value: IWeight | number;
  threshold: IWeight;
}

const _VProgramExerciseWarmupSet = v.object({
  reps: v.number(),
  value: v.union([VWeight, v.number()]),
  threshold: VWeight,
});

export const VProgramExerciseWarmupSet: v.GenericSchema<IProgramExerciseWarmupSet> = _VProgramExerciseWarmupSet;


export interface IWarmupSchemeSet {
  numberOfSets: number;
  reps: number;
  percentage?: number;
  weight?: IWeight;
  timer?: number;
}


export interface IExerciseWarmupDefaultSet extends IWarmupSchemeSet {
  threshold?: IWeight;
}


export interface IProgramExerciseReuseLogic {
  selected?: string;
  states: Record<string, IProgramState>;
}

const _VProgramExerciseReuseLogic = v.object({
  selected: v.optional(v.string()),
  states: v.record(v.string(), VProgramState),
});

export const VProgramExerciseReuseLogic: v.GenericSchema<IProgramExerciseReuseLogic> = _VProgramExerciseReuseLogic;


export interface IProgramExercise {
  exerciseType: IExerciseType;
  id: string;
  name: string;
  variations: v.InferOutput<typeof VProgramExerciseVariation>[];
  state: IProgramState;
  variationExpr: string;
  finishDayExpr: string;
  descriptions: string[];
  tags?: number[];
  updateDayExpr?: string;
  diffPaths?: string[];
  description?: string;
  descriptionExpr?: string;
  quickAddSets?: boolean;
  enableRepRanges?: boolean;
  enableRpe?: boolean;
  stateMetadata?: IProgramStateMetadata;
  timerExpr?: string;
  reuseLogic?: v.InferOutput<typeof VProgramExerciseReuseLogic>;
  warmupSets?: v.InferOutput<typeof VProgramExerciseWarmupSet>[];
  reuseFinishDayScript?: string;
  reuseUpdateDayScript?: string;
}


export interface IExercisePickerFilters {
  equipment?: IBuiltinEquipment[];
  type?: IExerciseKind[];
  muscles?: IMuscle[];
  isStarred?: boolean;
}


export interface IExercisePickerProgramExercise {
  type: "program";
  exerciseType: IExerciseType;
  week: number;
  dayInWeek: number;
}

const _VExercisePickerProgramExercise = v.object({
  type: v.literal("program"),
  exerciseType: VExerciseType,
  week: v.number(),
  dayInWeek: v.number(),
});

export const VExercisePickerProgramExercise: v.GenericSchema<IExercisePickerProgramExercise> =
  _VExercisePickerProgramExercise;


export interface IExercisePickerAdhocExercise {
  type: "adhoc";
  exerciseType: IExerciseType;
  label?: string;
}

const _VExercisePickerAdhocExercise = v.object({
  type: v.literal("adhoc"),
  exerciseType: VExerciseType,
  label: v.optional(v.string()),
});

export const VExercisePickerAdhocExercise: v.GenericSchema<IExercisePickerAdhocExercise> =
  _VExercisePickerAdhocExercise;


export interface IExercisePickerTemplate {
  type: "template";
  name: string;
  label?: string;
}

const _VExercisePickerTemplate = v.object({
  type: v.literal("template"),
  name: v.string(),
  label: v.optional(v.string()),
});

export const VExercisePickerTemplate: v.GenericSchema<IExercisePickerTemplate> = _VExercisePickerTemplate;


export const VExercisePickerSelectedExercise = v.union([
  VExercisePickerProgramExercise,
  VExercisePickerAdhocExercise,
  VExercisePickerTemplate,
]);

export type IExercisePickerSelectedExercise = v.InferOutput<typeof VExercisePickerSelectedExercise>;


export interface IExercisePickerState {
  screenStack: IExercisePickerScreen[];
  sort: IExercisePickerSort;
  filters: IExercisePickerFilters;
  selectedExercises: IExercisePickerSelectedExercise[];
  mode: "workout" | "program";
  showMuscles?: boolean;
  customExerciseName?: string;
  label?: string;
  templateName?: string;
  selectedTab?: number;
  editCustomExercise?: ICustomExercise;
  search?: string;
  exerciseType?: IExerciseType;
  entryIndex?: number;
  hideLabel?: boolean;
  hideTemplate?: boolean;
}


export interface IProgressUi {
  vtype?: "progress_ui";
  id?: string;
  editModal?: {
    programExerciseId: string;
    entryIndex: number;
  };
  dateModal?: {
    date: string;
    time: number;
  };
  exercisePicker?: {
    state?: IExercisePickerState;
  };
  equipmentModal?: {
    exerciseType?: IExerciseType;
  };
  rm1Modal?: {
    exerciseType?: IExerciseType;
  };
  editSetModal?: {
    isWarmup: boolean;
    entryIndex: number;
    exerciseType?: IExerciseType;
    programExerciseId?: string;
    set: ISet;
    setIndex?: number;
  };
  setTimerEditModal?: {
    entryIndex: number;
    setIndex: number;
  };
  roundingModal?: {
    entryIndex: number;
    setIndex: number;
  };
  exerciseBottomSheet?: {
    entryIndex: number;
  };
  entryIndexEditMode?: number;
  showSupersetPicker?: IHistoryEntry;
  forceUpdateEntryIndex?: boolean;
  isExternal?: boolean;
  nativeNotificationScheduled?: boolean;
}


export const VIntervals = v.array(v.tuple([v.number(), v.union([v.number(), v.undefined(), v.null()])]));

export type IIntervals = v.InferOutput<typeof VIntervals>;


export interface IHistoryRecord {
  vtype: "history_record" | "progress";
  date: string;
  programId: string;
  programName: string;
  day: number;
  dayName: string;
  entries: IHistoryEntry[];
  startTime: number;
  id: number;
  endTime?: number;
  week?: number;
  dayInWeek?: number;
  ui?: IProgressUi;
  intervals?: IIntervals;
  deletedProgramExercises?: Record<string, boolean | undefined>;
  userPromptedStateVars?: Record<string, IProgramState | undefined>;
  changes?: IHistoryRecordChange[];
  timerSince?: number;
  timerMode?: IProgressMode;
  timer?: number;
  timerEntryIndex?: number;
  timerSetIndex?: number;
  // The running clock for a time-based set. Lives on the record (not under `ui`) so it's version-tracked
  // and syncs across devices like the rest timer — a clock started on the watch shows in the app and vice
  // versa. `nonce` drives re-presenting the modal; `keepTiming` survives the AMRAP resolution.
  setTimer?: {
    entryIndex: number;
    setIndex: number;
    setId: string;
    id: string;
    side: ITimedSetSide;
    startedAt: number;
    nonce?: number;
    keepTiming?: boolean;
  };
  // Must stay a sibling of setTimer, never a phase inside it: the watch, the iOS widget and the Android
  // live update all read setTimer's presence as "the work clock is live".
  setTimerGetReady?: {
    entryIndex: number;
    setIndex: number;
    setId: string;
    id: string;
    side: ITimedSetSide;
    startedAt: number;
    getReady: number;
    nonce?: number;
  };
  // Lives on the record (not under `ui`) so it's version-tracked and syncs across devices like setTimer — an
  // AMRAP prompt opened on the watch shows in the app and vice versa, and resolving it on either device
  // dismisses it on both. `nonce` drives re-presenting the modal.
  amrapModal?: {
    entryIndex: number;
    setIndex: number;
    isAmrap?: boolean;
    logRpe?: boolean;
    askWeight?: boolean;
    userVars?: boolean;
    nonce?: number;
  };
  // The exercise the workout screen is scrolled to. Lives on the record (not under `ui`) so it version-syncs
  // across devices — auto-advancing past an exercise (EMOM/Tabata) on one client moves the others too.
  currentEntryIndex?: number;
  notes?: string;
  updatedAt?: number;
  // Which client wrote this workout, from the X-Liftosaur-Client header on the public API. Absent for
  // anything logged in our own apps. Provenance can't be reconstructed later, so it's recorded at write time.
  source?: string;
}


export interface IProgramWeek {
  id: string;
  name: string;
  days: { id: string }[];
  description?: string;
}


export interface IProgramDay {
  id: string;
  name: string;
  exercises: { id: string }[];
  description?: string;
}


export interface IPlannerProgramDay {
  name: string;
  exerciseText: string;
  id?: string;
  description?: string;
}


export interface IPlannerProgramWeek {
  name: string;
  days: IPlannerProgramDay[];
  id?: string;
  description?: string;
}


export interface IPlannerProgram {
  vtype: "planner";
  name: string;
  weeks: IPlannerProgramWeek[];
}


export interface IProgram {
  vtype: "program";
  exercises: IProgramExercise[];
  id: string;
  name: string;
  description: string;
  url: string;
  author: string;
  nextDay: number;
  days: IProgramDay[];
  weeks: IProgramWeek[];
  isMultiweek: boolean;
  tags: IProgramTag[];
  clonedAt?: number;
  shortDescription?: string;
  planner?: IPlannerProgram;
  updatedAt?: number;
  authorid?: string | null;
  source?: string | null;
}


export interface IStatsWeightValue {
  vtype: "stat";
  value: IWeight;
  timestamp: number;
  updatedAt?: number;
  appleUuid?: string;
  googleUuid?: string;
}

const _VStatsWeightValue = v.object({
  vtype: v.literal("stat"),
  value: VWeight,
  timestamp: v.number(),
  updatedAt: v.optional(v.number()),
  appleUuid: v.optional(v.string()),
  googleUuid: v.optional(v.string()),
});

export const VStatsWeightValue: v.GenericSchema<IStatsWeightValue> = _VStatsWeightValue;


export const VStatsWeight = v.object({
  weight: v.optional(v.array(VStatsWeightValue)),
});

export type IStatsWeight = v.InferOutput<typeof VStatsWeight>;


export interface IStatsLengthValue {
  vtype: "stat";
  value: ILength;
  timestamp: number;
  updatedAt?: number;
  appleUuid?: string;
  googleUuid?: string;
}


export type IStatsLength = Partial<Record<(typeof statsLengthDef)[number], IStatsLengthValue[]>>;


export interface IStatsPercentageValue {
  vtype: "stat";
  value: IPercentage;
  timestamp: number;
  updatedAt?: number;
  appleUuid?: string;
  googleUuid?: string;
}

const _VStatsPercentageValue = v.object({
  vtype: v.literal("stat"),
  value: VPercentage,
  timestamp: v.number(),
  updatedAt: v.optional(v.number()),
  appleUuid: v.optional(v.string()),
  googleUuid: v.optional(v.string()),
});

export const VStatsPercentageValue: v.GenericSchema<IStatsPercentageValue> = _VStatsPercentageValue;


export const VStatsPercentage = v.object({
  bodyfat: v.optional(v.array(VStatsPercentageValue)),
});

export type IStatsPercentage = v.InferOutput<typeof VStatsPercentage>;


// Read-only daily metrics imported from Apple Health / Health Connect (sleep minutes, dietary
// calories, protein grams). Unlike body measurements these are daily aggregates, keyed by the
// local-midnight timestamp of the day they belong to; the value is a plain number whose unit is
// implied by the key.
export interface IStatsHealthValue {
  vtype: "stat";
  value: number;
  timestamp: number;
  updatedAt?: number;
  appleUuid?: string;
  googleUuid?: string;
  // Read-only imported records can't be truly deleted (they'd just re-sync), so the user hides them
  // instead; the record stays in storage and re-syncs normally, it's just filtered out of the UI.
  hidden?: boolean;
}


export type IStatsHealthKey = (typeof statsHealthDef)[number];

export type IStatsHealth = Partial<Record<IStatsHealthKey, IStatsHealthValue[]>>;


function buildBoolPartial<K extends string>(
  keys: readonly K[]
): v.ObjectSchema<Record<K, v.OptionalSchema<v.BooleanSchema<undefined>, undefined>>, undefined> {
  const entries = keys.reduce<Record<string, v.OptionalSchema<v.BooleanSchema<undefined>, undefined>>>((memo, key) => {
    memo[key] = v.optional(v.boolean());
    return memo;
  }, {});
  return v.object(entries) as v.ObjectSchema<
    Record<K, v.OptionalSchema<v.BooleanSchema<undefined>, undefined>>,
    undefined
  >;
}


export const VStatsWeightEnabled = buildBoolPartial(statsWeightDef);

export type IStatsWeightEnabled = v.InferOutput<typeof VStatsWeightEnabled>;


export const VStatsLengthEnabled = buildBoolPartial(statsLengthDef);

export type IStatsLengthEnabled = v.InferOutput<typeof VStatsLengthEnabled>;


export const VStatsPercentageEnabled = buildBoolPartial(statsPercentageDef);

export type IStatsPercentageEnabled = v.InferOutput<typeof VStatsPercentageEnabled>;


export interface IStatsEnabled {
  weight: IStatsWeightEnabled;
  length: IStatsLengthEnabled;
  percentage: IStatsPercentageEnabled;
}


export interface ISettingsTimers {
  warmup?: number | null;
  workout?: number | null;
  reminder?: number;
  superset?: number;
  getReady?: number;
}


export interface ISettingsNotifications {
  restTimer?: boolean;
  reactions?: boolean;
  friendRequests?: boolean;
  programEdits?: boolean;
}


export const VGraph = v.union([
  v.object({ vtype: v.literal("graph"), type: v.literal("exercise"), id: VExerciseId }),
  v.object({
    vtype: v.literal("graph"),
    type: v.literal("statsWeight"),
    id: v.picklist(statsWeightDef),
  }),
  v.object({
    vtype: v.literal("graph"),
    type: v.literal("statsLength"),
    id: v.picklist(statsLengthDef),
  }),
  v.object({
    vtype: v.literal("graph"),
    type: v.literal("statsPercentage"),
    id: v.picklist(statsPercentageDef),
  }),
  v.object({ vtype: v.literal("graph"), type: v.literal("muscleGroup"), id: v.string() }),
]);

export type IGraph = v.InferOutput<typeof VGraph>;


export interface IWeightRange {
  from: number;
  to: number;
  step: number;
}


export interface IPlateCount {
  weight: number;
  num: number;
}


export interface IEquipmentSetupBase {
  unit: IUnit;
  rounding?: "down" | "nearest";
  direction?: "adds" | "assists";
  bodyweight?: { share?: number };
}


export interface IStackSetup extends IEquipmentSetupBase {
  type: "stack";
  base?: number;
  ranges: IWeightRange[];
  builtin?: number[];
  addOn?: IPlateCount[];
  addOnSides?: number;
  skipAddOnsInWarmups?: boolean;
  pullRatio?: number;
  stackCount?: number;
  showPinNumbers?: boolean;
}


export interface IEquipmentHorn {
  name: string;
  ratio: number;
}


export interface IPlatesSetup extends IEquipmentSetupBase {
  type: "plates";
  base: number;
  plates: IPlateCount[];
  sides: number;
  horns?: IEquipmentHorn[];
  warmupPlates?: number[];
  pullRatio?: number;
}


export interface IFixedSetup extends IEquipmentSetupBase {
  type: "fixed";
  ranges: IWeightRange[];
  values: number[];
  addOn?: IPlateCount[];
  skipAddOnsInWarmups?: boolean;
}


export interface IElectricSetup extends IEquipmentSetupBase {
  type: "electric";
  min: number;
  max: number;
  step: number;
}


export interface IEquipmentBand {
  name: string;
  color?: string;
  weight: number;
  num: number;
}


export interface IBandsSetup extends IEquipmentSetupBase {
  type: "bands";
  bands: IEquipmentBand[];
  combine: boolean;
}


export type IEquipmentSetup = IStackSetup | IPlatesSetup | IFixedSetup | IElectricSetup | IBandsSetup;


export interface IEquipmentData {
  vtype: "equipment_data";
  bar: { lb: IWeight; kg: IWeight };
  multiplier: number;
  plates: { weight: IWeight; num: number }[];
  fixed: IWeight[];
  isFixed: boolean;
  unit?: IUnit;
  name?: string;
  similarTo?: string;
  isDeleted?: boolean;
  useBodyweightForBar?: boolean;
  isAssisting?: boolean;
  notes?: string;
  setup?: IEquipmentSetup;
  setupLegacyHash?: string;
}

export type IAllEquipment = Partial<Record<string, IEquipmentData>>;


export interface IGraphOptions {
  movingAverageWindowSize?: number;
}


export interface IMuscleMultiplier {
  muscle: IMuscle;
  multiplier: number;
}


// The schema accepts any string key for muscleMultipliers so stale or future muscle
// keys do not invalidate storage. Consumers that need IMuscle keys narrow at the call site
// with `as IMuscle[]` after ObjectUtils_keys / Object.keys. (A union override here would
// create real structural divergence between IExerciseDataValue and the schema's inferred
// output, which would propagate through ISettings and break the IEquals check.)
export interface IExerciseDataValue {
  rm1?: IWeight;
  rounding?: number;
  equipment?: Record<string, string | undefined>;
  notes?: string;
  muscleMultipliers?: Record<string, number | undefined>;
  isUnilateral?: boolean;
  volumeMultiplier?: number;
  warmups?: IExerciseWarmupDefaultSet[];
}

export type IExerciseData = Partial<Record<string, IExerciseDataValue>>;


export interface IPlannerSettings {
  synergistMultiplier: number;
  strengthSetsPct: number;
  hypertrophySetsPct: number;
  weeklyRangeSets: Record<IScreenMuscle, [number, number] | undefined>;
  weeklyFrequency: Record<IScreenMuscle, number | undefined>;
}


export interface IGym {
  vtype: "gym";
  id: string;
  name: string;
  equipment: Record<IEquipment, IEquipmentData | undefined>;
}


export interface IWorkoutSettings {
  targetType: ITargetType;
  shouldHideGraphs?: boolean;
  shouldKeepProgramExerciseId?: boolean;
  shouldShowInvisibleEquipment?: boolean;
  pickerSort?: IExercisePickerSort;
  showWorkoutNotes?: boolean;
  showExerciseNotes?: boolean;
  shouldCollapseSets?: boolean;
}


export interface IGraphs {
  vtype: "graphs";
  graphs: IGraph[];
}


export interface IMuscleGroupsSettings {
  vtype: "muscle_groups_settings";
  data: Record<string, { name?: string; isHidden?: boolean; muscles?: IMuscle[] } | undefined>;
}


export interface ISettings {
  timers: ISettingsTimers;
  gyms: IGym[];
  deletedGyms?: string[];
  graphs: IGraphs;
  graphOptions: Record<string, IGraphOptions | undefined>;
  graphsSettings: {
    isSameXAxis?: boolean;
    isWithBodyweight?: boolean;
    isWithOneRm?: boolean;
    isWithProgramLines?: boolean;
    defaultType?: IGraphExerciseSelectedType;
    defaultMuscleGroupType?: IGraphMuscleGroupSelectedType;
  };
  exerciseStatsSettings: {
    ascendingSort?: boolean;
    hideWithoutWorkoutNotes?: boolean;
    hideWithoutExerciseNotes?: boolean;
  };
  exercises: Record<string, ICustomExercise | undefined>;
  statsEnabled: IStatsEnabled;
  units: IUnit;
  lengthUnits: ILengthUnit;
  volume: number;
  exerciseData: Record<string, IExerciseDataValue | undefined>;
  planner: IPlannerSettings;
  workoutSettings: IWorkoutSettings;
  muscleGroups: IMuscleGroupsSettings;
  appleHealthSyncWorkout?: boolean;
  appleHealthSyncMeasurements?: boolean;
  appleHealthSyncSleepNutrition?: boolean;
  appleHealthAnchor?: string;
  googleHealthSyncWorkout?: boolean;
  googleHealthSyncMeasurements?: boolean;
  googleHealthSyncSleepNutrition?: boolean;
  googleHealthAnchor?: string;
  healthConfirmation?: boolean;
  ignoreDoNotDisturb?: boolean;
  notifications?: ISettingsNotifications;
  currentGymId?: string;
  isPublicProfile?: boolean;
  nickname?: string;
  alwaysOnDisplay?: boolean;
  vibration?: boolean;
  startWeekFromMonday?: boolean;
  rm1formula?: I1RMFormula;
  textSize?: number;
  starredExercises?: Record<string, boolean | undefined>;
  recentExercises?: Partial<Record<string, string[]>>;
  theme?: "dark" | "light";
  currentBodyweight?: IWeight;
  affiliateEnabled?: boolean;
}


export interface IStats {
  weight: IStatsWeight;
  length: IStatsLength;
  percentage: IStatsPercentage;
  health?: IStatsHealth;
}


export type IDayData = {
  week?: number;
  day: number;
  dayInWeek?: number;
};
