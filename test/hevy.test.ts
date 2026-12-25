import { expect, it } from "vitest";
import { afterSwap, defaultRules, findSwaps, fixedMinutes, gymWeights, plannerName, readLog, sameWeight, settingsFor, nextWeight, warmupSets, type HevyWorkout, type Request } from "../src";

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
  expect(r.exercises.get("Bench Press")).toMatchObject({ times: 2, last: "2026-03-04", sets: [{ kg: 60, reps: 10 }, { kg: 60, reps: 9 }], weights: [55, 60], all: [20, 55, 60], usual: 10 });
});

const done = (title: string, ...sets: [number, number, string?][]) => readLog([workout(4, 40, [{ title, sets: sets.map((x) => set(...x)) }])], settings).exercises.values().next().value!;

it("raises, keeps and lowers the weight by what the user did", () => {
  const bench = (...reps: number[]) => done("Bench Press (Barbell)", ...reps.map((r): [number, number] => [60, r]));
  expect(nextWeight([8, 12], bench(12, 12, 12), { step: 2.5 })).toMatchObject({ kg: 62.5, change: "up" }); // never more than one step above the heaviest
  expect(nextWeight([8, 12], bench(12, 12, 11), { step: 2.5 })).toMatchObject({ kg: 60, change: "same" });
  expect(nextWeight([8, 12], bench(8, 7, 6), { step: 2.5 })).toMatchObject({ change: "down" });
  expect(nextWeight([8, 12], bench(8, 7, 6), { step: 2.5 })!.kg).toBeLessThan(60);
  expect(nextWeight([8, 12], bench(9, 8, 7), { step: 2.5 })).toMatchObject({ kg: 60, change: "same" }); // one weak set is no reason
  expect(nextWeight([8, 12], bench(12, 12, 12), { step: 2.5, today: "2026-06-01" })).toMatchObject({ kg: 60, change: "pause" });
  expect(nextWeight([8, 12], undefined)).toBeNull();
});

it("never lowers the weight when a set is in the range", () => {
  for (let reps = 8; reps <= 12; reps++) for (const kg of [10, 24, 60, 200]) expect(nextWeight([8, 12], done("Bench Press (Barbell)", [kg, reps]), { step: 2 })!.kg).toBeGreaterThanOrEqual(kg);
});

it("says how many repetitions bring a big step, and the weight goes up at that number", () => {
  const raise = (kg: number, reps: number) => nextWeight([8, 12], done("Lateral Raise (Dumbbell)", [kg, reps], [kg, reps]), { step: 2 })!;
  expect(raise(12, 11).until).toBeUndefined(); // the sets are not full yet
  for (const kg of [4, 6, 8, 10, 12]) {
    const { until, change } = raise(kg, 12);
    expect(change).toBe("same");
    expect(raise(kg, until! - 1)).toMatchObject({ kg, until });
    expect(raise(kg, until!)).toMatchObject({ kg: kg + 2, change: "up" });
  }
  expect(raise(12, 12).until).toBe(13);
  expect(raise(18, 12)).toEqual({ kg: 20, next: false, change: "up" });
});

it("uses only the steps of the gym", () => {
  const curl = (...s: [number, number][]) => done("Bicep Curl (Dumbbell)", ...s);
  expect(nextWeight([8, 12], curl([23.8, 12], [24, 12], [24, 12]), { step: 2 })!.kg).toBe(26);
  expect(nextWeight([12, 15], curl([6, 15]), { step: 2 })).toMatchObject({ kg: 6, change: "same" }); // a third more weight is too much
  expect(nextWeight([12, 15], curl([6, 24]), { step: 2 })).toMatchObject({ kg: 8, change: "up" });
  expect(nextWeight([8, 12], done("Lat Pulldown (Cable)", [66, 12]))).toEqual({ kg: 66, next: true, change: "up" }); // unknown steps
});

it("makes warm-up sets that climb and stay below the working weight", () => {
  expect(warmupSets([[50, 8], [75, 5]], 90, undefined, 2.5)).toEqual([{ kg: 45, reps: 8 }, { kg: 67.5, reps: 5 }]);
  expect(warmupSets([[60, 8]], 73, done("Lat Pulldown (Cable)", [39, 10, "warmup"], [45, 10, "warmup"], [73, 10]))).toEqual([{ kg: 45, reps: 8 }]);
  expect(warmupSets([[50, 8], [75, 5]], 4, undefined, 2)).toEqual([{ kg: 2, reps: 8 }]);
  expect(warmupSets([[60, 8]], 73, done("Lat Pulldown (Cable)", [73, 10]))).toEqual([]);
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
