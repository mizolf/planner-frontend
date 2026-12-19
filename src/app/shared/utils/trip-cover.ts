export type CoverTone = 'sky' | 'earth' | 'sunset';

const TONES: readonly CoverTone[] = ['sky', 'earth', 'sunset'];

/** A stable gradient tone for a trip without an image: the same trip always gets the same colour. */
export function coverTone(tripId: number): CoverTone {
  const key = String(tripId);
  let sum = 0;
  for (let i = 0; i < key.length; i++) sum += key.charCodeAt(i);
  return TONES[sum % TONES.length];
}

/** A short label from the destination city, e.g. "Amsterdam, Netherlands" → "AMS". */
export function coverLabel(destination: string): string {
  const city = (destination ?? '').split(',')[0];
  const letters = city.replace(/[^a-zA-ZÀ-ſ]/g, '');
  return (letters.slice(0, 3) || '—').toUpperCase();
}
