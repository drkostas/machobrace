import type { ISettings } from "../liftosaur/types";
import { Exercise_findByName, Exercise_fullName } from "../liftosaur/models/exercise";
import { exerciseMapping } from "../liftosaur/utils/importFromHevy";

/** Hevy exercises that Liftosaur's own list does not have, each with the closest exercise it knows. */
const more: Record<string, [string, string]> = {
  "Lat Pulldown - Close Grip (Cable)": ["Lat Pulldown", "cable"],
  "Seated Cable Row - V Grip (Cable)": ["Seated Row", "cable"],
  "Overhead Triceps Extension (Cable)": ["Triceps Extension", "cable"],
  "One-Arm Cable Cross Body Triceps Extension": ["Triceps Extension", "cable"],
  "Leg Raise Parallel Bars": ["Hanging Leg Raise", "bodyweight"],
  "Hip Thrust (Machine)": ["Hip Thrust", "leverageMachine"],
  "Single Leg Extensions": ["Leg Extension", "leverageMachine"],
  "Straight Arm Lat Pulldown (Cable)": ["Lat Pulldown", "cable"],
  "Iso-Lateral Low Row": ["Seated Row", "leverageMachine"],
  "Landmine Row": ["T Bar Row", "leverageMachine"],
  "Hip Adduction (Machine)": ["Hip Adductor", "leverageMachine"],
};

/** The planner's name for a Hevy exercise, or undefined when there is none. */
export function plannerName(hevyTitle: string, settings: ISettings): string | undefined {
  const m = more[hevyTitle] ?? exerciseMapping[hevyTitle];
  if (!m) return undefined;
  const e = Exercise_findByName(m[0], {});
  return e && Exercise_fullName({ ...e, equipment: (m[1] ?? e.defaultEquipment) as typeof e.equipment }, settings);
}
