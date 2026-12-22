import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { NavLinksComponent } from './nav-links.component';
import { NavSection } from './nav-section';

describe('NavLinksComponent', () => {
  let fixture: ComponentFixture<NavLinksComponent>;
  let host: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [NavLinksComponent, TranslateModule.forRoot()],
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(NavLinksComponent);
    host = fixture.nativeElement;
  });

  const show = (section: NavSection | null) => {
    fixture.componentRef.setInput('section', section);
    fixture.detectChanges();
  };
  const marker = () => host.querySelector<HTMLElement>('[data-marker]')!;
  const current = () =>
    Array.from(host.querySelectorAll('[aria-current]')).map((link) => [
      link.getAttribute('href'),
      link.getAttribute('aria-current'),
    ]);

  it('marks only the active link', () => {
    show('my-trips');
    expect(current()).toEqual([['/my-trips', 'page']]);
    expect(marker().style.opacity).toBe('1');
  });

  it('moves the mark to another link', () => {
    show('home');
    const before = marker().style.transform;
    show('explore');
    expect(marker().style.transform).not.toBe(before);
  });

  it('fades the mark out where it is', () => {
    show('explore');
    const before = marker().style.transform;
    show(null);
    expect(current()).toEqual([]);
    expect(marker().style.opacity).toBe('0');
    expect(marker().style.transform).toBe(before);
  });

  it('is a labelled navigation, with icons only in the tabs', () => {
    show('home');
    expect(host.querySelector('nav')!.getAttribute('aria-label')).toBe('NAV.MAIN_ARIA');
    expect(host.querySelectorAll('a .material-symbols-outlined').length).toBe(0);

    fixture.componentRef.setInput('tabs', true);
    fixture.detectChanges();
    const links = Array.from(host.querySelectorAll('a'));
    expect(links.length).toBe(3);
    for (const link of links) {
      expect(link.querySelector('.material-symbols-outlined[aria-hidden=true]')).not.toBeNull();
    }
  });
});
