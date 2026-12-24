import { IEquipmentData, IEquipmentSetup, IPlate, IPlateCount, IStackSetup, IUnit, IWeight, IWeightRange } from "../types";
import { StringUtils_hashString } from "../utils/string";
import { EquipmentLoadSolver_reachable } from "./equipmentLoadSolver";
import { Weight_smartConvert } from "./weight";


type ILegacyFields = Pick<
  IEquipmentData,
  "bar" | "multiplier" | "plates" | "fixed" | "isFixed" | "useBodyweightForBar" | "isAssisting"
>;


const LEGACY_HASH_VERSION = "v2";

const MAX_LEGACY_FIXED = 200;

const MAX_LEGACY_BAND_TOTALS = 50;


const PLATE_EQUIVALENTS: [number, number][] = [
  [55, 25],
  [45, 20],
  [35, 15],
  [25, 10],
  [10, 5],
  [5, 2.5],
  [2.5, 1.25],
  [1.25, 0.5],
];


function convertWeight(value: number, from: IUnit, to: IUnit): number {
  if (from === to) {
    return value;
  }
  const pair = PLATE_EQUIVALENTS.find(([lb, kg]) => (from === "lb" ? lb : kg) === value);
  if (pair != null) {
    return to === "lb" ? pair[0] : pair[1];
  }
  return Weight_smartConvert({ value, unit: from }, to).value;
}


function weightsIn(weights: IWeight[], unit: IUnit): number[] {
  return weights.filter((w) => w.unit === unit).map((w) => w.value);
}


export function EquipmentSetup_fromLegacy(data: IEquipmentData, unit: IUnit): IEquipmentSetup {
  if (data.isFixed) {
    const fixedUnit = data.unit ?? unit;
    return { type: "fixed", unit: fixedUnit, ranges: [], values: weightsIn(data.fixed, fixedUnit) };
  }
  const usesBodyweight = !!data.useBodyweightForBar;
  return {
    type: "plates",
    unit,
    base: usesBodyweight ? 0 : data.bar[unit].value,
    plates: heaviestFirst(
      data.plates.filter((p) => p.weight.unit === unit).map((p) => ({ weight: p.weight.value, num: p.num }))
    ),
    sides: data.multiplier || 1,
    ...(data.isAssisting ? { direction: "assists" as const } : {}),
    ...(usesBodyweight ? { bodyweight: {} } : {}),
  };
}


function legacyBar(value: number, unit: IUnit): IEquipmentData["bar"] {
  const other: IUnit = unit === "lb" ? "kg" : "lb";
  const otherValue = convertWeight(value, unit, other);
  return unit === "lb"
    ? { lb: { value, unit: "lb" }, kg: { value: otherValue, unit: "kg" } }
    : { lb: { value: otherValue, unit: "lb" }, kg: { value, unit: "kg" } };
}


function legacyPlates(plates: IPlateCount[], unit: IUnit): IPlate[] {
  return plates.map((p) => ({ weight: { value: p.weight, unit }, num: p.num }));
}


function rangeValues(ranges: IWeightRange[], limit: number): number[] {
  const values: number[] = [];
  for (const range of ranges) {
    for (
      let value = range.from;
      value <= range.to + 1e-6 && values.length < limit && range.step > 0;
      value += range.step
    ) {
      values.push(Math.round(value * 1e6) / 1e6);
    }
  }
  return values;
}


function isAssistanceOnly(setup: IEquipmentSetup, base: number): boolean {
  return setup.direction === "assists" && setup.bodyweight == null && base === 0;
}


function legacyAssisting(setup: IEquipmentSetup, base: number): boolean {
  return setup.direction === "assists" && !isAssistanceOnly(setup, base);
}


function legacyStepPlates(setup: IEquipmentSetup, bar: number, step: number, count: number): ILegacyFields {
  return {
    bar: legacyBar(bar, setup.unit),
    multiplier: 1,
    plates: count > 0 && step > 0 ? legacyPlates([{ weight: step, num: count }], setup.unit) : [],
    fixed: [],
    isFixed: false,
    useBodyweightForBar: setup.bodyweight != null,
    isAssisting: legacyAssisting(setup, bar),
  };
}


function legacyFixed(setup: IEquipmentSetup, values: number[]): ILegacyFields {
  const unique = Array.from(new Set(values)).sort((a, b) => a - b);
  return {
    bar: legacyBar(0, setup.unit),
    multiplier: 1,
    plates: [],
    fixed: unique.map((value) => ({ value, unit: setup.unit })),
    isFixed: true,
    useBodyweightForBar: setup.bodyweight != null,
    isAssisting: legacyAssisting(setup, 0),
  };
}


function stackToLegacy(setup: IStackSetup): ILegacyFields {
  const ratio = setup.pullRatio ?? 1;
  const stacks = setup.stackCount ?? 1;
  const first = setup.ranges[0];
  if (first == null) {
    return legacyFixed(setup, []);
  }
  const step = first.step * stacks * ratio;
  if (setup.direction === "assists") {
    const start = setup.bodyweight != null ? 0 : (setup.base ?? 0) * ratio;
    return legacyStepPlates(setup, start, step, Math.floor(first.to / first.step + 1e-6));
  }
  const count = Math.floor((first.to - first.from) / first.step + 1e-6);
  return legacyStepPlates(setup, ((setup.base ?? 0) + first.from * stacks) * ratio, step, count);
}


export function EquipmentSetup_toLegacy(setup: IEquipmentSetup): ILegacyFields {
  switch (setup.type) {
    case "plates": {
      const ratio = setup.pullRatio ?? 1;
      return {
        bar: legacyBar(setup.base * ratio, setup.unit),
        multiplier: setup.sides,
        plates: legacyPlates(
          setup.plates.map((p) => ({ weight: p.weight * ratio, num: p.num })),
          setup.unit
        ),
        fixed: [],
        isFixed: false,
        useBodyweightForBar: setup.bodyweight != null,
        isAssisting: legacyAssisting(setup, setup.base),
      };
    }
    case "stack":
      return stackToLegacy(setup);
    case "electric":
      return legacyStepPlates(setup, setup.min, setup.step, Math.floor((setup.max - setup.min) / setup.step + 1e-6));
    case "fixed":
      return legacyFixed(setup, [...rangeValues(setup.ranges, MAX_LEGACY_FIXED), ...setup.values]);
    case "bands":
      return legacyFixed(setup, EquipmentLoadSolver_reachable(setup, {}, MAX_LEGACY_BAND_TOTALS).values);
  }
}


export function EquipmentSetup_legacyHash(data: IEquipmentData): string {
  const weight = (w: IWeight): [number, IUnit] => [w.value, w.unit];
  const canonical = JSON.stringify([
    weight(data.bar.lb),
    weight(data.bar.kg),
    data.plates.map((p) => [...weight(p.weight), p.num]),
    data.fixed.map(weight),
    data.isFixed,
    data.multiplier,
    !!data.useBodyweightForBar,
    !!data.isAssisting,
    data.unit ?? null,
  ]);
  return `${LEGACY_HASH_VERSION}:${StringUtils_hashString(canonical)}`;
}


function heaviestFirst(plates: IPlateCount[]): IPlateCount[] {
  return [...plates].sort((a, b) => b.weight - a.weight);
}


export function EquipmentSetup_sortPlates(setup: IEquipmentSetup): IEquipmentSetup {
  switch (setup.type) {
    case "plates":
      return { ...setup, plates: heaviestFirst(setup.plates) };
    case "stack":
    case "fixed":
      return setup.addOn != null ? { ...setup, addOn: heaviestFirst(setup.addOn) } : setup;
    default:
      return setup;
  }
}


export function EquipmentSetup_save(data: IEquipmentData, unsortedSetup: IEquipmentSetup): IEquipmentData {
  const setup = EquipmentSetup_sortPlates(unsortedSetup);
  const saved: IEquipmentData = { ...data, ...EquipmentSetup_toLegacy(setup), setup };
  return { ...saved, setupLegacyHash: EquipmentSetup_legacyHash(saved) };
}
