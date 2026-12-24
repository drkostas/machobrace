import type { ISettings } from "../liftosaur/types";
import type { Request } from "../planner/plan";
import { plannerName } from "./names";
import type { HevyWorkout } from "./log";

/** A planned exercise that the user did not do, and the unplanned ones of the same workout. */
export interface Swap { planned: string; instead: string[] }

/** The planner never guesses why an exercise was replaced. These are the answers that it asks the user to choose from. */
export type SwapReason = "busy" | "missing" | "disliked";
export const swapReasons: Record<SwapReason, string> = {
  busy: "Only this time, for example because the machine was busy",
  missing: "My gym does not have it",
  disliked: "I do not like it",
};

export function findSwaps(planned: string[], workout: HevyWorkout, settings: ISettings): Swap[] {
  const did = workout.exercises.filter((e) => e.sets.some((s) => s.type !== "warmup" && s.reps)).map((e) => plannerName(e.title, settings) ?? e.title);
  const instead = did.filter((n) => !planned.includes(n));
  return instead.length ? planned.filter((n) => !did.includes(n)).map((n) => ({ planned: n, instead })) : [];
}

/** The request for the next plan. An exercise leaves the plan only when the user said that it is missing or disliked. */
export function afterSwap(request: Request, swap: Swap, reason: SwapReason): Request {
  if (reason === "busy") return request;
  return { ...request, never: [...new Set([...(request.never ?? []), swap.planned])], always: request.always?.filter((n) => n !== swap.planned) };
}
