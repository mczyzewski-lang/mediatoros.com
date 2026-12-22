// The demo runs on a fixed clock so every visitor sees the same week.
// In that week London is on UTC, which keeps the grid arithmetic simple.
export const DEMO_NOW = '2027-01-11T08:30:00.000Z';
export const DEMO_TODAY = '2027-01-11';
export const MEDIATOR_TZ = 'Europe/London';
export const WEEK_DAYS = ['2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15'] as const;
export const DAY_HOURS = [9, 10, 11, 12, 13, 14, 15, 16] as const;

export const TIMEZONES = [
  'Europe/London', 'Europe/Dublin', 'Europe/Madrid', 'Europe/Paris', 'Asia/Dubai', 'America/New_York', 'Australia/Sydney',
] as const;

export function slotKey(day: string, hour: number): string {
  return `${day}T${String(hour).padStart(2, '0')}:00:00.000Z`;
}

export function tzCity(tz: string): string {
  return (tz.split('/').pop() ?? tz).replace(/_/g, ' ');
}

function fmt(iso: string, tz: string, opts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: tz, ...opts }).format(new Date(iso));
}

export function formatTime(iso: string, tz: string = MEDIATOR_TZ): string {
  return fmt(iso, tz, { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function formatDay(iso: string, tz: string = MEDIATOR_TZ): string {
  return fmt(iso, tz, { weekday: 'short', day: 'numeric', month: 'short' });
}

export function formatDate(iso: string, tz: string = MEDIATOR_TZ): string {
  return fmt(iso, tz, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDayTime(iso: string, tz: string = MEDIATOR_TZ): string {
  return `${formatDay(iso, tz)}, ${formatTime(iso, tz)}`;
}

/** Calendar day (YYYY-MM-DD) of an instant in a given zone. */
export function dayKey(iso: string, tz: string = MEDIATOR_TZ): string {
  return fmt(iso, tz, { year: 'numeric', month: '2-digit', day: '2-digit' }).split('/').reverse().join('-');
}

export function addMinutes(iso: string, minutes: number): string {
  return new Date(new Date(iso).getTime() + minutes * 60000).toISOString();
}
