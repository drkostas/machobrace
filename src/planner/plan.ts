import type { IScreenMuscle } from "../liftosaur/types";
import { checkWeek, settingsFor, type CheckedWeek } from "./check";
import { findProgram, firstWeek, libraryExercises, type Line } from "./library";
import { isHard, kindOf } from "./sets";
import { rulesWith, type RuleChanges, type Rules } from "./rules";
import { Model, solve, type Solver, type Term } from "./solve";

export interface DayRequest {
  /** Minutes for the whole workout. Zero means that there is no workout. */
  minutes: number;
  /** No leg exercises, for example because of a hard run. */
  noLegs?: boolean;
  /** Exercises that were already trained on this day. The planner keeps them and plans the other days around them. */
  done?: { name: string; sets: number }[];
}

export interface Request {
  /** A program from the library, or the text of one. */
  program: string;
  days: DayRequest[];
  more?: IScreenMuscle[];
  less?: IScreenMuscle[];
  /** Weekly sets for single muscles, in the place of the general goal. */
  goals?: Partial<Record<IScreenMuscle, number>>;
  /** Pairs that must not be on the same day. */
  apart?: [string, string][];
  never?: string[];
  always?: string[];
  /** Exercises that the user has logged before. Others stay possible but cost more. Leave it out to treat all the same. */
  known?: string[];
  /** Use only the exercises in `known` and `always`. */
  onlyKnown?: boolean;
  /** 0 to 1 for each exercise, where 1 is one that the user does all the time. Exercises without a number count as 1. */
  liking?: Record<string, number>;
  /** Fewest repetitions in a set. Heavier exercises of the program move up to this number. */
  minReps?: number;
  /** Seconds of rest after each set, when the user keeps one pace and not the rests of the program. */
  rest?: number;
  /** Exercises with the repetitions and the weight step of the user. They come before the ones of the library. */
  extra?: Line[];
  /** The only exercises to choose from, each with its own repetitions and rest. The library and `extra` are left out. */
  pool?: Line[];
  rules?: RuleChanges;
  /** Another solver in the place of HiGHS. */
  solver?: Solver;
}

export interface PlannedDay { name: string; exercises: Line[] }
export interface Shortfall { muscle: string; sets: number; wanted: number }
export interface Plan {
  text: string;
  days: PlannedDay[];
  check: CheckedWeek;
  /** Muscles that stay below their goal because the minutes are not enough. */
  short: Shortfall[];
  /** What changed against the program. */
  added: string[];
  dropped: string[];
  proven: boolean;
  cost: number;
}
export type PlanResult = { ok: true; plan: Plan } | { ok: false; reason: string; conflicts: string[] };

const legs = new Set(["quadriceps", "hamstrings", "glutes", "calves", "adductors", "abductors"]);

interface Exercise extends Line { minutes: number[]; muscles: Record<string, number>; main: string[]; leg: boolean; core: boolean }

/** Measures one exercise with Liftosaur's code, so that the solver uses the same numbers as the check afterwards. */
function measure(line: Line, rules: Rules): Exercise {
  const settings = settingsFor(rules);
  const { min, max } = rules.setsPerExercise;
  const minutes: number[] = [];
  let muscles: Record<string, number> = {};
  for (let k = min; k <= max; k++) {
    const c = checkWeek(render([{ name: "Day", exercises: [{ ...line, sets: k }] }]), rules, settings);
    minutes[k] = c.days[0]!.minutes - rules.pace.fixedMinutes;
    if (k === min) muscles = Object.fromEntries(Object.entries(c.muscles).filter(([, m]) => m.sets > 0).map(([n, m]) => [n, m.sets / k]));
  }
  const sum = (f: (n: string) => boolean) => Object.entries(muscles).reduce((a, [n, w]) => a + (f(n) ? w : 0), 0);
  const main = Object.keys(muscles).filter((n) => muscles[n] === 1);
  return { ...line, minutes, muscles, main, leg: sum((n) => legs.has(n)) > sum((n) => !legs.has(n) && n !== "abs" && n !== "lowerBack"), core: main.includes("abs") };
}

/** The same exercise with more repetitions, and a progression that starts there. */
export function atLeast(l: Line, reps: number): Line {
  return l.reps >= reps ? l : { ...l, reps, progress: l.progress?.replace(/, \d+, \d+\)/, `, ${reps}, ${reps + 4})`) };
}

const known = new Map<string, Exercise>();
function measureCached(l: Line, rules: Rules): Exercise {
  const key = JSON.stringify([l.name, l.reps, l.rest, l.warmup, rules.pace, rules.helperShare, rules.setsPerExercise]);
  if (!known.has(key)) known.set(key, measure(l, rules));
  return known.get(key)!;
}

/** 1 means that two exercises train the same muscles in the same share. */
export function likeness(a: Pick<Exercise, "muscles">, b: Pick<Exercise, "muscles">): number {
  const names = new Set([...Object.keys(a.muscles), ...Object.keys(b.muscles)]);
  let ab = 0, aa = 0, bb = 0;
  for (const n of names) { const x = a.muscles[n] ?? 0, y = b.muscles[n] ?? 0; ab += x * y; aa += x * x; bb += y * y; }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}

/** A replacement takes the repetitions and the rest of the exercise it replaces, and keeps its own weight step. */
function inPlaceOf(l: Line, place: Line): Line {
  const step = l.progress?.match(/dp\(([^,]+),/)?.[1] ?? "2.5kg", range = place.progress?.match(/, (\d+), (\d+)\)/);
  return { name: l.name, sets: l.sets, reps: place.reps, rest: place.rest, progress: `dp(${step}, ${range?.[1] ?? place.reps}, ${range?.[2] ?? place.reps + 4})` };
}

const matches = (exercise: string, wish: string) => exercise === wish || exercise.startsWith(wish + ",");

export function render(days: PlannedDay[]): string {
  // An exercise on two days has one progression, because Liftosaur allows only one for each exercise.
  const progress = new Map<string, string>();
  for (const e of days.flatMap((d) => d.exercises)) if (e.progress && !progress.has(e.name)) progress.set(e.name, e.progress);
  const row = (e: Line) => `${e.name} / ${e.sets}x${e.reps} / 60% / ${e.rest}s${e.warmup?.length ? ` / warmup: ${e.warmup.map(([p, r]) => `1x${r} ${p}%`).join(", ")}` : ""}${progress.has(e.name) ? ` / progress: ${progress.get(e.name)}` : ""}\n`;
  return "# Week 1\n" + days.filter((d) => d.exercises.length).map((d) => `## ${d.name}\n` + d.exercises.map(row).join("")).join("\n");
}

export async function planWeek(request: Request): Promise<PlanResult> {
  const hard: [string, Partial<Request>][] = [];
  const first = await attempt(request);
  if (first) return { ok: true, plan: first };
  (request.apart ?? []).forEach((p, i) => hard.push([`${p[0]} and ${p[1]} on different days`, { apart: request.apart!.filter((_, j) => j !== i) }]));
  (request.always ?? []).forEach((n, i) => hard.push([`${n} every week`, { always: request.always!.filter((_, j) => j !== i) }]));
  (request.never ?? []).forEach((n, i) => hard.push([`never ${n}`, { never: request.never!.filter((_, j) => j !== i) }]));
  const conflicts: string[] = [];
  // On a busy computer the short time can end without an answer. Then this wish is not named, and the others still are.
  const solverSeconds = Math.max(5, (request.rules?.solverSeconds ?? 0) / 4);
  for (const [label, change] of hard) if (await attempt({ ...request, ...change, rules: { ...request.rules, solverSeconds } }).catch(() => null)) conflicts.push(label);
  return { ok: false, conflicts, reason: conflicts.length ? "These wishes do not fit together. The week works when one of them is left out." : "No week fits the days and the minutes." };
}

async function attempt(request: Request): Promise<Plan | null> {
  const rules = rulesWith(request.rules);
  const text = request.program.includes("\n") ? request.program : findProgram(request.program).text;
  const start = firstWeek(text);
  if (!start) throw new Error("This program uses a notation that the planner cannot change yet.");
  if (start.length !== request.days.length) throw new Error(`The program has ${start.length} days and the request has ${request.days.length}.`);
  const mine = request.pool ?? request.extra ?? [], pool = new Map((request.pool ? [] : libraryExercises(start.flatMap((d) => d.lines))).map((l) => [l.name, l]));
  for (const l of mine) pool.set(l.name, l);
  for (const n of request.always ?? []) if (![...pool.keys()].some((e) => matches(e, n))) throw new Error(`The planner does not know the exercise "${n}".`);
  const allowed = (n: string) => !request.onlyKnown || !request.known || request.known.includes(n) || (request.always ?? []).some((x) => matches(n, x) && !request.known!.some((k) => matches(k, x)));
  // A line of the user keeps its own repetitions, rest and warm-up everywhere.
  const extra = new Map(mine.map((l) => [l.name, l]));
  const own = (l: Line): Line => { const x = extra.get(l.name) ?? l; return { ...atLeast(x, request.minReps ?? 0), rest: request.rest ?? x.rest }; };
  const lines = [...pool.values()].filter((l) => (allowed(l.name) && !(request.never ?? []).some((n) => matches(l.name, n))) || request.days.some((d) => d.done?.some((x) => x.name === l.name)));
  const all = lines.map((l) => measureCached(own(l), rules));
  const { min, max } = rules.setsPerExercise, c = rules.cost;
  const isKnown = (e: Exercise) => !request.known || request.known.includes(e.name);
  const strange = (e: Exercise) => (isKnown(e) ? c.seldom * (1 - (request.liking?.[e.name] ?? 1)) : c.unknown);
  const few = (e: Exercise, k: number) => (k > 2 ? 0 : ["hard", "heavy"].includes(kindOf(e.name, rules)) ? c.twoSetsHeavy : c.twoSets);
  const m = new Model();
  type Slot = { day: number; e: Exercise; k: number; v: string; place: number };
  const slots: Slot[] = [];
  const open = request.days.map((d, i) => ({ ...d, i })).filter((d) => d.minutes > 0 && !d.done);

  // Every exercise of the program has a place. It is filled by that exercise, by one that is alike, or by none.
  for (const [i, day] of start.entries()) {
    if (request.days[i]!.done) continue;
    day.lines.forEach((l, order) => {
      const wanted = measureCached(own(l), rules);
      const lost = !request.days[i]!.minutes || (request.days[i]!.noLegs && wanted.leg);
      const mine: Slot[] = [];
      for (const d of open) {
        if (d.i !== i && !lost) continue;
        for (const x of all) {
          const e = x.name === wanted.name ? wanted : extra.has(x.name) ? x : measureCached(inPlaceOf(x, wanted), rules);
          if ((d.noLegs && e.leg) || e.core !== wanted.core) continue;
          const alike = e.name === wanted.name ? 1 : likeness(e, wanted);
          if (alike < rules.similar) continue;
          if (e.name !== wanted.name && !isKnown(e) && all.some((x) => x.name === wanted.name)) continue;
          for (let k = min; k <= max; k++) {
            const s = { day: d.i, e, k, v: m.bool(), place: order };
            m.pay((e.name === wanted.name ? 0 : (isKnown(wanted) && all.some((x) => x.name === wanted.name) ? c.replacedKnown : c.replaced) + c.different * (1 - alike)) + strange(e) + (d.i === i ? 0 : c.moved) + few(e, k) + c.changedSet * Math.abs(k - Math.min(max, Math.max(min, l.sets))), s.v);
            mine.push(s);
          }
        }
      }
      const none = m.bool();
      m.pay(Math.max(c.droppedLast, c.droppedFirst - order * c.droppedStep), none);
      m.add([...mine.map((s): Term => [1, s.v]), [1, none]], "=", 1);
      slots.push(...mine);
    });
  }
  // A few extra exercises may help a muscle that the program leaves short.
  for (const d of open) {
    const more: Slot[] = [];
    const lines = start[d.i]!.lines.map((l) => measureCached(l, rules)), hasLegs = lines.some((e) => e.leg), hasUpper = lines.some((e) => !e.leg && !e.core);
    for (const e of all) {
      const asked = (request.always ?? []).some((n) => matches(e.name, n));
      const helps = e.main.some((x) => request.more?.includes(x as IScreenMuscle));
      const small = !e.leg && rules.muscles.filter((x) => e.muscles[x]).length <= 1; // a curl fits on every day
      if ((d.noLegs && e.leg) || (!isKnown(e) && !asked && !helps) || (!e.core && !small && !(e.leg ? hasLegs : hasUpper))) continue;
      if (!asked && rules.muscles.filter((x) => e.muscles[x]).length > rules.addedMuscles) continue;
      for (let k = min; k <= max; k++) {
        const s = { day: d.i, e, k, v: m.bool(), place: 50 };
        m.pay(asked ? few(e, k) : (helps ? c.moved : c.added) + strange(e) + few(e, k) + c.changedSet * Math.abs(k - 3), s.v);
        more.push(s);
      }
    }
    m.add(more.map((s) => [1, s.v]), "<=", rules.addedPerDay + (request.always?.length ?? 0) + (request.more?.length ? 1 : 0));
    slots.push(...more);
  }
  for (const d of open) {
    const today = slots.filter((s) => s.day === d.i);
    m.add(today.map((s) => [s.e.minutes[s.k]!, s.v]), "<=", d.minutes - rules.pace.fixedMinutes);
    m.add(today.map((s) => [1, s.v]), "<=", rules.exercisesPerDay);
    m.add(today.filter((s) => isHard(s.e.name, rules)).map((s) => [1, s.v]), "<=", rules.hardPerDay);
    for (const [a, b] of request.apart ?? []) m.add(today.filter((s) => matches(s.e.name, a) || matches(s.e.name, b)).map((s) => [1, s.v]), "<=", 1);
    for (const muscle of new Set(today.flatMap((s) => s.e.main))) m.add(today.filter((s) => s.e.main.includes(muscle)).map((s) => [1, s.v]), "<=", muscle === "abs" ? 1 : rules.sameMusclePerDay);
  }

  const done = request.days.flatMap((d, i) => (d.done ?? []).map((x) => ({ ...x, day: i, e: all.find((e) => e.name === x.name) ?? measure({ name: x.name, sets: x.sets, reps: 10, rest: 90 }, rules) })));
  for (const e of all) {
    // Once a week, or on two days when it trains a muscle that the user wants to train more.
    const mine = slots.filter((s) => s.e.name === e.name);
    const twice = e.main.some((x) => request.more?.includes(x as IScreenMuscle));
    m.add(mine.map((s) => [1, s.v]), "<=", twice ? 2 : 1);
    if (twice) { const again = m.amount(); m.add([...mine.map((s): Term => [1, s.v]), [-1, again]], "<=", 1); m.pay(c.repeated, again); }
    if (twice) for (const d of open) m.add(mine.filter((s) => s.day === d.i).map((s) => [1, s.v]), "<=", 1);
  }
  for (const n of request.always ?? []) if (!done.some((x) => matches(x.name, n))) m.add(slots.filter((s) => matches(s.e.name, n)).map((s) => [1, s.v]), ">=", 1);

  const goal = (muscle: IScreenMuscle) => request.goals?.[muscle] ?? (request.less?.includes(muscle) ? rules.lessTarget : rules.target + (request.more?.includes(muscle) ? rules.moreSets : 0));
  for (const muscle of rules.muscles) {
    const share = (e: Exercise) => e.muscles[muscle] ?? 0;
    const base = done.reduce((a, x) => a + share(x.e) * x.sets, 0);
    const sum: Term[] = slots.map((s) => [share(s.e) * s.k, s.v]);
    const wanted = goal(muscle);
    const floor = m.amount(), below = m.amount(), above = m.amount();
    m.add([...sum, [1, floor]], ">=", Math.min(rules.floor, wanted) - base);
    m.add([...sum, [1, below]], ">=", wanted - base);
    m.add([...sum, [-1, above]], "<=", rules.max + (request.more?.includes(muscle) ? 2 : 0) - base);
    m.pay(rules.cost.belowFloor, floor); m.pay(request.more?.includes(muscle) ? rules.cost.belowMore : rules.cost.belowTarget, below); m.pay(rules.cost.aboveMax, above);
    const direct = (e: Exercise) => share(e) === 1;
    if (start.some((d) => d.lines.some((l) => direct(measureCached(l, rules)))) && !done.some((x) => direct(x.e))) {
      const none = m.bool();
      m.add([...slots.filter((s) => direct(s.e)).map((s): Term => [1, s.v]), [1, none]], ">=", 1);
      m.pay(rules.cost.noDirect, none);
    }
    const hit: Term[] = [];
    for (const d of open) {
      const today: Term[] = slots.filter((s) => s.day === d.i).map((s) => [share(s.e) * s.k, s.v]);
      m.add(today, "<=", rules.maxPerDay);
      const b = m.bool(); m.add([...today, [-1, b]], ">=", 0); hit.push([1, b]);
    }
    const missing = m.amount(), before = new Set(done.filter((x) => share(x.e) > 0).map((x) => x.day)).size;
    m.add([...hit, [1, missing]], ">=", rules.frequency - before);
    m.pay(rules.cost.missingDay, missing);
  }

  const answer = await solve(m, rules.solverSeconds, request.solver);
  if (!answer) return null;
  const days: PlannedDay[] = start.map((d, i) => {
    const kept = request.days[i]!.done;
    if (kept) return { name: d.name, exercises: done.filter((x) => x.day === i).map((x) => ({ ...line(x.e), sets: x.sets })) };
    const place = (x: Slot) => (x.e.core ? 200 : x.place) - (x.place === 50 ? Object.keys(x.e.muscles).length / 10 : 0);
    return { name: d.name, exercises: slots.filter((s) => s.day === i && answer.value(s.v) > 0.5).sort((a, b) => place(a) - place(b)).map((s) => ({ ...line(s.e), sets: s.k })) };
  });
  const out = render(days);
  const check = checkWeek(out, rules);
  const short = rules.muscles.map((muscle) => ({ muscle, sets: check.muscles[muscle]?.sets ?? 0, wanted: goal(muscle) })).filter((x) => x.sets < x.wanted);
  const before = new Set(start.flatMap((d) => d.lines.map((l) => l.name))), after = new Set(days.flatMap((d) => d.exercises.map((l) => l.name)));
  return { text: out, days, check, short, added: [...after].filter((n) => !before.has(n)), dropped: [...before].filter((n) => !after.has(n)), proven: answer.proven, cost: answer.cost };
}

const line = ({ name, sets, reps, rest, progress, warmup }: Line): Line => ({ name, sets, reps, rest, progress, ...(warmup?.length ? { warmup } : {}) });
