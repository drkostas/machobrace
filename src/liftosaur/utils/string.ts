

export function StringUtils_unindent(string: string): string {
  const indent2 = string.split("\n").reduce<number | undefined>((memo, line) => {
    const match = line.match(/^(\s*)\S/);
    if (match != null) {
      const spaces = match[1];
      if (memo == null || memo > spaces.length) {
        return spaces.length;
      }
    }
    return memo;
  }, undefined);
  if (indent2 != null) {
    return string
      .split("\n")
      .map((s) => (s.trim() === "" ? "" : s.slice(indent2, s.length).trimEnd()))
      .join("\n");
  } else {
    return string;
  }
}


export function StringUtils_hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0; // Convert to 32bit integer
  }
  return hash;
}


export function StringUtils_hashString(str: string): string {
  return new Uint32Array([StringUtils_hashCode(str)])[0].toString(16);
}
