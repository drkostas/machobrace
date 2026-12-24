
export type Term = [weight: number, variable: string];

/** A small builder for whole-number problems. It writes the text format that HiGHS, Gurobi and other solvers read. */
export class Model {
  private cost: Term[] = [];
  private rows: string[] = [];
  private yesNo: string[] = [];
  private amounts: string[] = [];
  private n = 0;

  bool(): string { const v = `b${this.n++}`; this.yesNo.push(v); return v; }
  /** A number from zero upwards. */
  amount(): string { const v = `a${this.n++}`; this.amounts.push(v); return v; }
  pay(weight: number, variable: string): void { if (weight) this.cost.push([weight, variable]); }
  add(terms: Term[], sign: "<=" | ">=" | "=", value: number): void {
    const sum = new Map<string, number>();
    for (const [w, v] of terms) sum.set(v, (sum.get(v) ?? 0) + w);
    const used = [...sum].filter(([, w]) => w !== 0);
    if (!used.length) {
      if (sign === "<=" ? 0 <= value : sign === ">=" ? 0 >= value : value === 0) return;
      const never = this.amount(); // nothing can satisfy this rule, so the problem must have no answer
      this.rows.push(` r${this.rows.length}: ${never} <= -1`);
      return;
    }
    this.rows.push(` r${this.rows.length}: ${text(used.map(([v, w]) => [w, v]))} ${sign} ${num(value)}`);
  }
  toString(): string {
    return ["Minimize", ` cost: ${text(this.cost)}`, "Subject To", ...this.rows, "Binary", ...lines(this.yesNo), "End"].join("\n");
  }
}

const num = (x: number) => String(Math.round(x * 1e6) / 1e6);
const lines = (names: string[]) => { const out: string[] = []; for (let i = 0; i < names.length; i += 12) out.push(" " + names.slice(i, i + 12).join(" ")); return out; };
function text(terms: Term[]): string {
  return terms.map(([w, v], i) => `${i && i % 10 === 0 ? "\n  " : ""}${w < 0 ? "-" : "+"} ${num(Math.abs(w))} ${v}`).join(" ");
}

export interface Answer { proven: boolean; cost: number; value: (variable: string) => number }

/** Solves a problem in the LP text format. `values` holds the variables that are not zero, and null means that no answer exists. */
export type Solver = (problem: string, seconds: number) => Promise<{ proven: boolean; cost: number; values: Record<string, number> } | null>;

export const highs: Solver = async (problem, seconds) => {
  const { default: loadHighs } = await import("highs"); // about 4 MB, so only when a new week is planned
  const solver = await loadHighs(); // a new instance each time, because a used one can keep the state of an earlier problem
  const r = solver.solve(problem, { time_limit: seconds, mip_rel_gap: 0.005, mip_abs_gap: 2, output_flag: false });
  if (r.Status === "Infeasible") return null;
  if (r.Status !== "Optimal" && r.Status !== "Time limit reached") throw new Error(`The solver stopped with the status "${r.Status}".`);
  const columns = Object.entries(r.Columns as Record<string, { Primal?: number }>);
  return { proven: r.Status === "Optimal", cost: r.ObjectiveValue, values: Object.fromEntries(columns.map(([v, c]) => [v, c.Primal ?? 0])) };
};

/** The best answer found within the time, or null when no answer exists. */
export async function solve(model: Model, seconds: number, solver: Solver = highs): Promise<Answer | null> {
  const r = await solver(model.toString(), seconds);
  if (!r) return null;
  if (!Object.values(r.values).some((x) => x > 0.5)) throw new Error("The solver found no week in the given time.");
  return { proven: r.proven, cost: r.cost, value: (v) => r.values[v] ?? 0 };
}
