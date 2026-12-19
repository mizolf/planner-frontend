import {
  Component,
  ElementRef,
  computed,
  input,
  output,
  viewChildren,
} from "@angular/core";
import { DecimalPipe, NgClass } from "@angular/common";
import { TranslateModule } from "@ngx-translate/core";
import {
  CATEGORY_ICONS,
  TripActivityResponse,
  TripDayResponse,
} from "../../../core/models/trip.model";
import { formatTime } from "../../../shared/utils/format-time";
import { LocalizedDatePipe } from "../../../shared/pipes/localized-date.pipe";
import { pinNumbers } from "./trip-pins";

@Component({
  selector: "app-trip-day-card",
  standalone: true,
  imports: [LocalizedDatePipe, DecimalPipe, NgClass, TranslateModule],
  templateUrl: "./trip-day-card.component.html",
})
export class TripDayCardComponent {
  readonly day = input.required<TripDayResponse>();

  readonly categoryIcons = CATEGORY_ICONS;

  readonly canEditDay = input(false);
  readonly editDay = output<void>();

  readonly canDelete = input(false);
  readonly deleteDay = output<void>();

  readonly canAddActivity = input(false);
  readonly addActivity = output<void>();

  readonly canEditActivity = input(false);
  readonly editActivity = output<TripActivityResponse>();

  /** The one activity whose details are open; its pin is highlighted on the map. */
  readonly selectedActivityId = input<number | null>(null);
  readonly toggleActivity = output<number>();

  readonly pins = computed(() => pinNumbers(this.day().activities));

  private readonly rows = viewChildren<ElementRef<HTMLElement>>("row");

  formatTime = formatTime;

  /** Scrolls the list so that the given activity is visible. */
  reveal(activityId: number): void {
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    this.rows()
      .find((r) => r.nativeElement.dataset["activityId"] === `${activityId}`)
      ?.nativeElement.scrollIntoView({
        block: "center",
        behavior: reducedMotion ? "auto" : "smooth",
      });
  }
}
