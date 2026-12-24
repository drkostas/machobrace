import { parser as plannerExerciseParser } from "../plannerExerciseParser";
import { IPlannerEvalFullResult, IPlannerEvalResult, PlannerExerciseEvaluator } from "../plannerExerciseEvaluator";
import { IDayData, IPlannerProgram, IPlannerProgramWeek, ISettings } from "../../../types";
import { ObjectUtils_isEqual, ObjectUtils_clone, ObjectUtils_findKeyByExpression } from "../../../utils/object";
import { IPlannerExerciseEvaluatorTextWeek, PlannerExerciseEvaluatorText } from "../plannerExerciseEvaluatorText";
import { IPlannerTopLineItem } from "../plannerExerciseEvaluator";
import { PlannerEvaluator_compareExerciseOrder, PlannerEvaluator_evaluate, PlannerEvaluator_evaluateFull } from "../plannerEvaluator";
import { PP_iterate } from "../../../models/pp";


export function PlannerProgram_compact(
  oldPlannerProgram: IPlannerProgram,
  plannerProgram: IPlannerProgram,
  settings: ISettings,
  additionalRepeatingExercises?: Set<string>,
  renameMapping?: Record<string, { to: string; dayData?: Required<IDayData> }>
): IPlannerProgram {
  let dayIndex = 0;
  const repeatingExercises = new Set<string>();
  const { evaluatedWeeks } = PlannerProgram_evaluate(ObjectUtils_clone(oldPlannerProgram), settings);
  const { evaluatedWeeks: newEvaluatedWeeks } = PlannerProgram_evaluate(ObjectUtils_clone(plannerProgram), settings);
  for (const ev of [evaluatedWeeks, newEvaluatedWeeks]) {
    PP_iterate(ev, (exercise) => {
      if (exercise.repeat != null && exercise.repeat.length > 0) {
        repeatingExercises.add(exercise.key);
      }
    });
  }
  for (const ex of additionalRepeatingExercises || []) {
    repeatingExercises.add(ex);
  }

  // The weeks that actually spell a repeating exercise out. A range may reach backwards
  // (`tmpl[1-3]` written in week 3), so it can't just be scanned forward from the first week the
  // exercise shows up in - that week may be a materialized copy with nothing to declare. There can
  // be more than one declaration per key/day (`tmp[1-3]` in week 3 and `tmp[4-5]` in week 4), and
  // each one owns its own range, so this is a set rather than a single week.
  const declaringWeekIndexes: Record<string, Set<number>> = {};
  PP_iterate(evaluatedWeeks, (exercise, weekIndex, dayInWeekIndex) => {
    if (!exercise.isRepeat && exercise.repeat != null && exercise.repeat.length > 0) {
      const declaringKey = `${exercise.key}_${dayInWeekIndex}`;
      declaringWeekIndexes[declaringKey] = declaringWeekIndexes[declaringKey] || new Set();
      declaringWeekIndexes[declaringKey].add(weekIndex);
    }
  });

  // declaringWeekIndexes is keyed by the old program's exercise keys, while the lines being
  // compacted come from the newly printed text - PlannerProgram_replaceExercise renames keys in
  // between. Both the declaring lookup and claimWeek's `repeating` check have to go back through
  // the rename to find the exercise they're talking about.
  function oldKeyFor(value: string, weekIndex: number, dayInWeekIndex: number): string {
    if (!renameMapping) {
      return value;
    }
    const beforeRenaming = ObjectUtils_findKeyByExpression(
      renameMapping,
      (_, v) =>
        v.to === value &&
        (v.dayData == null || (v.dayData.week === weekIndex + 1 && v.dayData.dayInWeek === dayInWeekIndex + 1))
    );
    return beforeRenaming ?? value;
  }

  const lastDescriptions: Partial<Record<number, string | undefined>> = {};
  plannerProgram.weeks.forEach((week) => {
    week.days.forEach((day, dayInWeekIndex) => {
      if (lastDescriptions[dayInWeekIndex] == null) {
        lastDescriptions[dayInWeekIndex] = day.description;
      } else if (lastDescriptions[dayInWeekIndex] === day.description) {
        day.description = undefined;
      } else {
        lastDescriptions[dayInWeekIndex] = day.description;
      }
    });
  });

  const mapping = plannerProgram.weeks.map((week, weekIndex) => {
    return week.days.map((day, dayInWeekIndex) => {
      const tree = plannerExerciseParser.parse(day.exerciseText);
      const evaluator = new PlannerExerciseEvaluator(day.exerciseText, settings, "perday", {
        day: dayIndex + 1,
        dayInWeek: dayInWeekIndex + 1,
        week: weekIndex + 1,
      });
      dayIndex += 1;
      const map = evaluator.topLineMap(tree.topNode);
      return map;
    });
  });

  // Declaring weeks go first, so a range written backwards (`tmpl[1-3]` in week 3) keeps the
  // spelled-out line in the week that spells it out. Everything left over then compacts forward,
  // which is what a repeat broken up by a mid-program change (`Squat[1-5]` splitting into `[1-2]`,
  // week 3, `[4-5]`) needs.
  for (const declaringPass of [true, false]) {
    for (let weekIndex = 0; weekIndex < mapping.length; weekIndex += 1) {
      const week = mapping[weekIndex];
      for (dayIndex = 0; dayIndex < week.length; dayIndex += 1) {
        const day = week[dayIndex];
        for (const line of day) {
          if (line.type !== "exercise" || line.used || !repeatingExercises.has(line.value)) {
            continue;
          }
          const declaringWeeks = declaringWeekIndexes[`${oldKeyFor(line.value, weekIndex, dayIndex)}_${dayIndex}`];
          if (!!declaringWeeks?.has(weekIndex) !== declaringPass) {
            continue;
          }
          const claimWeek = (repeatWeekIndex: number): boolean => {
            const repeatDay = mapping[repeatWeekIndex]?.[dayIndex];
            const repeatedExercises = (repeatDay || []).filter((e) => {
              if (
                e.type !== "exercise" ||
                e.used ||
                e.value !== line.value ||
                e.sectionsToReuse !== line.sectionsToReuse ||
                e.exerciseIndex !== line.exerciseIndex ||
                !ObjectUtils_isEqual(e.descriptions || [], line.descriptions || [])
              ) {
                return false;
              }
              const oldKey = oldKeyFor(line.value, repeatWeekIndex, dayIndex);
              // A week that spells the exercise out owns its own range - only materialized copies
              // are collapsible. Without this, `tmp[1-3]` in week 3 and `tmp[4-5]` in week 4 let
              // week 1's copy swallow week 3's line, taking the progress block written on it.
              if (declaringWeekIndexes[`${oldKey}_${dayIndex}`]?.has(repeatWeekIndex)) {
                return false;
              }
              const oldDay = evaluatedWeeks[repeatWeekIndex][dayIndex];
              const oldExercise = oldDay.success ? oldDay.data.find((ex) => ex.key === oldKey) : undefined;
              return oldExercise?.repeating?.includes(weekIndex + 1);
            });
            for (const e of repeatedExercises) {
              e.used = true;
            }
            return repeatedExercises.length > 0;
          };
          let firstWeek = weekIndex + 1;
          let lastWeek = weekIndex + 1;
          for (let repeatWeekIndex = weekIndex + 1; repeatWeekIndex < mapping.length; repeatWeekIndex += 1) {
            if (!claimWeek(repeatWeekIndex)) {
              break;
            }
            lastWeek = repeatWeekIndex + 1;
          }
          if (declaringPass) {
            for (let repeatWeekIndex = weekIndex - 1; repeatWeekIndex >= 0; repeatWeekIndex -= 1) {
              if (!claimWeek(repeatWeekIndex)) {
                break;
              }
              firstWeek = repeatWeekIndex + 1;
            }
          }
          line.repeatRanges = firstWeek === lastWeek ? [] : [`${firstWeek}-${lastWeek}`];
        }
      }
    }
  }

  for (let weekIndex = 0; weekIndex < mapping.length; weekIndex += 1) {
    const programWeek = plannerProgram.weeks[weekIndex];
    const week = mapping[weekIndex];
    for (dayIndex = 0; dayIndex < week.length; dayIndex += 1) {
      const day = week[dayIndex];
      const programDay = programWeek.days[dayIndex];
      let str = "";
      let ongoingDescriptions = false;
      for (const line of day) {
        if (line.type === "description") {
          ongoingDescriptions = true;
          //
        } else if (line.type === "exercise") {
          ongoingDescriptions = false;
          if (!line.used) {
            if (line.descriptions && line.descriptions.length > 0) {
              str += `${line.descriptions.filter((d) => d.trim()).join("\n\n")}\n`;
            }
            let repeatStr = "";
            if ((line.order != null && line.order !== 0) || (line.repeatRanges && line.repeatRanges.length > 0)) {
              const repeatParts = [];
              if (line.order != null && line.order !== 0) {
                repeatParts.push(line.order);
              }
              if (line.repeatRanges && line.repeatRanges.length > 0) {
                repeatParts.push(line.repeatRanges.join(","));
              }
              repeatStr = `[${repeatParts.join(",")}]`;
            }
            str += [`${line.fullName}${repeatStr}`, line.sections].filter((r) => r).join(" / ") + `\n`;
          }
        } else if (line.type === "empty") {
          if (!ongoingDescriptions) {
            str += line.value + "\n";
          }
        } else {
          str += line.value + "\n";
        }
      }
      programDay.exerciseText = str.trim();
    }
  }

  return plannerProgram;
}


export function PlannerProgram_groupedTopLines(topLine: IPlannerTopLineItem[][][]): IPlannerTopLineItem[][][][] {
  const groupedTopLine: IPlannerTopLineItem[][][][] = [];
  for (let weekIndex = 0; weekIndex < topLine.length; weekIndex += 1) {
    const topLineWeek = topLine[weekIndex];
    groupedTopLine.push([]);
    for (let dayInWeekIndex = 0; dayInWeekIndex < topLineWeek.length; dayInWeekIndex += 1) {
      const topLineDay = topLineWeek[dayInWeekIndex];
      const group: IPlannerTopLineItem[][] = [];
      groupedTopLine[weekIndex].push(group);
      let reset = true;
      for (let lineIndex = 0; lineIndex < topLineDay.length; lineIndex += 1) {
        if (reset) {
          group.push([]);
          reset = false;
        }
        const line = topLineDay[lineIndex];
        group[group.length - 1] = group[group.length - 1] || [];
        group[group.length - 1].push(line);
        if (line.type === "exercise") {
          reset = true;
        }
      }
    }
  }
  for (const week of groupedTopLine) {
    for (const day of week) {
      day.sort((group1, group2) => {
        const ex1 = group1.find((l) => l.type === "exercise");
        const ex2 = group2.find((l) => l.type === "exercise");
        if (ex1 == null || ex2 == null) {
          return 0;
        }
        return PlannerEvaluator_compareExerciseOrder(ex1, ex2);
      });
    }
  }
  return groupedTopLine;
}


export function PlannerProgram_topLineItems(
  plannerProgram: IPlannerProgram,
  settings: ISettings
): IPlannerTopLineItem[][][] {
  let dayIndex = 0;

  const mapping = plannerProgram.weeks.map((week, weekIndex) => {
    return week.days.map((day, dayInWeekIndex) => {
      const tree = plannerExerciseParser.parse(day.exerciseText);
      const evaluator = new PlannerExerciseEvaluator(day.exerciseText, settings, "perday", {
        day: dayIndex + 1,
        dayInWeek: dayInWeekIndex + 1,
        week: weekIndex + 1,
      });
      dayIndex += 1;
      const map = evaluator.topLineMap(tree.topNode);
      return map;
    });
  });
  for (let weekIndex = 0; weekIndex < mapping.length; weekIndex += 1) {
    const week = mapping[weekIndex];
    for (dayIndex = 0; dayIndex < week.length; dayIndex += 1) {
      const day = week[dayIndex];
      for (const exercise of day) {
        for (const r of exercise.repeat || []) {
          const reuseDay = mapping[r - 1]?.[dayIndex];
          if (reuseDay && !reuseDay.some((e) => e.type === "exercise" && e.value === exercise.value)) {
            if (exercise.descriptions) {
              for (let di = 0; di < exercise.descriptions.length; di += 1) {
                if (di !== 0) {
                  reuseDay.push({ type: "empty", value: "" });
                }
                reuseDay.push({ type: "description", value: exercise.descriptions[di] });
              }
            }
            reuseDay.push({ ...exercise, repeat: undefined, isRepeat: true });
          }
        }
      }
    }
  }
  return mapping;
}


export function PlannerProgram_evaluate(
  plannerProgram: IPlannerProgram,
  settings: ISettings
): { evaluatedWeeks: IPlannerEvalResult[][]; exerciseFullNames: string[] } {
  return PlannerEvaluator_evaluate(plannerProgram, settings);
}


export function PlannerProgram_evaluateFull(
  fullProgramText: string,
  settings: ISettings
): { evaluatedWeeks: IPlannerEvalFullResult; exerciseFullNames: string[] } {
  return PlannerEvaluator_evaluateFull(fullProgramText, settings);
}


export function PlannerProgram_evaluateText(fullProgramText: string): IPlannerProgramWeek[] {
  const tree = plannerExerciseParser.parse(fullProgramText);
  return textWeeksToPlanner(new PlannerExerciseEvaluatorText(fullProgramText).evaluate(tree.topNode));
}


function textWeeksToPlanner(data: IPlannerExerciseEvaluatorTextWeek[]): IPlannerProgramWeek[] {
  const weeks: IPlannerProgramWeek[] = data.map((week) => {
    return {
      name: week.name,
      description: week.description,
      days: week.days.map((day) => {
        return {
          name: day.name,
          description: day.description,
          exerciseText: day.exercises.join("").trim(),
        };
      }),
    };
  });
  if (weeks.length === 0) {
    weeks.push({ name: "Week 1", days: [{ name: "Day 1", exerciseText: "" }] });
  }
  return weeks;
}


export function PlannerProgram_fullToWeekEvalResult(fullResult: IPlannerEvalFullResult): IPlannerEvalResult[][] {
  return fullResult.success
    ? fullResult.data.map((week) => week.days.map((d) => ({ success: true, data: d.exercises })))
    : [[fullResult]];
}


export function PlannerProgram_generateFullText(weeks: IPlannerProgramWeek[]): string {
  let fullText = "";
  for (const week of weeks) {
    if (week.description != null) {
      fullText +=
        week.description
          .split("\n")
          .map((l) => (l ? `// ${l}` : "//"))
          .join("\n") + "\n";
    }
    fullText += `# ${week.name}\n`;
    for (const day of week.days) {
      if (day.description != null) {
        fullText +=
          day.description
            .split("\n")
            .map((l) => `// ${l}`)
            .join("\n") + "\n";
      }
      fullText += `## ${day.name}\n`;
      fullText += `${day.exerciseText}\n\n`;
    }
    fullText += "\n";
  }
  return fullText;
}
