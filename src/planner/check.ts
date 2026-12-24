import type { ISettings } from "../liftosaur/types";
import { PlannerProgram_evaluateFull, PlannerProgram_fullToWeekEvalResult } from "../liftosaur/pages/planner/models/plannerProgram";
import { PlannerProgramExercise_sets, PlannerProgramExercise_warmups } from "../liftosaur/pages/planner/models/plannerProgramExercise";
import { PlannerStatsUtils_calculateSetResults, PlannerStatsUtils_dayApproxTimeMs } from "../liftosaur/pages/planner/models/plannerStatsUtils";
import { Settings_build } from "../liftosaur/models/settings";
import type { Rules } from "./rules";

export interface CheckedExercise { name: string; sets: number; reps: number; rest: number }
export interface CheckedDay { name: string; minutes: number; exercises: CheckedExercise[] }
export interface CheckedWeek { days: CheckedDay[]; muscles: Record<string, { sets: number; days: number[] }> }

export function settingsFor(rules: Rules): ISettings {
  const s = Settings_build("kg");
  return { ...s, planner: { ...s.planner, synergistMultiplier: rules.helperShare } };
}

/** Counts the sets and the minutes of the first week of a program with Liftosaur's own code. */
export function checkWeek(text: string, rules: Rules, settings = settingsFor(rules)): CheckedWeek {
  const { evaluatedWeeks: weeks } = PlannerProgram_evaluateFull(text, settings);
  if (!weeks.success) throw new Error(`The program text is not valid. ${weeks.error.message}`);
  const pace = { ...rules.pace, prepareSeconds: rules.pace.prepareSeconds + rules.pace.repsAbove * rules.pace.secondsPerRep };
  const days = weeks.data[0]!.days.map((day) => {
    const list = day.exercises.filter((e) => !e.notused);
    const warmup = list.flatMap((e) => PlannerProgramExercise_warmups(e) ?? []).reduce((a, s) => a + s.numberOfSets * (rules.pace.prepareSeconds + s.reps * rules.pace.secondsPerRep + rules.pace.warmupRest), 0) / 60;
    const minutes = warmup + PlannerStatsUtils_dayApproxTimeMs(list, settings.timers.workout ?? 180, settings, pace) / 60000;
    return {
      name: day.name,
      minutes: list.length ? rules.pace.fixedMinutes + rules.pace.scale * minutes : 0,
      exercises: list.map((e) => {
        const sets = PlannerProgramExercise_sets(e);
        const first = sets.find((x) => x.repRange);
        return { name: e.fullName, sets: sets.reduce((a, x) => a + (x.repRange?.numberOfSets ?? 0), 0), reps: first?.repRange?.minrep ?? first?.repRange?.maxrep ?? 0, rest: first?.timer ?? settings.timers.workout ?? 180 };
      }),
    };
  });
  const counted = PlannerStatsUtils_calculateSetResults(PlannerProgram_fullToWeekEvalResult(weeks)[0]!, settings);
  const muscles: CheckedWeek["muscles"] = {};
  for (const [name, m] of Object.entries(counted.muscleGroup)) {
    muscles[name] = { sets: m.strength + m.hypertrophy, days: Object.keys(m.frequency).map(Number) };
  }
  return { days, muscles };
}
