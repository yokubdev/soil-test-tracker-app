const DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** "on Oct 3, 2026" or "Oct 3, 2026 – Oct 9, 2026" for sorted ISO dates. */
export function dateRange(dates: string[]): string {
  const f = (d: string) => DAY.format(new Date(`${d}T00:00:00Z`));
  return dates.length === 1 || dates[0] === dates.at(-1) ? `on ${f(dates[0])}` : `${f(dates[0])} – ${f(dates.at(-1)!)}`;
}
