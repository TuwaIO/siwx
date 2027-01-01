/**
 * @file The dates of a sign-in message.
 */

/** The form of an ISO 8601 date and time with its offset, as RFC 3339 writes it. */
export const DATE_TIME_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * The time of a date. `Date.parse` alone takes 30 February for 2 March, and 24:00 for the midnight after.
 *
 * @param value - The date and time, in ISO 8601.
 * @returns The milliseconds since 1970, or `NaN` for a date that does not exist.
 */
export function timeOfDate(value: string): number {
  const time = Date.parse(value);
  const [, day, hour] = /^(\d{4}-\d{2}-\d{2})T(\d{2})/.exec(value) ?? [];
  if (Number.isNaN(time) || !day) return time;
  return hour !== '24' && new Date(`${day}T00:00:00Z`).toISOString().startsWith(day) ? time : NaN;
}
