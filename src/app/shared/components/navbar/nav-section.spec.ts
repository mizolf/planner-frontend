import { NavSection, isAccountPage, navSection } from './nav-section';

describe('navSection', () => {
  const cases: [string, NavSection | null][] = [
    ['/home', 'home'],
    ['/my-trips', 'my-trips'],
    ['/trips/1', 'my-trips'],
    ['/trips/1?day=4', 'my-trips'],
    ['/explore', 'explore'],
    ['/explore/community#top', 'explore'],
    ['/explorer', null],
    ['/invites', null],
    ['/profile', null],
    ['/', null],
  ];
  cases.forEach(([url, section]) => it(url, () => expect(navSection(url)).toBe(section)));
});

describe('isAccountPage', () => {
  const cases: [string, boolean][] = [
    ['/profile', true],
    ['/settings?x=1', true],
    ['/home', false],
  ];
  cases.forEach(([url, account]) => it(url, () => expect(isAccountPage(url)).toBe(account)));
});
