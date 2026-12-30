/** A binary min-heap of numbers by key. Of equal keys, which comes first is the same every time. */
export class Heap {
  private readonly keys: number[] = [];
  private readonly values: number[] = [];

  push(key: number, value: number): void {
    const { keys, values } = this;
    let i = keys.length;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (keys[up]! <= key) break;
      keys[i] = keys[up]!;
      values[i] = values[up]!;
      i = up;
    }
    keys[i] = key;
    values[i] = value;
  }

  /** Takes out the value with the least key. */
  pop(): number | undefined {
    const { keys, values } = this;
    const top = values[0];
    const key = keys.pop();
    const value = values.pop();
    if (key === undefined || value === undefined || keys.length === 0) return top;
    let i = 0;
    for (let next = 1; next < keys.length; next = 2 * i + 1) {
      if (next + 1 < keys.length && keys[next + 1]! < keys[next]!) next++;
      if (keys[next]! >= key) break;
      keys[i] = keys[next]!;
      values[i] = values[next]!;
      i = next;
    }
    keys[i] = key;
    values[i] = value;
    return top;
  }
}
