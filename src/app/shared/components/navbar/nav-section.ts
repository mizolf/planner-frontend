export type NavSection = 'home' | 'my-trips' | 'explore';

/** A trip is one of "my trips", also when it was opened from another page. */
const SECTIONS: Record<string, NavSection> = {
  home: 'home',
  'my-trips': 'my-trips',
  trips: 'my-trips',
  explore: 'explore',
};

const firstSegment = (url: string): string => url.split(/[?#]/)[0].split('/')[1] ?? '';

/** The navigation item an address belongs to, or null if it belongs to none. */
export function navSection(url: string): NavSection | null {
  return SECTIONS[firstSegment(url)] ?? null;
}

/** Pages of the profile menu. They have no navigation item, so the avatar is marked. */
export function isAccountPage(url: string): boolean {
  return ['profile', 'settings'].includes(firstSegment(url));
}
