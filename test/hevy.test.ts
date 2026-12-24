import { expect, it } from "vitest";
import { afterSwap, defaultRules, findSwaps, fixedMinutes, gymWeights, plannerName, readLog, sameWeight, settingsFor, startWeight, type HevyWorkout, type Request } from "../src";

const settings = settingsFor(defaultRules);
const set = (kg: number, reps: number, type = "normal") => ({ type, weight_kg: kg, reps });
const workout = (day: number, minutes: number, exercises: HevyWorkout["exercises"]): HevyWorkout => ({ start_time: `2026-03-0${day}T10:00:00+00:00`, end_time: new Date(Date.UTC(2026, 2, day, 10, minutes)).toISOString(), exercises });
const log = [
  workout(4, 40, [{ title: "Bench Press (Barbell)", sets: [set(20, 10, "warmup"), set(60, 10), set(60, 9)] }]),
  workout(2, 40, [{ title: "Bench Press (Barbell)", sets: [set(55, 10)] }, { title: "Something Invented", sets: [set(10, 10)] }]),
];

it("knows the names of Hevy", () => {
  expect(plannerName("Bench Press (Barbell)", settings)).toBe("Bench Press");
  expect(plannerName("Seated Cable Row - V Grip (Cable)", settings)).toBe("Seated Row");
  expect(plannerName("Something Invented", settings)).toBeUndefined();
});

it("reads the last workout of an exercise without the warm-up, in any order", () => {
  const r = readLog(log, settings);
  expect(r.unknown).toEqual(["Something Invented"]);
  expect(r.exercises.get("Bench Press")).toMatchObject({ times: 2, last: "2026-03-04", sets: [{ kg: 60, reps: 10 }, { kg: 60, reps: 9 }], weights: [55, 60] });
});

it("suggests a weight that the gym has, and at most one step more", () => {
  const e = readLog(log, settings).exercises.get("Bench Press");
  const at = (reps: number, step?: number) => startWeight({ name: "Bench Press", sets: 3, reps, rest: 90 }, e, step)!;
  expect(at(15, 2.5).kg).toBe(55);
  expect(at(3, 2.5)).toEqual({ kg: 62.5, next: false });
  expect(at(3)).toEqual({ kg: 60, next: true }); // a machine with unknown steps, so the user takes the next weight it has
  expect(startWeight({ name: "Squat", sets: 3, reps: 8, rest: 90 }, undefined)).toBeNull();
});

it("knows that 23.8 and 24 are the same dumbbell", () => {
  expect(gymWeights([23.8, 24, 24, 26, 22])).toEqual([22, 24, 26]);
  expect(sameWeight(23.8, 24)).toBe(true);
  expect(sameWeight(22, 24)).toBe(false);
  expect(sameWeight(2, 3)).toBe(false);
});

it("finds the minutes that the sets do not explain", () => {
  const sets = Array.from({ length: 10 }, () => set(50, 10)); // 10 sets of 180 seconds are 30 minutes
  expect(fixedMinutes([workout(1, 42, [{ title: "Bench Press (Barbell)", sets }])], defaultRules)).toMatchObject({ minutes: 12, workouts: 1 });
  expect(fixedMinutes([], defaultRules).minutes).toBe(0);
});

it("forgets the weights of an older gym and the warm-up weights", () => {
  const at = (start_time: string, ...kg: number[]): HevyWorkout => ({ start_time, end_time: start_time, exercises: [{ title: "Bench Press (Barbell)", sets: kg.map((x) => set(x, 10)) }] });
  const e = (l: HevyWorkout[]) => readLog(l, settings).exercises.get("Bench Press")!.weights;
  expect(e([at("2026-01-02T10:00:00Z", 54.4), at("2026-09-01T10:00:00Z", 20, 50, 55)])).toEqual([50, 55]);
  expect(e([at("2026-01-02T10:00:00Z", 54.4)])).toEqual([54.4]);
});

it("asks about a replaced exercise and changes the plan only after the answer", () => {
  const did = workout(5, 40, [{ title: "Incline Bench Press (Barbell)", sets: [set(50, 10)] }, { title: "Squat (Barbell)", sets: [set(80, 10)] }]);
  const swaps = findSwaps(["Bench Press", "Squat"], did, settings);
  expect(swaps).toEqual([{ planned: "Bench Press", instead: ["Incline Bench Press"] }]);
  expect(findSwaps(["Bench Press", "Incline Bench Press", "Squat"], did, settings)).toEqual([]); // a shorter workout is no swap
  const request: Request = { program: "phul", days: [], always: ["Bench Press"] };
  expect(afterSwap(request, swaps[0]!, "busy")).toEqual(request);
  expect(afterSwap(request, swaps[0]!, "missing")).toMatchObject({ never: ["Bench Press"], always: [] });
});
