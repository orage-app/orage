const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function parseISODate(date: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

// For dates built by parseISODate / Date.UTC (the app's date maths). For "now", use getTodayISO.
export function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// The calendar day on the phone's clock (a UTC day would still be yesterday after midnight east of UTC).
export function toLocalISODate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function getTodayISO(): string {
  return toLocalISODate(new Date());
}

// Milliseconds from `now` to the next local midnight (DST days included: built from the local date).
export function msUntilNextLocalDay(now: Date): number {
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return nextMidnight.getTime() - now.getTime();
}

export function daysBetween(fromISO: string, toISO: string): number {
  return Math.round((parseISODate(toISO).getTime() - parseISODate(fromISO).getTime()) / MS_PER_DAY);
}

export function addDays(dateISO: string, days: number): string {
  const date = parseISODate(dateISO);
  date.setUTCDate(date.getUTCDate() + days);
  return toISODate(date);
}

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// "Jun 1"
export function formatMonthDay(dateISO: string): string {
  const date = parseISODate(dateISO);
  return `${MONTH_NAMES[date.getUTCMonth()].slice(0, 3)} ${date.getUTCDate()}`;
}

// "Sun 1"
export function formatWeekdayDay(dateISO: string): string {
  const date = parseISODate(dateISO);
  return `${WEEKDAY_SHORT[date.getUTCDay()]} ${date.getUTCDate()}`;
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Home forecast rows: "Today", "Tomorrow", the weekday name within the week, then "Sun 12".
export function formatRelativeDay(dateISO: string, todayISO: string): string {
  const offset = daysBetween(todayISO, dateISO);
  if (offset === 0) return 'Today';
  if (offset === 1) return 'Tomorrow';
  if (offset > 1 && offset < 7) return WEEKDAY_NAMES[parseISODate(dateISO).getUTCDay()];
  return formatWeekdayDay(dateISO);
}

// "Tuesday, June 10"
export function formatLongDate(dateISO: string): string {
  const date = parseISODate(dateISO);
  return `${WEEKDAY_NAMES[date.getUTCDay()]}, ${MONTH_NAMES[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

// "June 10"
export function formatFullMonthDay(dateISO: string): string {
  const date = parseISODate(dateISO);
  return `${MONTH_NAMES[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

// A month as calendar weeks, Monday first; null fills the days outside the month. month is 1-12.
export function getMonthWeeks(year: number, month: number): (string | null)[][] {
  const first = toISODate(new Date(Date.UTC(year, month - 1, 1)));
  const lead = (parseISODate(first).getUTCDay() + 6) % 7;
  const dayCount = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let i = 0; i < dayCount; i++) cells.push(addDays(first, i));
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

// A month as 6 calendar weeks, Monday first, filled with the neighbouring months' days, so a
// calendar keeps one height whatever the month. month is 1-12.
export const MONTH_GRID_WEEKS = 6;
export function getMonthGrid(year: number, month: number): string[][] {
  const first = toISODate(new Date(Date.UTC(year, month - 1, 1)));
  const monday = addDays(first, -((parseISODate(first).getUTCDay() + 6) % 7));
  return Array.from({ length: MONTH_GRID_WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDays(monday, w * 7 + d))
  );
}

// A calendar month; month is 1-12.
export interface MonthKey {
  year: number;
  month: number;
}

export function monthOf(dateISO: string): MonthKey {
  const [year, month] = dateISO.split('-').map(Number);
  return { year, month };
}

// Consecutive months get consecutive indexes, so months compare and step as numbers.
export function monthIndex({ year, month }: MonthKey): number {
  return year * 12 + month - 1;
}

export function monthFromIndex(index: number): MonthKey {
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function shiftMonth(month: MonthKey, delta: number): MonthKey {
  return monthFromIndex(monthIndex(month) + delta);
}

// The month's first and last days.
export function monthBounds({ year, month }: MonthKey): { firstISO: string; lastISO: string } {
  return {
    firstISO: toISODate(new Date(Date.UTC(year, month - 1, 1))),
    lastISO: toISODate(new Date(Date.UTC(year, month, 0))),
  };
}
