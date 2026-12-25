import type { Rules } from "../planner/rules";

const DAY = 86_400_000;

/** A week with fewer sets. It starts after the workout at `from`, and `last` is a moment on its last day. */
export interface LighterWeek { from: string; last: string; until: string; /** The user chose to train as usual. */ skipped: boolean }

/**
 * The lighter weeks since the routine was made. One comes after some weeks of training without a break. A break of
 * `rest` days starts the count again, so a user who was ill or on holiday does not get another easy week after it.
 * Everything comes from the start times in the log, so nothing has to be saved.
 */
export function lighterWeeks(starts: string[], made: string, rule: Rules["lighter"], skipped: string[] = []): LighterWeek[] {
  const times = starts.map((s) => Date.parse(s)).sort((a, b) => a - b), window = rule.weeks * 7 * DAY, weeks: LighterWeek[] = [];
  let since = times[0]!, before = since;
  for (const t of times) {
    if (t >= since && t - before >= rule.rest * DAY) since = t;
    before = t;
    if (t < Date.parse(made) || t - since < window || times.filter((x) => x > t - window && x <= t).length < rule.workouts) continue;
    const from = new Date(t).toISOString(), week = { from, last: new Date(t + (rule.days - 1) * DAY).toISOString(), until: new Date(t + (rule.days - 0.5) * DAY).toISOString(), skipped: skipped.includes(from) };
    weeks.push(week);
    since = week.skipped ? t : Date.parse(week.until);
  }
  return weeks;
}

export const lighterAt = (weeks: LighterWeek[], at: string) => weeks.find((w) => Date.parse(w.from) < Date.parse(at) && Date.parse(at) < Date.parse(w.until));
