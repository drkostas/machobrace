import programs from "../programs.json" with { type: "json" };

export interface Program { id: string; name: string; author: string; url: string; days: number; goal: string; text: string }
export interface Line { name: string; sets: number; reps: number; rest: number; progress?: string; /** Percentage of the working weight, and repetitions. */ warmup?: [number, number][] }

export const library: Program[] = programs;

export function findProgram(id: string): Program {
  const p = library.find((x) => x.id === id);
  if (!p) throw new Error(`There is no program "${id}" in the library.`);
  return p;
}

/** Program texts are in pounds. The planner works in kilograms, with the step that a gym really has. */
export function inKilograms(progress: string | undefined): string | undefined {
  return progress?.replace(/dp\(([\d.]+)lb/, (_, x) => `dp(${Math.max(1, Math.round((+x / 2.2) * 2) / 2)}kg`);
}

const row = /^([^/#:]+?) \/ (\d+)x(\d+)(?:-\d+)?(.*)$/;

/** The first week of a program as plain lines. A program with loops, templates or per-set notation gives null. */
export function firstWeek(text: string): { name: string; lines: Line[] }[] | null {
  const days: { name: string; lines: Line[] }[] = [];
  for (const raw of text.split(/^# Week 2/m)[0]!.split("\n")) {
    const l = raw.trim();
    if (!l || l.startsWith("//") || /^# /.test(l)) continue;
    if (l.startsWith("## ")) { days.push({ name: l.slice(3).trim(), lines: [] }); continue; }
    const m = l.match(row);
    if (!m || !days.length) return null;
    days.at(-1)!.lines.push({ name: m[1]!.replace(/\[[^\]]*\]/, "").trim(), sets: +m[2]!, reps: +m[3]!, rest: +(m[4]!.match(/\/ (\d+)s/)?.[1] ?? 90), progress: inKilograms(m[4]!.match(/dp\([^)]*\)/)?.[0]) });
  }
  return days.length ? days : null;
}

/** Exercises of the growth programs, each with the repetitions and the rest it has there. */
export function libraryExercises(first: Line[]): Line[] {
  const pool = new Map(first.map((l) => [l.name, l]));
  for (const p of library) {
    if (!p.goal.includes("hypertrophy")) continue;
    for (const d of firstWeek(p.text) ?? []) for (const l of d.lines) if (l.reps >= 6 && l.reps <= 15 && !pool.has(l.name)) pool.set(l.name, l);
  }
  return [...pool.values()];
}

/** In how many programs of the library each exercise is. */
export function inPrograms(): Map<string, number> {
  const n = new Map<string, number>();
  for (const p of library) {
    const names = [...p.text.matchAll(/^([A-Z][^/#:\n{]+?) \/ /gm)].map((m) => m[1]!.replace(/\[[^\]]*\]/, "").trim());
    for (const name of new Set(names)) n.set(name, (n.get(name) ?? 0) + 1);
  }
  return n;
}
