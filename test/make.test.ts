import { describe, expect, it } from "vitest";
import { defaultRules, firstWeek, findProgram, inHevy, isHard, makeRoutine, readLog, replacements, settingsFor, startPrograms, today, type HevyWorkout } from "../src";
import { offered, ownMinutes } from "../src/routine/routine";

const settings = settingsFor(defaultRules), now = "2026-03-20T10:00:00Z", rules = { solverSeconds: 60 };

// An invented person who trains three times a week with a few machines.
const did = (day: number, titles: string[]): HevyWorkout => {
  const start = new Date(Date.parse("2026-01-05T17:00:00Z") + day * 86_400_000);
  return { start_time: start.toISOString(), end_time: new Date(start.getTime() + 50 * 60_000).toISOString(), exercises: titles.map((title) => ({ title, sets: [1, 2, 3].map(() => ({ type: "normal", weight_kg: 40, reps: 10 })) })) };
};
const upper = ["Bench Press (Dumbbell)", "Lat Pulldown (Cable)", "Lateral Raise (Dumbbell)", "Triceps Rope Pushdown"], lower = ["Leg Press (Machine)", "Seated Leg Curl (Machine)", "Seated Calf Raise", "Cable Crunch"];
const log = Array.from({ length: 24 }, (_, i) => did(i * 3, i % 2 ? lower : upper));

it("offers only exercises that Hevy has, under the names that a log gives them", () => {
  const all = offered(settings);
  expect(all.length).toBeGreaterThan(60);
  for (const x of all) expect(inHevy(x.name, settings), x.name).toMatchObject({ name: x.name });
  expect(inHevy("Squat", settings)?.title).toBe("Squat (Barbell)");
  expect(inHevy("Skullcrusher", settings)).toEqual({ name: "Skullcrusher, Barbell", title: "Skullcrusher (Barbell)" });
  expect(inHevy("Side Crunch", settings)).toBeUndefined();
});

it("starts each number of workouts from a program of the library that it can change", () => {
  for (const [n, s] of Object.entries(startPrograms)) {
    const week = firstWeek(findProgram(s.program).text)!;
    expect(s.days, n).toHaveLength(+n);
    for (const d of s.days) expect(week[d], s.program).toBeDefined();
  }
});

// The same person with the same sets, in workouts that took longer.
const longer = (minutes: number) => log.map((w) => ({ ...w, end_time: new Date(Date.parse(w.start_time) + minutes * 60_000).toISOString() }));

it("takes the minutes around the sets from the log, up to a limit", () => {
  const own = (l: HevyWorkout[]) => ownMinutes(l, defaultRules, settings, readLog(l, settings).exercises);
  const usual = own(longer(38)), limit = defaultRules.pace.fixedAtMost;
  expect(usual).toBeGreaterThan(0);
  expect(usual).toBeLessThan(limit);
  expect(own(longer(39))).toBe(usual + 1);
  expect(own(longer(75))).toBe(limit);
});

describe("a routine from a few answers", () => {
  it("gives whole workouts to somebody who logs few sets in a long workout", async () => {
    const slow = longer(90), m = await makeRoutine({ workouts: 3, minutes: 45, rules }, slow, { now });
    if (!m.ok) throw new Error(m.reason);
    for (const i of m.routine.workouts.keys()) {
      const t = today(m.routine, slow, { now, workout: i, minutes: 45 });
      expect(t.lifts.length, m.routine.workouts[i]!.name).toBeGreaterThanOrEqual(3);
      expect(t.planned).toBeLessThanOrEqual(45);
    }
  }, 120_000);

  it("prefers what the person already does and keeps the minutes", async () => {
    const m = await makeRoutine({ workouts: 4, minutes: 45, never: ["Leg Press (Machine)"], steps: { barbell: 2.5 }, rules }, log, { now });
    if (!m.ok) throw new Error(m.reason);
    const { routine } = m, titles = routine.workouts.flatMap((w) => w.lifts.map((l) => l.title));
    expect(routine).toMatchObject({ made: now, never: ["Leg Press"], steps: { barbell: 2.5 } });
    expect(titles).not.toContain("Leg Press (Machine)");
    for (const t of ["Bench Press (Dumbbell)", "Lat Pulldown (Cable)", "Lateral Raise (Dumbbell)", "Seated Leg Curl (Machine)", "Seated Calf Raise"]) expect(titles).toContain(t);
    expect(new Set(routine.workouts.map((w) => w.name)).size).toBe(4);
    expect(new Set(routine.workouts.map((w) => w.group))).toEqual(new Set(["Upper body", "Legs"]));
    for (const [i, w] of routine.workouts.entries()) {
      expect(w.lifts.filter((l) => isHard(l.name, defaultRules)).length).toBeLessThanOrEqual(1);
      expect(today(routine, log, { now, workout: i }).planned).toBeLessThanOrEqual(45);
    }
    // The person can replace every exercise, and each new one is in Hevy too.
    for (const l of replacements(routine, log, 0, routine.workouts[0]!.lifts[0]!.name)) expect(inHevy(l.name, settings)?.name, l.title).toBe(l.name);
  }, 120_000);

  it("works for somebody without a log, with two whole body workouts", async () => {
    const m = await makeRoutine({ workouts: 2, minutes: 60, rules }, [], { now });
    if (!m.ok) throw new Error(m.reason);
    expect(m.routine.workouts.map((w) => w.group)).toEqual(["Full body", "Full body"]);
    expect(m.routine.workouts[0]!.lifts.map((l) => l.title)).toEqual(expect.arrayContaining(["Squat (Barbell)", "Bench Press (Barbell)"]));
    for (const l of m.routine.workouts.flatMap((w) => w.lifts)) expect(l.title, l.name).toBe(inHevy(l.name, settings)!.title);
  }, 120_000);

  it("says why when it cannot", async () => {
    expect(await makeRoutine({ workouts: 9, minutes: 45 }, log, { now })).toEqual({ ok: false, reason: "A routine has 2 to 6 workouts." });
    expect(await makeRoutine({ workouts: 2, minutes: 3, rules }, log, { now })).toEqual({ ok: false, reason: "No week fits the days and the minutes." });
  }, 60_000);
});
