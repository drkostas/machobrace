import { I1RMFormula, ISettings } from "../types";


export function Rm1Formula_fromSettings(settings: Pick<ISettings, "rm1formula">): I1RMFormula {
  return settings.rm1formula ?? "rts";
}
