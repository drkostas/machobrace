# machobrace

machobrace plans a gym week. It starts from a known program and changes it until it fits your days, your minutes and your wishes.

You can ask for more work on some muscles, name exercises that must never share a day, exclude or require an exercise, and block leg work on a day with a hard run. When a day is lost, it plans the remaining days again around the sets that are already done.

```ts
import { planWeek } from "machobrace";

const result = await planWeek({
  program: "phul",
  days: [{ minutes: 60 }, { minutes: 60, noLegs: true }, { minutes: 45 }, { minutes: 60 }],
  more: ["sideDelts"],
  apart: [["Bench Press", "Overhead Press"]],
});
if (result.ok) console.log(result.plan.text, result.plan.short);
```

Install it from its release. It is not on npm.

```bash
npm install https://github.com/drkostas/machobrace/releases/download/v0.2.1/machobrace-0.2.1.tgz
```

`plan.short` lists every muscle that stays below its goal because the time is not enough. When two wishes cannot both be met, `result.conflicts` names them.

## How it works

1. Every exercise of the program has a place in the week. The place keeps its exercise, gets one that trains the same muscles, or stays empty when the time is short.
2. A solver compares the possible weeks and returns the one with the lowest cost. The numbers behind the cost are in `src/planner/rules.ts`, and each of them can be changed for one call.
3. The finished week is counted again by the code of Liftosaur, which is separate from the solver.

`src/hevy` reads workouts from Hevy, so that the planner prefers the exercises you already do and learns how long your workouts take. It suggests only weights that your gym has. When 23.8 kg and 24 kg are the same dumbbell in your log, they count as one weight.

When you replace a planned exercise, `findSwaps` gives the question to ask. The exercise leaves the plan only when you say that your gym does not have it or that you do not like it.

A workout has at most one very hard exercise, such as a squat, a leg press or a deadlift, also when it is done with dumbbells. `rules.hard` holds the list.

`lineFor` gives each exercise its repetitions (6 to 8, 8 to 12 or 12 to 15), its rest and its warm-up sets. `nextWeight` raises the weight after the highest repetitions in every set, lowers it when most sets were below the lowest, and keeps it otherwise. `warmupSets` turns the warm-up into weights that the gym has. The time of a workout includes all of this.

The solver can be exchanged too. Pass your own `solver` function, which gets the problem in the LP text format.

## A saved routine

`makeRoutine` makes a routine from a few answers and the workouts in Hevy.

```ts
import { makeRoutine } from "machobrace";

const made = await makeRoutine({ workouts: 4, minutes: 45, more: ["biceps"], never: ["Leg Press (Machine)"], steps: { barbell: 2.5 } }, log, { now: new Date().toISOString() });
if (made.ok) save(made.routine);
```

Two to six workouts are possible, and `startPrograms` names the program for each number. The exercises that you did often in the last 180 days come first. Without a log, the planner offers only exercises that many programs have. Every exercise is one that Hevy has too.

`toRoutine` turns a plan into plain data that you can save. It has workouts in a row and no weekdays, so the user does the next one whenever they go. `today(routine, log, { now, minutes })` finds the next workout in the log, gives each exercise its weight and warm-up, and fits it into the minutes of the day. On a short day the main exercise stays. `replacements` offers other exercises for the same muscles, and `replaceLift` needs the reason. A busy machine counts for one time, and the other two reasons remove the exercise from the routine.

After five weeks of training without a break, `today` gives a lighter week with half of the sets, the same weights and the lowest repetitions of the range. A week without training counts as a break. The easy sets never lower the next weight, and `takeLighter` lets the user train as usual. `rules.lighter` holds the numbers.

## Where it comes from

The exercise data, the program library, the program language, the set targets and the time estimate come from [Liftosaur](https://github.com/astashov/liftosaur). See `NOTICE.md`. The solver is [HiGHS](https://highs.dev).

This is planning software and not medical advice.

## Licence

GNU Affero General Public License, version 3. If you offer a changed version to other people, also over a network, you must give them its source.

Training with it feels slower at first, and then every stat grows twice as fast.
