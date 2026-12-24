import { IEquipmentBand, IEquipmentSetup, IPlateCount, IUnit } from "../types";


type IEquipmentSetupType = IEquipmentSetup["type"];

export type IEquipmentBandColor = "yellow" | "red" | "blue" | "green" | "black" | "purple" | "orange" | "gray";


function defaultPlates(unit: IUnit): IPlateCount[] {
  return unit === "lb"
    ? [
        { weight: 45, num: 8 },
        { weight: 25, num: 4 },
        { weight: 10, num: 4 },
        { weight: 5, num: 4 },
        { weight: 2.5, num: 4 },
      ]
    : [
        { weight: 20, num: 8 },
        { weight: 10, num: 4 },
        { weight: 5, num: 4 },
        { weight: 2.5, num: 4 },
        { weight: 1.25, num: 4 },
      ];
}


function defaultBands(unit: IUnit): IEquipmentBand[] {
  const weights = unit === "lb" ? [10, 25, 40, 60, 80] : [5, 10, 20, 30, 40];
  const colors: IEquipmentBandColor[] = ["yellow", "red", "blue", "green", "black"];
  return colors.map((color, i) => ({
    name: EquipmentSetupEdit_bandColorName(color),
    color,
    weight: weights[i],
    num: 1,
  }));
}


export function EquipmentSetupEdit_bandColorName(color: IEquipmentBandColor): string {
  return color[0].toUpperCase() + color.slice(1);
}


export function EquipmentSetupEdit_default(type: IEquipmentSetupType, unit: IUnit): IEquipmentSetup {
  const isLb = unit === "lb";
  switch (type) {
    case "stack":
      return { type, unit, ranges: [isLb ? { from: 10, to: 200, step: 10 } : { from: 5, to: 100, step: 5 }] };
    case "plates":
      return { type, unit, base: isLb ? 45 : 20, plates: defaultPlates(unit), sides: 2 };
    case "fixed":
      return {
        type,
        unit,
        ranges: [isLb ? { from: 5, to: 50, step: 5 } : { from: 2.5, to: 25, step: 2.5 }],
        values: [],
      };
    case "electric":
      return isLb ? { type, unit, min: 5, max: 200, step: 1 } : { type, unit, min: 2, max: 90, step: 0.5 };
    case "bands":
      return { type, unit, bands: defaultBands(unit), combine: false };
  }
}
