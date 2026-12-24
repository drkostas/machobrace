import { expect, it } from "vitest";
import { defaultRules, fixedMinutes, plannerName, readLog, settingsFor, startWeight, type HevyWorkout } from "../src";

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

it("starts near the last weight and at most one step above it", () => {
  const e = readLog(log, settings).exercises.get("Bench Press");
  const at = (reps: number) => startWeight({ name: "Bench Press", sets: 3, reps, rest: 90 }, e)!;
  expect(at(15)).toBeLessThan(60);
  expect(at(8)).toBeGreaterThanOrEqual(55);
  expect(at(3)).toBe(62.5);
  expect(startWeight({ name: "Squat", sets: 3, reps: 8, rest: 90 }, undefined)).toBeNull();
});

it("finds the minutes that the sets do not explain", () => {
  const sets = Array.from({ length: 10 }, () => set(50, 10)); // 10 sets of 180 seconds are 30 minutes
  expect(fixedMinutes([workout(1, 42, [{ title: "Bench Press (Barbell)", sets }])], defaultRules)).toMatchObject({ minutes: 12, workouts: 1 });
  expect(fixedMinutes([], defaultRules).minutes).toBe(0);
});

it("forgets the weights of an older gym", () => {
  const days = [54.4, 50, 50, 50, 50, 55].map((kg, i) => workout(i + 1, 40, [{ title: "Bench Press (Barbell)", sets: [set(kg, 10)] }]));
  expect(readLog(days, settings).exercises.get("Bench Press")!.weights).toEqual([50, 55]);
});
