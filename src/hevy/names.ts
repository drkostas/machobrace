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

/** Names in the program library whose Hevy title the planner reads with a more exact name. */
const closest: Record<string, string> = {
  "Face Pull": "Face Pull",
  Skullcrusher: "Skullcrusher (Barbell)",
  "Bench Press, Dumbbell": "Bench Press (Dumbbell)",
  "Seated Calf Raise, Leverage Machine": "Seated Calf Raise",
  "Calf Press on Leg Press": "Calf Press (Machine)",
  "Step up, Bodyweight": "Step Up",
};

let titles: Map<string, string[]> | undefined;

/** The Hevy exercise for a name of the planner, or undefined when Hevy has none. `name` is the one that the planner reads in a log with this title. */
export function inHevy(name: string, settings: ISettings): { name: string; title: string } | undefined {
  if (!titles) {
    titles = new Map();
    for (const t of [...Object.keys(exerciseMapping), ...Object.keys(more)]) { const n = plannerName(t, settings); if (n) titles.set(n, [...(titles.get(n) ?? []), t]); }
  }
  const all = titles.get(name) ?? [], title = closest[name] ?? all.find((t) => t.startsWith(name.split(",")[0]!)) ?? all[0];
  return title === undefined ? undefined : { name: plannerName(title, settings)!, title };
}
