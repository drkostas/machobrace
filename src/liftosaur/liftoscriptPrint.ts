import type { ILiftoscriptScalar } from "./liftoscriptEvaluator";
import { Weight_print } from "./models/weight";


export function LiftoscriptPrint_formatValue(value: ILiftoscriptScalar): string {
  if (typeof value === "string") {
    return value;
  } else if (typeof value === "boolean") {
    return value ? "true" : "false";
  } else {
    return Weight_print(value);
  }
}


export function LiftoscriptPrint_formatLine(values: (ILiftoscriptScalar | undefined)[]): string {
  return values.map((value) => LiftoscriptPrint_formatValue(value ?? 0)).join(", ");
}
