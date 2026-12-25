import { expect, it } from "vitest";
import { defaultRules, lighterWeeks, lineFor, progress, takeLighter, today, toRoutine, type HevyWorkout } from "../src";

// An invented person who trains on days 0, 2 and 4 of every week.
const DAY = 86_400_000, start = Date.parse("2026-03-02T18:00:00Z"), on = (day: number, hour = 0) => new Date(start + day * DAY + hour * 3_600_000).toISOString();
const days = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i).filter((d) => [0, 2, 4].includes(d % 7));
const rule = defaultRules.lighter, made = on(-1);
const weeks = (d: number[], skipped?: string[], since = made) => lighterWeeks(d.map((x) => on(x)), since, rule, skipped).map((w) => (Date.parse(w.from) - start) / DAY);

it("comes after five weeks without a break, and again five weeks after its end", () => {
  expect(weeks(days(0, 35))).toEqual([]);
  expect(weeks(days(0, 100))).toEqual([35, 77]);
  expect(lighterWeeks(days(0, 36).map((x) => on(x)), made, rule)[0]).toEqual({ from: on(35), last: on(41), until: on(41, 12), skipped: false });
});

it("starts the count again after a week without training, and never comes for a user who trains little", () => {
  expect(weeks([...days(0, 26), ...days(35, 69)])).toEqual([]); // the break ends on day 35
  expect(weeks([...days(0, 26), ...days(35, 71)])).toEqual([70]);
  expect(weeks(days(0, 200).filter((d) => d % 7 !== 4))).toEqual([]);
  expect(weeks(days(0, 32).concat([33, 34, 35]))).toEqual([35]);
});

it("does not look back to the time before the routine, and does not depend on where an old log starts", () => {
  expect(weeks(days(0, 100), [], on(50))).toEqual([51, 93]);
  const broken = [...days(0, 26), ...days(35, 120)];
  expect(weeks(broken.slice(6))).toEqual(weeks(broken));
});

it("gives nothing for an empty log", () => expect(lighterWeeks([], made, rule)).toEqual([]));

const titles: Record<string, string> = { "Bench Press": "Bench Press (Barbell)", "Seated Row": "Seated Cable Row - V Grip (Cable)", "Lateral Raise": "Lateral Raise (Dumbbell)" };
const names = Object.keys(titles), routine = toRoutine([{ name: "Upper", exercises: names.map((n) => lineFor(n, defaultRules, 3)) }], made, (n) => titles[n], { rules: { pace: { fixedMinutes: 8 } } });
const did = (d: number, sets = 3, reps = 12, kg = 40): HevyWorkout => ({ start_time: on(d), end_time: on(d, 0.75), exercises: names.map((n) => ({ title: titles[n]!, sets: Array.from({ length: sets }, () => ({ type: "normal", weight_kg: kg, reps })) })) });
const before = days(0, 36).map((d) => did(d)), at = (d: number, log = before, r = routine, minutes?: number) => today(r, log, { now: on(d), minutes });

it("halves the sets, keeps the weights and stops at the lowest repetitions", () => {
  const usual = at(34, before.slice(0, -1)), easy = at(37);
  expect(usual.lighter).toBeUndefined();
  expect(easy.lighter).toMatchObject({ from: on(35), skipped: false });
  expect(easy.lifts.map((l) => [l.sets, l.reps, l.kg, l.change])).toEqual(usual.lifts.map((l) => [2, [l.reps[0], l.reps[0]], 40, "same"]));
  expect(usual.lifts[0]).toMatchObject({ kg: 42.5, change: "up" });
  expect(easy.minutes).toBeLessThan(usual.minutes);
  for (const minutes of [45, 60]) expect(at(37, before, routine, minutes).lifts).toEqual(easy.lifts); // a long day gets no extra sets
  expect(at(37, before, routine, 15).minutes).toBeLessThanOrEqual(15);
});

it("goes on afterwards where the user was, because the easy sets do not count for the weights", () => {
  const log = [...before, did(37, 2, 6), did(39, 2, 6)], after = at(42, log);
  expect(after.lighter).toBeUndefined();
  expect(after.lifts[0]).toMatchObject({ kg: 42.5, change: "up", sets: 3, last: { date: on(35).slice(0, 10) } });
  expect(progress(routine, log).times).toBe(before.length + 2); // they still count as done
  expect(at(42, [...before, did(37, 3, 12, 45)]).lifts[0]!.kg).toBeGreaterThan(45); // the user did all the sets anyway
});

it("lets the user train as usual, and change their mind", () => {
  const usual = takeLighter(routine, on(35), false), t = at(37, before, usual);
  expect(t.lighter).toMatchObject({ from: on(35), skipped: true });
  expect(t.lifts[0]).toMatchObject({ sets: 3, kg: 42.5, change: "up" });
  expect(at(42, [...before, did(37, 2, 6)], usual).lifts[0]).toMatchObject({ kg: 40, change: "same" }); // now two sets are only a short day
  expect(at(37, before, takeLighter(usual, on(35), true)).lifts).toEqual(at(37).lifts);
  expect(weeks(days(0, 100), [on(35)])).toEqual([35, 70]);
});
