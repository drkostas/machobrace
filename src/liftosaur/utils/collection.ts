

export function CollectionUtils_compact<T>(arr: (T | undefined)[]): T[] {
  return arr.filter((i) => i) as T[];
}


export function CollectionUtils_sortBy<T extends {}, K extends keyof T>(
  arr: T[],
  key: K,
  isReverse?: boolean
): T[K] extends number ? T[] : never {
  const arrCopy = [...arr];
  arrCopy.sort((a, b) => {
    const aVal = a[key] as any;

    const bVal = b[key] as any;
    return isReverse ? bVal - aVal : aVal - bVal;
  });

  return arrCopy as any;
}


export function CollectionUtils_remove<T>(from: T[], item: T): T[] {
  return from.filter((t) => t !== item);
}


export function CollectionUtils_findIndexReverse<T>(from: T[], cb: (item: T) => boolean): number {
  for (let i = from.length - 1; i >= 0; i -= 1) {
    if (cb(from[i])) {
      return i;
    }
  }
  return -1;
}
