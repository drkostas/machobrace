import { ISettings, IStats, IWeight } from "../types";
import { CollectionUtils_sortBy } from "../utils/collection";
import { Weight_add, Weight_build, Weight_divide } from "./weight";


export function Stats_getCurrentBodyweight(stats: IStats): IWeight | undefined {
  const weights = CollectionUtils_sortBy(stats.weight.weight || [], "timestamp", true);
  return weights[0]?.value;
}


export function Stats_getCurrentMovingAverageBodyweight(stats: IStats, settings: ISettings): IWeight | undefined {
  const movingAverageWindowSize = settings.graphOptions.weight?.movingAverageWindowSize;
  if (!movingAverageWindowSize) {
    return Stats_getCurrentBodyweight(stats);
  }
  const weights = CollectionUtils_sortBy(stats.weight.weight || [], "timestamp", true);
  if (weights.length < movingAverageWindowSize) {
    return Stats_getCurrentBodyweight(stats);
  }
  const recentWeights = weights.slice(0, movingAverageWindowSize);
  const totalWeight = recentWeights.reduce((sum, item) => Weight_add(sum, item.value), Weight_build(0, settings.units));
  return Weight_divide(totalWeight, recentWeights.length);
}
