import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { LocalizedDateRangePipe } from '../../../shared/pipes/localized-date-range.pipe';
import { PluralPipe } from '../../../shared/pipes/plural.pipe';
import { VisitedPlace } from '../../../shared/utils/visited-places';

/** From this width the list is next to the map and scrolls on its own. The page and this
 *  template use the same width in their `min-[900px]:` classes. */
const LIST_BESIDE_MAP = '(min-width: 900px)';

/** Visited places. The selected one is open and shows its trips. */
@Component({
  selector: 'app-visited-list',
  standalone: true,
  imports: [RouterLink, TranslateModule, LocalizedDateRangePipe, PluralPipe],
  templateUrl: './visited-list.component.html',
})
export class VisitedListComponent {
  readonly places = input.required<VisitedPlace[]>();
  readonly selectedKey = input<string | null>(null);
  readonly toggled = output<string>();

  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  /** Without any point there is no map, so nothing is missing on it. */
  readonly hasMap = computed(() => this.places().some((place) => place.position !== null));

  /** Brings an open place into view, after a click on the map. */
  reveal(key: string): void {
    // The trips of the place may not be in the page yet
    afterNextRender(() => this.scrollTo(key), { injector: this.injector });
  }

  private scrollTo(key: string): void {
    const list = this.host.querySelector('ul')!;
    const item = list.children[this.places().findIndex((place) => place.key === key)];
    if (!item) return;
    if (!window.matchMedia(LIST_BESIDE_MAP).matches) {
      item.scrollIntoView({ block: 'nearest' });
      return;
    }

    // Not scrollIntoView, which would move the page as well
    const frame = list.getBoundingClientRect();
    const box = item.getBoundingClientRect();
    if (box.top < frame.top || box.height > frame.height) list.scrollTop += box.top - frame.top;
    else if (box.bottom > frame.bottom) list.scrollTop += box.bottom - frame.bottom;
  }
}
