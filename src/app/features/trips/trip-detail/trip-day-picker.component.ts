import {
  Component,
  ElementRef,
  computed,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { TripDayResponse } from '../../../core/models/trip.model';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';

@Component({
  selector: 'app-trip-day-picker',
  standalone: true,
  imports: [LocalizedDatePipe, TranslateModule],
  templateUrl: './trip-day-picker.component.html',
})
export class TripDayPickerComponent {
  readonly days = input.required<TripDayResponse[]>();
  readonly selectedDayId = input<number | null>(null);
  readonly canAddDay = input(false);
  readonly selectDay = output<number>();
  readonly addDay = output<void>();

  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');

  readonly sortedDays = computed(() =>
    [...this.days()].sort((a, b) => a.dayNumber - b.dayNumber),
  );
  readonly selectedIndex = computed(() =>
    this.sortedDays().findIndex((day) => day.id === this.selectedDayId()),
  );

  constructor() {
    effect(() => {
      const scroller = this.scroller()?.nativeElement;
      if (scroller) this.revealSelected(scroller);
    });
  }

  onSelect(id: number): void {
    this.selectDay.emit(id);
  }

  onAdd(): void {
    this.addDay.emit();
  }

  /**
   * Long trips do not fit, so centre the selected day. Sets only the strip's own
   * scroll position: scrollIntoView() would also move the page.
   */
  private revealSelected(el: HTMLElement): void {
    const dayWidth = el.scrollWidth / this.sortedDays().length;
    const left = dayWidth * (this.selectedIndex() + 0.5) - el.clientWidth / 2;
    el.scrollTo({ left });
  }
}
