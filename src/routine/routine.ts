import type { ISettings } from "../liftosaur/types";
import { fixedMinutes, nextWeight, readLog, warmupSets, type HevyWorkout, type LoggedExercise, type NextWeight } from "../hevy/log";
import { inHevy, plannerName } from "../hevy/names";
import type { SwapReason } from "../hevy/swaps";
import { checkWeek, settingsFor } from "../planner/check";
import { libraryExercises, type Line } from "../planner/library";
import { likeness, render, type PlannedDay } from "../planner/plan";
import { rulesWith, type RuleChanges, type Rules } from "../planner/rules";
import { isHard, kindOf, styleFor } from "../planner/sets";
import { lighterAt, lighterWeeks, type LighterWeek } from "./lighter";

/** One exercise of a saved routine. It has no weight, because the weight comes from the log on the day. */
export interface Lift { name: string; /** The title in Hevy. */ title: string; sets: number; reps: [number, number]; rest: number; warmup: [number, number][] }
export interface RoutineWorkout { name: string; /** Workouts with the same group can take the place of each other, for example "Legs". */ group?: string; lifts: Lift[] }
export interface Change { at: string; workout: number; from: string; to: string; reason: SwapReason }

/** Workouts in a row. The user does the next one whenever they go, so there are no weekdays. Plain data, ready to save as JSON. */
export interface Routine {
  /** Workouts that started before this moment do not count. */
  made: string;
  workouts: RoutineWorkout[];
  /** Exercises that the user never wants again. */
  never: string[];
  /** Replacements for one time. Each ends when its workout is in the log. */
  once: { at: string; workout: number; from: string; to: Lift }[];
  changes: Change[];
  /** The lighter weeks that the user does not take, by their `from`. */
  skipped?: string[];
  rules?: RuleChanges;
  /** Weight steps in kilograms that are sure for this gym. */
  steps?: { barbell?: number; dumbbell?: number };
}

export interface TodayLift extends Lift, Partial<NextWeight> { warmupSets: { kg: number; reps: number }[]; last?: { date: string; sets: { kg: number; reps: number }[] } }
export interface Today { workout: number; name: string; minutes: number; /** The minutes of the whole workout as planned. */ planned: number; lifts: TodayLift[]; /** What the day is too short for. */ leftOut: string[]; /** Set in a lighter week, also when the user skips it. */ lighter?: LighterWeek }

const range = (l: Line): [number, number] => { const m = l.progress?.match(/, (\d+), (\d+)\)/); return m ? [+m[1]!, +m[2]!] : [l.reps, l.reps + 4]; };

/** Turns the days of a plan into a routine. */
export function toRoutine(days: PlannedDay[], made: string, titles: (name: string) => string | undefined, more: Pick<Routine, "rules" | "steps"> & { never?: string[] } = {}): Routine {
  return { made, never: [], once: [], changes: [], ...more, workouts: days.map((d) => ({ name: d.name, lifts: d.exercises.map((l) => ({ name: l.name, title: titles(l.name) ?? l.name, sets: l.sets, reps: range(l), rest: l.rest, warmup: l.warmup ?? [] })) })) };
}

const asLine = (l: Lift, sets = l.sets): Line => ({ name: l.name, sets, reps: l.reps[0], rest: l.rest, ...(l.warmup.length ? { warmup: l.warmup } : {}) });
const measure = (l: Lift, sets: number, rules: Rules, settings: ISettings) => checkWeek(render([{ name: "Day", exercises: [asLine(l, sets)] }]), rules, settings);
const minutesFor = (l: Lift, sets: number, rules: Rules, settings: ISettings) => (sets ? measure(l, sets, rules, settings).days[0]!.minutes - rules.pace.fixedMinutes : 0);

/**
 * The minutes of the person's workouts that no set explains, with the rest that each exercise has in a routine. At most
 * `fixedAtMost`, because somebody who logs few sets in a long workout would get no time for the exercises.
 */
export function ownMinutes(log: HevyWorkout[], rules: Rules, settings: ISettings, logged: Map<string, LoggedExercise>): number {
  const rest = (title: string) => { const n = plannerName(title, settings); return n ? styleFor(n, rules, logged.get(n)?.usual).rest : 90; };
  return Math.min(rules.pace.fixedAtMost, fixedMinutes(log, rules, rest).minutes);
}

function context(routine: Routine, log: HevyWorkout[]) {
  let rules = rulesWith(routine.rules);
  const settings = settingsFor(rules), weeks = lighterWeeks(log.map((w) => w.start_time), routine.made, rules.lighter, routine.skipped);
  const logged = readLog(withoutLighter(routine, log, weeks, settings), settings).exercises;
  if (routine.rules?.pace?.fixedMinutes === undefined) rules = rulesWith({ ...routine.rules, pace: { ...routine.rules?.pace, fixedMinutes: ownMinutes(log, rules, settings, logged) } });
  return { rules, settings, logged, weeks };
}

/** The log without the easy sets of the lighter weeks, so that they never change a weight. An exercise with all its usual sets stays. */
function withoutLighter(routine: Routine, log: HevyWorkout[], weeks: LighterWeek[], settings: ISettings): HevyWorkout[] {
  if (!weeks.some((w) => !w.skipped)) return log;
  const usual = new Map<string, number>();
  for (const l of [...routine.workouts.flatMap((w) => w.lifts), ...routine.once.map((o) => o.to)]) usual.set(l.name, Math.max(l.sets, usual.get(l.name) ?? 0));
  const easy = (e: HevyWorkout["exercises"][number]) => e.sets.filter((s) => s.type !== "warmup" && s.reps).length < (usual.get(plannerName(e.title, settings) ?? "") ?? 0);
  return log.map((w) => { const week = lighterAt(weeks, w.start_time); return week && !week.skipped ? { ...w, exercises: w.exercises.filter((e) => !easy(e)) } : w; });
}

/** Takes a lighter week, or trains as usual in it. `from` is the one of `today().lighter`. */
export function takeLighter(routine: Routine, from: string, take: boolean): Routine {
  const others = (routine.skipped ?? []).filter((x) => x !== from);
  return { ...routine, skipped: take ? others : [...others, from] };
}

/** When each workout of the routine was done last, and which one is next. `done` holds the workouts in the order they were done. A workout counts when at least half of its exercises are in the log. */
export function progress(routine: Routine, log: HevyWorkout[], settings = settingsFor(rulesWith(routine.rules))): { next: number; last: (string | null)[]; times: number; done: number[] } {
  const last: (string | null)[] = routine.workouts.map(() => null), done: number[] = [];
  const next = () => last.reduce((best, d, i) => ((d ?? "") < (last[best] ?? "") ? i : best), 0);
  for (const w of log.filter((x) => Date.parse(x.start_time) >= Date.parse(routine.made)).sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time))) {
    const did = new Set(w.exercises.filter((e) => e.sets.some((s) => s.type !== "warmup" && s.reps)).map((e) => plannerName(e.title, settings) ?? e.title));
    const share = routine.workouts.map((x) => x.lifts.filter((l) => did.has(l.name)).length / Math.max(1, x.lifts.length));
    const most = Math.max(...share), expected = next();
    if (most < 0.5) continue;
    const which = share[expected] === most ? expected : share.indexOf(most);
    last[which] = new Date(w.start_time).toISOString();
    done.push(which);
  }
  return { next: next(), last, times: done.length, done };
}

/** A run or another sport that tires the legs. */
export interface SportSession { sport: string; start: string; end: string }

/**
 * The workout that takes the place of heavy leg work shortly after a run, the session that is the reason, and until when.
 * It moves the legs only once in a row, so somebody who runs every day still trains them.
 */
export function legsLater(routine: Routine, log: HevyWorkout[], sessions: SportSession[], now: string): { workout: number; after: SportSession; until: string } | null {
  const rules = rulesWith(routine.rules), { hours, minutes } = rules.legsAfterSport, { next, last, done } = progress(routine, log), at = Date.parse(now);
  const heavy = routine.workouts.map((w) => w.lifts.some((l) => isHard(l.name, rules)));
  const others = routine.workouts.map((_, i) => i).filter((i) => !heavy[i]).sort((a, b) => (last[a] ?? "").localeCompare(last[b] ?? ""));
  if (!heavy[next] || !others.length || (done.length > 1 && done.slice(-2).every((i) => !heavy[i]))) return null;
  const ends = (s: SportSession) => Date.parse(s.end), counts = (s: SportSession) => ends(s) <= at && at < ends(s) + hours * 3_600_000 && ends(s) - Date.parse(s.start) >= minutes * 60_000;
  const after = sessions.filter(counts).sort((a, b) => ends(b) - ends(a))[0];
  return after ? { workout: others[0]!, after, until: new Date(ends(after) + hours * 3_600_000).toISOString() } : null;
}

const step = (title: string, steps: Routine["steps"]) => (/Dumbbell/.test(title) ? steps?.dumbbell ?? 2 : /Barbell/.test(title) ? steps?.barbell ?? 2.5 : undefined);

/** The lifts of one workout, with the replacements that are still valid. */
export function liftsOf(routine: Routine, workout: number, last: string | null): Lift[] {
  const once = routine.once.filter((o) => o.workout === workout && (!last || Date.parse(o.at) > Date.parse(last)));
  return routine.workouts[workout]!.lifts.map((l) => once.reduce((x, o) => (x.name === o.from ? o.to : x), l));
}

/** How much a short day wants to keep each kind. The day is built around its hard or heavy exercise, so that one goes last. */
const worth = { hard: 40, heavy: 20, compound: 4, small: 2.5 };

/** Fewer sets on a short day and more on a long one, unless `most` is lower. The main exercise stays on every day, even when it takes longer. The routine itself stays as it is. */
function fit(lifts: Lift[], minutes: number, rules: Rules, settings: ISettings, most = 4): { sets: number[]; minutes: number } {
  const cost = lifts.map((l) => Array.from({ length: Math.max(l.sets, most) + 1 }, (_, k) => minutesFor(l, k, rules, settings)));
  const total = (sets: number[]) => rules.pace.fixedMinutes + sets.reduce((a, k, i) => a + cost[i]![k]!, 0);
  const planned = lifts.map((l) => l.sets);
  if (total(planned) <= minutes + 0.5) {
    const sets = [...planned]; // one more set for each exercise in turn, while there is time
    for (const i of lifts.keys()) if (sets[i]! < most) { sets[i]!++; if (total(sets) > minutes) sets[i]!--; }
    return { sets, minutes: total(sets) };
  }
  let best = { sets: [0, ...planned.slice(1).map(() => 0)], value: -1 };
  const go = (i: number, sets: number[], value: number) => {
    if (total([...sets, ...planned.slice(i).map(() => 0)]) > minutes) return;
    if (i === lifts.length) { if (value > best.value) best = { sets, value }; return; }
    const w = worth[kindOf(lifts[i]!.name, rules)] - i * 0.1;
    for (let k = planned[i]!; k >= 0; k--) if (k !== 1 || planned[i] === 1) go(i + 1, [...sets, k], value + (k ? w + k : 0));
  };
  go(0, [], 0);
  if (lifts.length && best.sets.every((k) => !k)) { // too short for any exercise, and a workout is never empty
    const value = (i: number) => worth[kindOf(lifts[i]!.name, rules)] - i * 0.1, main = lifts.reduce((b, _, i) => (value(i) > value(b) ? i : b), 0);
    best.sets = lifts.map((_, i) => (i === main ? Math.min(2, planned[i]!) : 0));
  }
  return { sets: best.sets, minutes: total(best.sets) };
}

export interface TodayOptions { now: string; /** Minutes for the whole workout. Leave it out to train as planned. */ minutes?: number; /** Another workout in the place of the next one. */ workout?: number }

/** The next workout with today's weights and warm-up sets. */
export function today(routine: Routine, log: HevyWorkout[], options: TodayOptions): Today {
  const { rules, settings, logged, weeks } = context(routine, log), p = progress(routine, log, settings), lighter = lighterAt(weeks, options.now), easy = !!lighter && !lighter.skipped;
  const workout = options.workout ?? p.next, usual = liftsOf(routine, workout, p.last[workout]!);
  const lifts = easy ? usual.map((l): Lift => ({ ...l, sets: Math.ceil(l.sets * rules.lighter.share), reps: [l.reps[0], l.reps[0]] })) : usual;
  const planned = rules.pace.fixedMinutes + lifts.reduce((a, l) => a + minutesFor(l, l.sets, rules, settings), 0);
  const { sets, minutes } = options.minutes === undefined ? { sets: lifts.map((l) => l.sets), minutes: planned } : fit(lifts, options.minutes, rules, settings, easy ? 0 : undefined);
  return {
    workout, name: routine.workouts[workout]!.name, minutes: Math.round(minutes), planned: Math.round(planned), leftOut: lifts.filter((_, i) => !sets[i]).map((l) => l.title), ...(lighter ? { lighter } : {}),
    lifts: lifts.flatMap((l, i) => (sets[i] ? [withWeight({ ...l, sets: sets[i]! }, usual[i]!.reps, logged.get(l.name), step(l.title, routine.steps), options.now, easy)] : [])),
  };
}

/** `reps` are the usual ones, because the last workout was done with them. */
function withWeight(l: Lift, reps: [number, number], logged: LoggedExercise | undefined, sure: number | undefined, now: string, hold: boolean): TodayLift {
  const w = nextWeight(reps, logged, { step: sure, today: now.slice(0, 10), hold });
  return { ...l, ...w, warmupSets: w ? warmupSets(l.warmup, w.kg, logged, sure) : [], ...(logged ? { last: { date: logged.last, sets: logged.sets } } : {}) };
}

/** The exercises of the library that Hevy has too, with the names that a log gives them. */
export const offered = (settings: ISettings) => [...new Map(libraryExercises([]).flatMap((l) => { const h = inHevy(l.name, settings); return h ? [[h.name, h] as const] : []; })).values()];

/** Other exercises for the same muscles, the most alike first. The ones from the user's own log come before all others. */
export function replacements(routine: Routine, log: HevyWorkout[], workout: number, from: string, count = 5): Lift[] {
  const { rules, settings, logged } = context(routine, log), lifts = liftsOf(routine, workout, progress(routine, log, settings).last[workout]!);
  const old = lifts.find((l) => l.name === from);
  if (!old) return [];
  const muscles = (l: Lift) => ({ muscles: Object.fromEntries(Object.entries(measure(l, 2, rules, settings).muscles).map(([n, m]) => [n, m.sets / 2])) });
  const rest = lifts.filter((l) => l !== old), planned = new Set(routine.workouts.flatMap((w) => w.lifts.map((l) => l.name))), target = muscles(old);
  const allowed = (n: string) => {
    if (n === from || routine.never.includes(n) || lifts.some((l) => l.name === n)) return false;
    // A second very hard exercise never joins a workout, and one of another workout keeps its place there.
    return !isHard(n, rules) || (!planned.has(n) && !rest.some((l) => isHard(l.name, rules)));
  };
  const lift = (name: string, title: string): Lift => { const s = styleFor(name, rules, logged.get(name)?.usual); return { name, title, sets: old.sets, reps: s.reps, rest: s.rest, warmup: s.warmup }; };
  const rank = (all: Lift[]) => all.map((l) => ({ l, alike: likeness(muscles(l), target) })).filter((x) => x.alike >= 0.6).sort((a, b) => b.alike - a.alike).map((x) => x.l);
  const own = rank([...logged.values()].filter((e) => allowed(e.name)).map((e) => lift(e.name, e.hevyTitle)));
  if (own.length >= count) return own.slice(0, count);
  return [...own, ...rank(offered(settings).filter((l) => allowed(l.name) && !logged.has(l.name)).map((l) => lift(l.name, l.title)))].slice(0, count);
}

/** Replaces an exercise. Only the user knows why, so the reason comes from them. `busy` counts for one time, and the others for the whole routine. */
export function replaceLift(routine: Routine, workout: number, from: string, to: Lift, reason: SwapReason, at: string): Routine {
  const changes = [...routine.changes, { at, workout, from, to: to.name, reason }];
  if (reason === "busy") return { ...routine, changes, once: [...routine.once, { at, workout, from, to }] };
  const has = (w: RoutineWorkout) => w.lifts.some((l) => l.name === to.name);
  // A workout that already has the new exercise only loses the old one.
  const workouts = routine.workouts.map((w) => ({ ...w, lifts: has(w) ? w.lifts.filter((l) => l.name !== from) : w.lifts.map((l) => (l.name === from ? { ...to, sets: l.sets } : l)) }));
  return { ...routine, changes, workouts, never: [...new Set([...routine.never, from])], once: routine.once.filter((o) => o.from !== from && o.to.name !== from) };
}
