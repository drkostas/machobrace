import { beforeAll, describe, expect, it } from "vitest";
import { checkWeek, defaultRules, findProgram, isHard, lineFor, planWeek, render, type Plan, type Request } from "../src";

const base: Request = { program: "phul", days: [60, 60, 60, 60].map((minutes) => ({ minutes })), rules: { solverSeconds: 60 } };
const plan = async (r: Partial<Request>): Promise<Plan> => {
  const x = await planWeek({ ...base, ...r });
  if (!x.ok) throw new Error(x.reason + x.conflicts.join());
  return x.plan;
};
const on = (p: Plan, name: string) => p.days.findIndex((d) => d.exercises.some((e) => e.name === name));
const legs = ["quadriceps", "hamstrings", "glutes", "calves"];

describe("a normal week", () => {
  let p: Plan;
  beforeAll(async () => { p = await plan({}); }, 90_000);

  it("keeps every day inside its minutes, counted again by Liftosaur's code", () => {
    const again = checkWeek(p.text, defaultRules);
    expect(again.days).toHaveLength(4);
    for (const d of again.days) { expect(d.minutes).toBeGreaterThan(30); expect(d.minutes).toBeLessThanOrEqual(60.01); }
  });
  it("trains every muscle and never passes the limits", () => {
    for (const m of defaultRules.muscles) { expect(p.check.muscles[m]!.sets, m).toBeGreaterThanOrEqual(4); expect(p.check.muscles[m]!.sets, m).toBeLessThanOrEqual(defaultRules.max); }
  });
  it("stays close to the program", () => {
    const names = p.days.flatMap((d) => d.exercises.map((e) => e.name));
    for (const lift of ["Bench Press", "Incline Bench Press"]) expect(names).toContain(lift);
    expect(new Set(names).size).toBe(names.length);
  });
  it("names each muscle that stays below its goal", () => {
    const low = defaultRules.muscles.filter((m) => p.check.muscles[m]!.sets < defaultRules.target);
    expect(p.short.map((s) => s.muscle)).toEqual(low);
  });
});

describe("wishes", () => {
  it("gives a chosen muscle more sets", async () => {
    const [a, b] = await Promise.all([plan({}), plan({ more: ["sideDelts"] })]);
    expect(b.check.muscles.sideDelts!.sets).toBeGreaterThanOrEqual(a.check.muscles.sideDelts!.sets + 3);
  }, 180_000);
  it("respects never, always and pairs that stay apart", async () => {
    const p = await plan({ never: ["Bench Press"], always: ["Hammer Curl"], apart: [["Bent Over Row", "Overhead Press"]] });
    expect(on(p, "Bench Press")).toBe(-1);
    expect(on(p, "Hammer Curl")).toBeGreaterThanOrEqual(0);
    const a = on(p, "Bent Over Row"), b = on(p, "Overhead Press");
    expect(a === -1 || a !== b).toBe(true);
  }, 90_000);
  it("has no leg work on a day with a hard run", async () => {
    const p = await plan({ days: [{ minutes: 60 }, { minutes: 60, noLegs: true }, { minutes: 60 }, { minutes: 60 }] });
    const c = checkWeek(`# Week 1\n${p.text.split("## ")[2] ? "## " + p.text.split("## ")[2] : ""}`, defaultRules);
    for (const e of p.days[1]!.exercises) expect(["Squat", "Deadlift", "Leg Press", "Lying Leg Curl", "Standing Calf Raise"]).not.toContain(e.name);
    for (const m of legs) expect(c.muscles[m]!.sets, m).toBeLessThanOrEqual(3);
  }, 90_000);
  it("moves the work of a lost day and keeps what was done", async () => {
    const done = [{ name: "Bench Press", sets: 3 }, { name: "Bent Over Row", sets: 3 }];
    const p = await plan({ days: [{ minutes: 60, done }, { minutes: 0 }, { minutes: 60 }, { minutes: 60 }] });
    expect(p.days[0]!.exercises.map((e) => [e.name, e.sets])).toEqual(done.map((d) => [d.name, d.sets]));
    expect(p.days[1]!.exercises).toEqual([]);
    for (const m of ["quadriceps", "hamstrings", "chest", "lats"]) expect(p.check.muscles[m]!.sets, m).toBeGreaterThanOrEqual(4);
  }, 90_000);
  it("uses only the exercises of the user, and never the squat with the leg press", async () => {
    const known = ["Bench Press", "Incline Bench Press", "Bent Over Row", "Lat Pulldown", "Shoulder Press", "Lateral Raise", "Bicep Curl", "Triceps Pushdown", "Squat", "Leg Press", "Romanian Deadlift, Barbell", "Seated Leg Curl", "Seated Calf Raise", "Cable Crunch"];
    const extra = known.map((name) => ({ name, sets: 3, reps: 8, rest: 90 }));
    const p = await plan({ days: base.days.map(() => ({ minutes: 45 })), known, onlyKnown: true, extra, rest: 90, apart: [["Leg Press", "Squat"]], goals: { biceps: 9 }, more: ["biceps"] });
    for (const d of p.days) {
      for (const e of d.exercises) { expect(known).toContain(e.name); expect(e.rest).toBe(90); }
      expect(d.exercises.filter((e) => ["Leg Press", "Squat"].includes(e.name)).length).toBeLessThanOrEqual(1);
    }
    for (const d of p.check.days) expect(d.minutes).toBeLessThanOrEqual(45.01);
    expect(p.check.muscles.biceps!.sets).toBeGreaterThanOrEqual(8);
  }, 90_000);
  it("has at most one very hard exercise in a workout, also with dumbbells", async () => {
    const names = ["Squat", "Front Squat", "Squat, Dumbbell", "Leg Press", "Romanian Deadlift, Barbell", "Deadlift"];
    expect(names.every((n) => isHard(n, defaultRules))).toBe(true);
    expect(["Seated Leg Curl", "Leg Extension", "Bent Over Row", "Calf Press on Leg Press", "Hip Thrust"].some((n) => isHard(n, defaultRules))).toBe(false);
    const p = await plan({ ...base, always: ["Squat", "Leg Press"] });
    for (const d of p.days) expect(d.exercises.filter((e) => isHard(e.name, defaultRules)).length).toBeLessThanOrEqual(1);
  }, 90_000);
  it("gives every kind of exercise its own repetitions, rest and warm-up", () => {
    const at = (n: string, usual?: number) => lineFor(n, defaultRules, 2.5, usual);
    expect(at("Squat")).toMatchObject({ reps: 6, rest: 150, progress: "dp(2.5kg, 6, 8)" });
    expect(at("Lat Pulldown")).toMatchObject({ reps: 8, rest: 90, warmup: [[60, 8]] });
    expect(at("Seated Calf Raise")).toMatchObject({ reps: 12, rest: 60, warmup: [] });
    expect(at("Bicep Curl", 10).reps).toBe(8);
    const text = (warmup: [number, number][]) => render([{ name: "Day", exercises: [{ ...at("Squat"), warmup }] }]);
    const minutes = (w: [number, number][]) => checkWeek(text(w), defaultRules).days[0]!.minutes;
    expect(text([[50, 8]])).toContain("warmup: 1x8 50%");
    expect(minutes([[50, 8]]) - minutes([])).toBeCloseTo((20 + 8 * 7 + 45) / 60, 5);
  });
  it("takes another solver", async () => {
    let seen = "";
    await expect(planWeek({ ...base, solver: async (problem) => { seen = problem; return null; } })).resolves.toMatchObject({ ok: false });
    expect(seen).toMatch(/^Minimize/);
  });
  it("says which wishes do not fit together", async () => {
    const r = await planWeek({ ...base, always: ["Squat"], never: ["Squat"] }).catch((e: Error) => e);
    expect(r instanceof Error || !r.ok).toBe(true);
    const days = base.days.map((_, i) => ({ minutes: i ? 0 : 60 }));
    const s = await planWeek({ ...base, days, always: ["Bench Press", "Overhead Press"], apart: [["Bench Press", "Overhead Press"]] });
    expect(s.ok).toBe(false);
    if (!s.ok) expect(s.conflicts).toContain("Bench Press and Overhead Press on different days");
  }, 120_000);
});

it("refuses a program whose notation it cannot change", async () => {
  await expect(planWeek({ ...base, program: "gzclp" })).rejects.toThrow(/notation/);
  expect(() => findProgram("nothing")).toThrow(/no program/);
});
