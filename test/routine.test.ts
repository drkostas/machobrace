import { expect, it } from "vitest";
import { defaultRules, isHard, legsLater, lineFor, progress, replaceLift, replacements, today, toRoutine, type HevyWorkout, type Routine } from "../src";

// An invented person with an invented log.
const titles: Record<string, string> = { Squat: "Squat (Barbell)", "Leg Press": "Leg Press (Machine)", "Bench Press": "Bench Press (Barbell)", "Seated Row": "Seated Cable Row - V Grip (Cable)", "Lateral Raise": "Lateral Raise (Dumbbell)", "Hammer Curl": "Hammer Curl (Dumbbell)", "Seated Leg Curl": "Seated Leg Curl (Machine)", "Seated Calf Raise": "Seated Calf Raise", "Lat Pulldown": "Lat Pulldown (Cable)", "Triceps Pushdown": "Triceps Pushdown", "Leg Extension": "Leg Extension (Machine)" };
const day = (names: string[]) => names.map((n) => lineFor(n, defaultRules, 2.5));
const routine: Routine = toRoutine([
  { name: "Upper", exercises: day(["Bench Press", "Seated Row", "Lateral Raise"]) },
  { name: "Squat day", exercises: day(["Squat", "Seated Leg Curl", "Hammer Curl"]) },
  { name: "Upper two", exercises: day(["Lat Pulldown", "Triceps Pushdown", "Lateral Raise"]) },
  { name: "Press day", exercises: day(["Leg Press", "Seated Calf Raise", "Hammer Curl"]) },
], "2026-03-10T00:00:00Z", (n) => titles[n], { rules: { pace: { fixedMinutes: 8 } } });

const did = (date: string, names: string[], kg = 40, reps = 12): HevyWorkout => ({ start_time: `${date}T18:00:00+00:00`, end_time: `${date}T18:45:00+00:00`, exercises: names.map((n) => ({ title: titles[n]!, sets: [1, 2, 3].map(() => ({ type: "normal", weight_kg: kg, reps })) })) });
const before = [did("2026-03-01", Object.keys(titles))];
const names = (i: number) => routine.workouts[i]!.lifts.map((l) => l.name);
const now = "2026-03-20T10:00:00Z";

it("goes to the next workout, whatever the day", () => {
  expect(progress(routine, before)).toMatchObject({ next: 0, times: 0 }); // the log from before the routine does not count
  const one = [...before, did("2026-03-11", names(0))];
  expect(progress(routine, one).next).toBe(1);
  expect(progress(routine, [...one, did("2026-03-12", names(1)), did("2026-03-15", names(2))]).next).toBe(3);
  expect(progress(routine, [...one, did("2026-03-12", names(1)), did("2026-03-15", names(2)), did("2026-03-16", names(3))]).next).toBe(0);
});

it("returns to a workout that the user passed over, and ignores other training", () => {
  const log = [...before, did("2026-03-11", names(2))];
  expect(progress(routine, log).next).toBe(0);
  expect(progress(routine, [...log, did("2026-03-12", ["Leg Extension", "Hammer Curl"])]).times).toBe(1);
  expect(progress(routine, [...log, did("2026-03-12", names(0).slice(0, 2))]).last[0]).toMatch("2026-03-12"); // two of three are enough
});

it("gives the weights and the warm-up of the day", () => {
  const t = today(routine, before, { now });
  expect(t).toMatchObject({ workout: 0, name: "Upper", leftOut: [] });
  expect(t.minutes).toBe(t.planned);
  expect(t.lifts[0]).toMatchObject({ title: "Bench Press (Barbell)", kg: 42.5, change: "up", reps: [6, 8], rest: 120, last: { date: "2026-03-01" } });
  expect(t.lifts[0]!.warmupSets.length).toBe(2);
  expect(today(routine, [], { now }).lifts[0]!.kg).toBeUndefined(); // no log, no invented weight
});

it("fits the minutes of the day and leaves the routine as it is", () => {
  const saved = JSON.stringify(routine), full = today(routine, before, { now, workout: 1 });
  let sets = 0;
  for (const minutes of [15, 20, 25, 30, 35, full.planned, 60]) {
    const t = today(routine, before, { now, workout: 1, minutes }), n = t.lifts.reduce((a, l) => a + l.sets, 0);
    expect(t.minutes).toBeLessThanOrEqual(minutes);
    expect(t.lifts.every((l) => l.sets >= 2)).toBe(true);
    expect(t.lifts.length + t.leftOut.length).toBe(3);
    expect(n).toBeGreaterThanOrEqual(sets);
    sets = n;
    if (minutes === full.planned) expect(t.lifts).toEqual(full.lifts);
  }
  expect(sets).toBeGreaterThan(full.lifts.reduce((a, l) => a + l.sets, 0));
  expect(today(routine, before, { now, workout: 1, minutes: 20 }).lifts[0]!.name).toBe("Squat"); // the day is built around it
  expect(JSON.stringify(routine)).toBe(saved);
});

it("offers replacements for the same muscles and never a second very hard exercise", () => {
  const curl = replacements(routine, before, 1, "Seated Leg Curl");
  expect(curl.length).toBeGreaterThan(0);
  expect(curl.some((l) => isHard(l.name, defaultRules))).toBe(false);
  const squat = replacements(routine, before, 1, "Squat").map((l) => l.name);
  expect(squat).not.toContain("Leg Press"); // it is the hard exercise of another workout
  expect(squat[0]).toBe("Leg Extension"); // the user's own exercise comes first
  expect(replacements(routine, before, 1, "Bench Press")).toEqual([]);
});

it("keeps a replacement for one time or for ever, as the user says", () => {
  const to = replacements(routine, before, 1, "Squat")[0]!, at = "2026-03-12T10:00:00Z";
  const busy = replaceLift(routine, 1, "Squat", to, "busy", at);
  expect(today(busy, before, { now, workout: 1 }).lifts[0]!.name).toBe(to.name);
  expect(busy.workouts).toEqual(routine.workouts);
  const later = [...before, did("2026-03-13", ["Leg Extension", "Seated Leg Curl", "Hammer Curl"])];
  expect(today(busy, later, { now, workout: 1 }).lifts[0]!.name).toBe("Squat");
  const gone = replaceLift(routine, 1, "Hammer Curl", { ...to, name: "Bicep Curl", title: "Bicep Curl (Dumbbell)" }, "missing", at);
  expect(gone.workouts.flatMap((w) => w.lifts.map((l) => l.name))).not.toContain("Hammer Curl"); // it was in two workouts
  expect(gone).toMatchObject({ never: ["Hammer Curl"], changes: [{ from: "Hammer Curl", to: "Bicep Curl", reason: "missing" }] });
  expect(replacements(gone, before, 1, "Bicep Curl").map((l) => l.name)).not.toContain("Hammer Curl");
});

it("never gives an empty workout, however short the day is", () => {
  for (const minutes of [0, 5, 10]) {
    const t = today(routine, before, { now, workout: 1, minutes });
    expect(t.lifts.map((l) => [l.name, l.sets])).toEqual([["Squat", 2]]);
    expect(t.leftOut.length).toBe(2);
    expect(t.minutes).toBeGreaterThan(minutes); // it says how long that really takes
  }
});

it("moves heavy legs away from a run, and only once in a row", () => {
  const run = (start: string, minutes = 40) => ({ sport: "running", start, end: new Date(Date.parse(start) + minutes * 60_000).toISOString() });
  const one = [...before, did("2026-03-19", names(0))], ran = run("2026-03-20T06:00:00Z"); // the squat day is next
  expect(legsLater(routine, one, [ran], now)).toEqual({ workout: 2, after: ran, until: "2026-03-21T06:40:00.000Z" });
  expect(legsLater(routine, one, [], now)).toBeNull();
  expect(legsLater(routine, one, [run("2026-03-19T09:19:00Z")], now)).toBeNull(); // ended 24 hours and one minute ago
  expect(legsLater(routine, one, [run("2026-03-19T09:21:00Z")], now)).not.toBeNull();
  expect(legsLater(routine, one, [run("2026-03-20T09:00:00Z", 19)], now)).toBeNull(); // a warm-up on the treadmill
  expect(legsLater(routine, one, [run("2026-03-20T11:00:00Z")], now)).toBeNull(); // not over yet
  expect(legsLater(routine, before, [ran], now)).toBeNull(); // the upper body is next anyway
  const two = [...one, did("2026-03-20", names(2))], later = "2026-03-21T10:00:00Z";
  expect(progress(routine, two)).toMatchObject({ next: 1, done: [0, 2] });
  expect(legsLater(routine, two, [run("2026-03-21T06:00:00Z")], later)).toBeNull(); // the legs waited once already
});
