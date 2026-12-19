const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Parse date-only strings in local time; new Date('yyyy-MM-dd') would use UTC. */
export function parseLocalDate(value: string): Date {
  if (!DATE_ONLY.test(value)) return new Date(value);
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}
