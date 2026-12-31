interface KotLine {
  quantity: number;
  baseQuantity?: number | null;
  unitFactor?: number | null;
  kotSentQuantity?: number | null;
}

/** True when the next kitchen ticket would only cancel: something was cut and nothing is new. */
export function unsentCancellationOnly(lines: readonly KotLine[]): boolean {
  // Both counts are in base units, as the kitchen's is.
  const unsent = lines.map(
    (line) =>
      (line.baseQuantity ?? Math.trunc(line.quantity * (Number(line.unitFactor) || 1))) -
      (line.kotSentQuantity ?? 0),
  );
  return unsent.some((n) => n < 0) && !unsent.some((n) => n > 0);
}

/** Lines with something the kitchen has not been sent yet, in the same base units. */
export function unsentLineCount(lines: readonly KotLine[]): number {
  return lines.filter(
    (line) =>
      (line.baseQuantity ?? Math.trunc(line.quantity * (Number(line.unitFactor) || 1))) -
        (line.kotSentQuantity ?? 0) >
      0,
  ).length;
}
