import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { NavSection } from './nav-section';

const LINKS: { section: NavSection; path: string; label: string; icon: string }[] = [
  { section: 'home', path: '/home', label: 'NAV.DASHBOARD', icon: 'home' },
  { section: 'my-trips', path: '/my-trips', label: 'NAV.MY_TRIPS', icon: 'luggage' },
  { section: 'explore', path: '/explore', label: 'NAV.EXPLORE', icon: 'explore' },
];

/**
 * The three main links with a mark that slides to the active one. In the bar they are
 * text, as `tabs` they have an icon above it.
 *
 * All links are equally wide. So the mark is always one column wide and moves by whole
 * columns, whatever the language or the font, and nothing has to be measured.
 *
 * In the bar the mark and the hover are lower than the link, which stays 44 px to press.
 */
@Component({
  selector: 'app-nav-links',
  standalone: true,
  imports: [RouterLink, TranslateModule],
  template: `
    <nav
      [attr.aria-label]="'NAV.MAIN_ARIA' | translate"
      class="relative grid grid-cols-3"
      [style.column-gap.px]="gap()">
      <span
        data-marker
        aria-hidden="true"
        class="absolute left-0 rounded-full bg-primary/[.12] transition-[transform,opacity] duration-[380ms,200ms] ease-[cubic-bezier(.2,.9,.3,1)] motion-reduce:transition-opacity"
        [class]="tabs() ? 'inset-y-0' : 'inset-y-1'"
        [style.width]="'calc((100% - ' + 2 * gap() + 'px) / 3)'"
        [style.transform]="'translateX(calc(' + column() + ' * (100% + ' + gap() + 'px)))'"
        [style.opacity]="section() ? 1 : 0"></span>
      @for (link of links; track link.section) {
        <a
          [routerLink]="link.path"
          [attr.aria-current]="link.section === section() ? 'page' : null"
          class="press group relative flex items-center rounded-full font-label focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          [class]="
            (tabs() ? 'h-14 text-xs font-bold ' : 'h-11 text-sm font-semibold ') +
            (link.section === section() ? 'text-primary-dim' : 'text-on-surface')
          ">
          <span
            class="flex w-full items-center justify-center whitespace-nowrap rounded-full"
            [class]="tabs() ? 'flex-col gap-[3px]' : 'h-9 px-3.5 transition-colors duration-200 group-hover:bg-primary/[.07]'">
            @if (tabs()) {
              <!-- A fixed width: until the font has loaded, the name of the icon is text -->
              <span aria-hidden="true" class="material-symbols-outlined size-[22px] overflow-hidden text-[22px] leading-none">{{ link.icon }}</span>
            }
            {{ link.label | translate }}
          </span>
        </a>
      }
    </nav>
  `,
})
export class NavLinksComponent {
  readonly section = input.required<NavSection | null>();
  readonly tabs = input(false);

  readonly links = LINKS;
  readonly gap = computed(() => (this.tabs() ? 0 : 4));

  private lastColumn = 0;
  /** Without an active link the mark keeps its place, so that it fades and does not slide. */
  readonly column = computed(() => {
    const column = LINKS.findIndex((link) => link.section === this.section());
    if (column >= 0) this.lastColumn = column;
    return this.lastColumn;
  });
}
