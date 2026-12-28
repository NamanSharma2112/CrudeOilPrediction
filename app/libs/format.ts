/** 84.2 → "$84.20" */
export function usd(value: number): string {
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

/** 3.5 → "+3.5%" */
export function signedPercent(value: number): string {
  return `${value > 0 ? '+' : ''}${value.toFixed(1)}%`;
}

/** A trading day such as "2026-12-28", whatever the visitor's time zone: "Dec 28" */
export function day(
  date: string,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' });
}

/** "Mon, Dec 28" */
export function weekday(date: string): string {
  return day(date, { weekday: 'short', month: 'short', day: 'numeric' });
}

/** "Dec 28, 2026" */
export function fullDay(date: string): string {
  return day(date, { month: 'short', day: 'numeric', year: 'numeric' });
}

/** A moment in the visitor's own time zone and style: "Dec 28, 2026, 5:24 PM" */
export function moment(time: string | number | Date): string {
  return new Date(time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}
