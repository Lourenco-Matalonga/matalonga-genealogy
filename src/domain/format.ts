/** "2026-12-22" → "22 de dezembro de 2026" */
export const longDate = (iso: string): string =>
  new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${iso}T00:00:00Z`),
  );

/** "um", "uma" and plurals: count(1, 'pessoa', 'pessoas') → "1 pessoa" */
export const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
