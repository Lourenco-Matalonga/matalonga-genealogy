import { ERAS } from '../domain/eras';

const starts: number[] = [];
let offset = 0;
for (const era of ERAS) {
  starts.push(offset);
  offset += era.width;
}

export const TIMELINE_WIDTH = offset;
export const FIRST_YEAR = ERAS[0]!.from;
export const LAST_YEAR = ERAS[ERAS.length - 1]!.to;

/** Year → x. Piecewise linear and strictly increasing; the end segments extrapolate. */
export function yearToX(year: number): number {
  let i = ERAS.findIndex((e) => year < e.to);
  if (i < 0) i = ERAS.length - 1;
  const era = ERAS[i]!;
  return starts[i]! + ((year - era.from) / (era.to - era.from)) * era.width;
}

/** Exact inverse of `yearToX`. */
export function xToYear(x: number): number {
  let i = starts.length - 1;
  while (i > 0 && x < starts[i]!) i--;
  const era = ERAS[i]!;
  return era.from + ((x - starts[i]!) / era.width) * (era.to - era.from);
}

export const eraStartX = (index: number): number => starts[index] ?? TIMELINE_WIDTH;
