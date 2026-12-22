import { HOUSES } from '../domain/houses';
import type { HouseId } from '../domain/schema';

export const VOID = '#04060B';
export const IVORY = '#ECE8DF';
export const PEARL = '#F6E7C1';
export const GOLD = '#FFDF8C';
export const GOLD_CORE = '#FFF7E0';
export const ROSE = '#FF7DB4';

export const houseColor = (h: HouseId): string => HOUSES[h].color;

export function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export const SERIF = '"Fraunces Variable", Georgia, serif';
export const SANS = '"Instrument Sans Variable", system-ui, sans-serif';
export const MONO = '"Martian Mono Variable", ui-monospace, monospace';
