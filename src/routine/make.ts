import type { IScreenMuscle } from "../liftosaur/types";
import { readLog, type HevyWorkout } from "../hevy/log";
import { inHevy, plannerName } from "../hevy/names";
import { checkWeek, settingsFor } from "../planner/check";
import { findProgram, firstWeek, inPrograms, type Line } from "../planner/library";
import { planWeek, render, type Plan, type PlannedDay } from "../planner/plan";
import { rulesWith, type RuleChanges, type Rules } from "../planner/rules";
import { isHard, kindOf, lineFor } from "../planner/sets";
import type { Solver } from "../planner/solve";
import { offered, ownMinutes, toRoutine, type Routine } from "./routine";

/** What a person answers before the planner makes a routine. */
export interface Wishes {
  /** Workouts in a normal week. The routine has as many, one after the other. */
  workouts: number;
  /** Minutes for a usual workout, with the warm-up and the rests. */
  minutes: number;
  /** Muscles that get more sets. */
  more?: IScreenMuscle[];
  /** Titles in Hevy of exercises that the person does not want. */
  never?: string[];
  /** The smallest steps that this gym has, in kilograms. */
  steps?: Routine["steps"];
  rules?: RuleChanges;
}

export type Made = { ok: true; routine: Routine; plan: Plan } | { ok: false; reason: string };

/** The program that each number of workouts starts from, with its days. All of them are in the library with their author. */
export const startPrograms: Record<number, { program: string; days: number[] }> = {
  2: { program: "fierce-5", days: [0, 1] },
  3: { program: "fierce-5", days: [0, 1, 0] },
  4: { program: "phul", days: [0, 1, 2, 3] },
  5: { program: "bro-split", days: [0, 1, 2, 3, 4] },
  6: { program: "coolcicada-ppl", days: [0, 1, 2, 3, 4, 5] },
};

/** The habits of the last half year count. */
const RECENT_DAYS = 180;
/** An exercise with this many workouts in that time is one that the person does all the time. */
const OFTEN = 8;
/** An exercise in at least this many programs of the library is a common one. The planner offers only these to a person who has not done them. */
const COMMON = 8;
/** With fewer workouts than this in the log, the planner does not know the person yet. */
const KNOWN_FROM = 5;

/** A routine stays for weeks, so new exercises and other ones than in the program cost more than in the plan of one week. */
const COST = { unknown: 40, replacedKnown: 40 };
/** A person whom the planner does not know gets the exercises of the program, also when another one needs less time. */
const COST_NEW = { ...COST, replaced: 60, droppedFirst: 120, droppedStep: 20 };

const legs = new Set(["quadriceps", "hamstrings", "glutes", "calves", "adductors", "abductors"]);

/** "Upper body", "Legs" or "Full body", by the muscles that the exercises train. */
function groupOf(day: PlannedDay, rules: Rules): string {
  const all = Object.entries(checkWeek(render([day]), rules).muscles).filter(([m]) => rules.muscles.includes(m as IScreenMuscle) && m !== "abs");
  const sum = (of: typeof all) => of.reduce((a, [, x]) => a + x.sets, 0), share = sum(all.filter(([m]) => legs.has(m))) / (sum(all) || 1);
  return share > 0.65 ? "Legs" : share > 0.25 || day.exercises.some((e) => isHard(e.name, rules)) ? "Full body" : "Upper body";
}

/** "Upper body, bench press and seated row". The big exercises give the name. Two workouts never have the same one. */
function named(days: PlannedDay[], rules: Rules, titles: Map<string, string>): { name: string; group: string }[] {
  const short = (n: string) => (titles.get(n) ?? n).split(/ [(-]|,/)[0]!.toLowerCase(), used = new Set<string>();
  return days.map((d) => {
    const group = groupOf(d, rules), small = (n: string) => kindOf(n, rules) === "small";
    const lifts = [...new Set([...d.exercises.filter((e) => !small(e.name)), ...d.exercises.filter((e) => small(e.name))].map((e) => short(e.name)))];
    let name = [group, lifts.slice(0, 2).join(" and ")].filter(Boolean).join(", ");
    for (let k = 3; used.has(name) && k <= lifts.length; k++) name = `${group}, ${lifts.slice(0, k - 1).join(", ")} and ${lifts[k - 1]}`;
    for (let k = 2, first = name; used.has(name); k++) name = `${first} (${k})`;
    used.add(name);
    return { name, group };
  });
}

/**
 * Makes a routine from a few answers and the person's log. The exercises they already do come first, with the repetitions
 * they are used to. Every exercise is one that Hevy has.
 */
export async function makeRoutine(wishes: Wishes, log: HevyWorkout[], options: { now: string; solver?: Solver }): Promise<Made> {
  const start = startPrograms[wishes.workouts];
  if (!start) return { ok: false, reason: `A routine has ${Object.keys(startPrograms)[0]} to ${Object.keys(startPrograms).at(-1)} workouts.` };
  const since = new Date(Date.parse(options.now) - RECENT_DAYS * 86_400_000).toISOString(), recent = log.filter((w) => w.start_time >= since);
  const plain = rulesWith(wishes.rules), settings = settingsFor(plain), logged = readLog(recent, settings).exercises, knows = recent.length >= KNOWN_FROM;
  const rules: RuleChanges = { ...wishes.rules, cost: { ...(knows ? COST : COST_NEW), ...wishes.rules?.cost }, pace: { ...wishes.rules?.pace, fixedMinutes: wishes.rules?.pace?.fixedMinutes ?? ownMinutes(log, plain, settings, readLog(log, settings).exercises) } };
  const line = (name: string): Line => lineFor(name, plain, 2.5, logged.get(name)?.usual);

  const never = new Set((wishes.never ?? []).map((t) => plannerName(t, settings) ?? t));
  const first = firstWeek(findProgram(start.program).text)!, nameOf = (n: string) => inHevy(n, settings)?.name ?? n;
  const common = new Map<string, number>(), from = new Set(first.flatMap((d) => d.lines.map((l) => nameOf(l.name))));
  for (const [n, times] of inPrograms()) common.set(nameOf(n), Math.max(times, common.get(nameOf(n)) ?? 0));
  const titles = new Map([...offered(settings).filter((x) => from.has(x.name) || (common.get(x.name) ?? 0) >= COMMON), ...[...logged.values()].map((e) => ({ name: e.name, title: e.hevyTitle }))].filter((x) => !never.has(x.name)).map((x) => [x.name, x.title]));
  const days = start.days.map((i) => ({ name: first[i]!.name, exercises: first[i]!.lines.map((l) => line(nameOf(l.name))) }));

  const result = await planWeek({
    program: render(days), days: days.map(() => ({ minutes: wishes.minutes })), more: wishes.more, pool: [...titles.keys()].map(line), solver: options.solver, rules,
    ...(knows ? { known: [...logged.keys()], liking: Object.fromEntries([...logged].map(([n, e]) => [n, Math.min(1, e.times / OFTEN)])) } : { liking: Object.fromEntries([...common].map(([n, times]) => [n, Math.min(1, times / (2 * COMMON))])) }),
  });
  if (!result.ok) return { ok: false, reason: result.reason };
  if (result.plan.days.some((d) => !d.exercises.length)) return { ok: false, reason: `${wishes.minutes} minutes are not enough for a workout.` };
  const routine = toRoutine(result.plan.days, options.now, (n) => titles.get(n), { never: [...never], ...(wishes.steps ? { steps: wishes.steps } : {}), ...(wishes.rules ? { rules: wishes.rules } : {}) });
  const names = named(result.plan.days, plain, titles);
  return { ok: true, plan: result.plan, routine: { ...routine, workouts: routine.workouts.map((w, i) => ({ ...names[i]!, lifts: w.lifts })) } };
}
