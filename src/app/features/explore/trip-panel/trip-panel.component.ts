import { DecimalPipe, NgClass } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  Injector,
  NgZone,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { TripResponse } from '../../../core/models/trip.model';
import { ExploreService } from '../../../core/services/explore.service';
import { PublicTripsService } from '../../../core/services/public-trips.service';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { PluralPipe } from '../../../shared/pipes/plural.pipe';
import { BodyScrollLockService } from '../../../shared/services/body-scroll-lock.service';
import { ToastService } from '../../../shared/services/toast.service';
import { formatTime } from '../../../shared/utils/format-time';
import { SM_SCREEN } from '../../../shared/utils/media-query';
import { Spring, VelocityTracker, project } from '../../../shared/utils/spring';
import { dateNotInPast } from '../../../shared/validators/trip.validators';
import { TripPhotoComponent } from '../../my-trips/trip-photo/trip-photo.component';
import { ExploreItem } from '../explore-item';
import { addDays, toIsoDate } from '../../../shared/utils/iso-date';
import { startDateOptions } from '../start-date';

/** Movement in pixels before a press on the photo counts as a pull. */
const DRAG_THRESHOLD = 6;
/** How far down the photo has to be pulled to close, as a share of the window's height. */
const CLOSE_AT = 0.3;
const RADIUS = 28;

interface Pull {
  pointerId: number;
  startY: number;
  from: number;
  active: boolean;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
  hero: number;
  sheet: boolean;
}

/**
 * The window of a trip idea: its plan, the date, and saving it as the user's own trip.
 *
 * It grows out of the picture that was pressed and goes back into it. Two springs move it:
 * how open it is (0 to 1) and how far down it is pulled (in pixels). Both continue from what
 * is on the screen, so it can be caught while it is closing. That is why it does not use
 * `DialogDirective`, but the focus follows the same rules, see `docs/dialogs.md`.
 *
 * `position: fixed`: keep it out of elements with `transform`, `filter` or `backdrop-filter`.
 */
@Component({
  selector: 'app-trip-panel',
  standalone: true,
  imports: [
    DecimalPipe,
    NgClass,
    ReactiveFormsModule,
    TranslateModule,
    LocalizedDatePipe,
    PluralPipe,
    TripPhotoComponent,
  ],
  templateUrl: './trip-panel.component.html',
  styleUrl: './trip-panel.component.scss',
})
export class TripPanelComponent {
  private readonly exploreService = inject(ExploreService);
  private readonly publicTripsService = inject(PublicTripsService);
  private readonly scrollLock = inject(BodyScrollLockService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  private readonly injector = inject(Injector);

  /** Stays until the window is back in its picture, a moment longer than `isOpen`. */
  readonly item = signal<ExploreItem | null>(null);
  private readonly _isOpen = signal(false);
  readonly isOpen = this._isOpen.asReadonly();

  readonly step = signal<'plan' | 'date'>('plan');
  readonly saving = signal(false);
  private readonly submitted = signal(false);
  private readonly saveError = signal<string | null>(null);

  readonly startDate = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, dateNotInPast()],
  });
  readonly startDateValue = toSignal(this.startDate.valueChanges, { initialValue: '' });
  readonly formatTime = formatTime;
  today = '';

  private readonly detail = computed(() => {
    const item = this.item();
    if (!item) return null;
    const detail =
      item.kind === 'template'
        ? this.exploreService.currentTemplate()
        : this.publicTripsService.detail();
    return detail?.id === item.trip.id ? detail : null;
  });
  readonly budget = computed(() => {
    const item = this.item();
    return item?.kind === 'template' ? item.trip.estimatedBudget : item?.trip.budget;
  });
  readonly days = computed(() => this.detail()?.days ?? null);
  readonly loadError = computed(() =>
    this.item()?.kind === 'template'
      ? this.exploreService.currentTemplateError()
      : this.publicTripsService.detailError(),
  );
  readonly cannotStart = computed(() => !!this.loadError() || this.days()?.length === 0);

  readonly dateOptions = computed(() => {
    const item = this.item();
    return startDateOptions(item?.kind === 'template' ? item.trip.recommendedSeason : null);
  });
  readonly returnDate = computed(() => {
    const start = this.startDateValue();
    const item = this.item();
    return start && item ? addDays(start, item.trip.durationDays - 1) : '';
  });
  /** What is wrong with the date, or what the server said. */
  readonly problem = computed(() => {
    this.startDateValue(); // the control itself is not a signal
    if (this.saveError()) return this.saveError();
    if (!this.submitted()) return null;
    if (this.startDate.hasError('required')) return 'EXPLORE.PANEL.DATE_REQUIRED';
    return this.startDate.hasError('dateInPast') ? 'EXPLORE.PANEL.DATE_PAST' : null;
  });

  private readonly scrimRef = viewChild<ElementRef<HTMLElement>>('scrim');
  private readonly panelRef = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly heroRef = viewChild<ElementRef<HTMLElement>>('hero');
  private readonly scrollerRef = viewChild<ElementRef<HTMLElement>>('scroller');
  private readonly contentRef = viewChild<ElementRef<HTMLElement>>('content');

  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly smScreen = window.matchMedia(SM_SCREEN);
  private readonly opening = new Spring(0, {
    restDistance: 0.0015,
    restSpeed: 0.02,
    bounceFrom: Infinity,
  });
  private readonly pulled = new Spring(0);
  private readonly tracker = new VelocityTracker();
  private pull: Pull | null = null;
  private frame = 0;
  private source: HTMLElement | null = null;
  private opener: HTMLElement | null = null;
  private locked = false;
  private destroyed = false;

  constructor() {
    this.startDate.valueChanges.subscribe(() => this.saveError.set(null));
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      window.removeEventListener('pointerup', this.onPointerEnd);
      window.removeEventListener('pointercancel', this.onPointerEnd);
      this.finish();
    });
  }

  /** `source` is the picture from which the window grows. */
  open(item: ExploreItem, source: HTMLElement): void {
    if (this.isOpen()) return;
    this.finish(); // the one before may still be on its way back

    this.opener = document.activeElement as HTMLElement | null;
    this.source = source;
    this.today = toIsoDate(new Date());
    this.step.set('plan');
    this.submitted.set(false);
    this.startDate.reset('');
    this.saveError.set(null);
    this.item.set(item);
    this.load();
    this.setOpen(true);
    afterNextRender(() => this.enter(), { injector: this.injector });
  }

  close(velocity = 0): void {
    if (!this.isOpen() || this.saving()) return;
    this.setOpen(false);
    this.opener?.focus({ preventScroll: true });

    if (this.reducedMotion.matches) {
      const fade = this.panelRef()?.nativeElement.animate({ opacity: [1, 0] }, 180);
      this.scrimRef()?.nativeElement.animate({ opacity: 0 }, 180);
      const item = this.item();
      if (fade) fade.onfinish = () => this.item() === item && !this.isOpen() && this.finish();
      return;
    }
    this.opening.animateTo(0, 0, 0.4);
    this.pulled.animateTo(0, velocity, 0.4);
    this.run();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close();
  }

  load(): void {
    const item = this.item();
    if (item?.kind === 'template') {
      this.exploreService.loadTemplate(item.trip.styleSlug, item.trip.slug);
    } else if (item) {
      this.publicTripsService.loadPublicTrip(item.trip.id);
    }
  }

  showDate(): void {
    this.step.set('date');
    this.focusNext('[data-date-option]');
  }

  showPlan(): void {
    this.step.set('plan');
    this.focusNext('[data-start]');
  }

  save(): void {
    const item = this.item();
    if (!item || this.saving()) return;
    this.submitted.set(true);
    if (this.startDate.invalid) return;

    this.saving.set(true);
    this.saveError.set(null);
    const body = { startDate: this.startDate.value };
    const request =
      item.kind === 'template'
        ? this.exploreService.applyTemplate(item.trip.styleSlug, item.trip.slug, body)
        : this.publicTripsService.clone(item.trip.id, body);
    request.subscribe({
      next: (trip) => this.onSaved(trip),
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.saveError.set(saveErrorKey(error));
      },
    });
  }

  /** Tab goes round inside the window, also when the focused button has just disappeared. */
  @HostListener('document:keydown.tab', ['$event'])
  @HostListener('document:keydown.shift.tab', ['$event'])
  onTab(event: KeyboardEvent): void {
    if (!this.isOpen()) return;
    const panel = this.panelRef()!.nativeElement;
    const reachable = Array.from(
      panel.querySelectorAll<HTMLElement>('button, input, [tabindex="0"]'),
    ).filter((element) => element.offsetParent && !element.matches(':disabled'));
    const first = reachable[0];
    const last = reachable[reachable.length - 1];
    const current = document.activeElement;
    if (!panel.contains(current)) {
      event.preventDefault();
      first?.focus();
    } else if (event.shiftKey && (current === first || current === panel)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && current === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  private onSaved(trip: TripResponse): void {
    this.saving.set(false);
    this.toastService.show({ message: 'EXPLORE.PANEL.SAVED', type: 'success' });
    // The user has gone somewhere else meanwhile: do not pull them away
    if (this.destroyed) return;
    this.finish();
    this.router.navigate(['/trips', trip.id]);
  }

  private setOpen(open: boolean): void {
    this._isOpen.set(open);
    if (open === this.locked) return;
    this.locked = open;
    if (open) this.scrollLock.lock();
    else this.scrollLock.unlock();
  }

  /** The window is gone and its picture is back. */
  private finish(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.pull = null;
    this.setOpen(false);
    if (this.source) this.source.style.opacity = '';
    this.source = null;
    const item = this.item();
    if (!item) return;
    this.item.set(null);
    if (item.kind === 'template') this.exploreService.clearCurrentTemplate();
    else this.publicTripsService.clearDetail();
  }

  private focusNext(selector: string): void {
    afterNextRender(
      () =>
        this.panelRef()
          ?.nativeElement.querySelector<HTMLElement>(selector)
          ?.focus({ preventScroll: true }),
      { injector: this.injector },
    );
  }

  // --- Motion ---

  private enter(): void {
    const panel = this.panelRef()?.nativeElement;
    const hero = this.heroRef()?.nativeElement;
    if (!panel || !hero || !this.source) return;
    this.source.style.opacity = '0';
    panel.focus({ preventScroll: true });
    // The same element as for the trip before, when that one was still closing
    this.scrollerRef()?.nativeElement.scrollTo(0, 0);

    this.zone.runOutsideAngular(() => {
      hero.addEventListener('pointerdown', this.onPointerDown);
      hero.addEventListener('pointermove', this.onPointerMove);
      // The button can be released outside of the photo, before the pointer is captured
      window.addEventListener('pointerup', this.onPointerEnd);
      window.addEventListener('pointercancel', this.onPointerEnd);
    });

    this.pulled.jumpTo(0);
    if (this.reducedMotion.matches) {
      this.opening.jumpTo(1);
      this.draw();
      panel.animate({ opacity: [0, 1] }, 200);
      return;
    }
    this.opening.jumpTo(0);
    this.draw();
    this.opening.animateTo(1, 0, 0.42);
    this.run();
  }

  @HostListener('window:resize')
  onResize(): void {
    if (this.item() && !this.frame) this.draw();
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 || !event.isPrimary) return;
    this.tracker.reset();
    this.pull = {
      pointerId: event.pointerId,
      startY: event.clientY,
      from: this.pulled.value,
      active: false,
    };
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    const pull = this.pull;
    if (pull?.pointerId !== event.pointerId) return;
    if (event.buttons === 0) return this.onPointerEnd(event); // the release was never reported
    if (!pull.active) {
      if (Math.abs(event.clientY - pull.startY) < DRAG_THRESHOLD) return;
      pull.active = true;
      pull.startY = event.clientY;
      pull.from = this.pulled.value;
      this.heroRef()?.nativeElement.setPointerCapture(event.pointerId);
      this.reopen();
      return;
    }
    const distance = pull.from + event.clientY - pull.startY;
    const position = distance < 0 ? resist(distance) : distance;
    this.tracker.add(position);
    this.pulled.jumpTo(position);
    if (!this.frame) this.draw();
  };

  private readonly onPointerEnd = (event: PointerEvent): void => {
    const pull = this.pull;
    if (pull?.pointerId !== event.pointerId) return;
    this.pull = null;
    if (!pull.active) {
      this.reopen(); // a tap on a closing window brings it back
      return;
    }
    const velocity = this.tracker.velocity();
    const throwDistance = project(0, velocity) / 2;
    if (this.pulled.value + throwDistance > this.finalBox().height * CLOSE_AT && !this.saving()) {
      this.zone.run(() => this.close(velocity));
    } else {
      this.pulled.animateTo(0, velocity);
      this.run();
    }
  };

  private reopen(): void {
    if (this.isOpen()) return;
    this.zone.run(() => this.setOpen(true));
    this.panelRef()?.nativeElement.focus({ preventScroll: true });
    this.opening.animateTo(1, this.opening.velocity, 0.42);
    if (!this.pull) this.pulled.animateTo(0);
    this.run();
  }

  private run(): void {
    if (this.frame) return;
    if (this.reducedMotion.matches) {
      this.opening.jumpTo(this.opening.goal);
      this.pulled.jumpTo(this.pulled.goal);
      this.draw();
      return;
    }
    this.zone.runOutsideAngular(() => {
      let previous = performance.now();
      const tick = (now: number) => {
        const seconds = Math.min(Math.max(now - previous, 1) / 1000, 1 / 30);
        previous = now;
        const opened = this.opening.step(seconds);
        const settled = this.pulled.step(seconds);
        this.draw();
        if (!opened || !settled) {
          this.frame = requestAnimationFrame(tick);
          return;
        }
        this.frame = 0;
        if (!this.isOpen()) this.zone.run(() => this.finish());
      };
      this.frame = requestAnimationFrame(tick);
    });
  }

  private finalBox(): Box {
    const pageWidth = document.documentElement.clientWidth;
    const pageHeight = window.innerHeight;
    const sheet = !this.smScreen.matches;
    const width = sheet ? pageWidth : Math.min(860, pageWidth - 48);
    const height = sheet ? pageHeight - 12 : Math.min(880, pageHeight - 48);
    return {
      x: (pageWidth - width) / 2,
      y: sheet ? 12 : (pageHeight - height) / 2,
      width,
      height,
      hero: Math.min(sheet ? 250 : 330, height * 0.4),
      sheet,
    };
  }

  private draw(): void {
    const panel = this.panelRef()?.nativeElement;
    const hero = this.heroRef()?.nativeElement;
    const content = this.contentRef()?.nativeElement;
    const scrim = this.scrimRef()?.nativeElement;
    if (!panel || !hero || !content || !scrim || !this.source) return;

    const from = this.source.getBoundingClientRect();
    const to = this.finalBox();
    const open = this.opening.value;
    const down = this.pulled.value;
    const at = (start: number, end: number) => start + (end - start) * open;

    const height = at(from.height, to.height);
    const heroHeight = Math.min(at(from.height, to.hero), height);
    const bottomRadius = to.sheet ? at(RADIUS, 0) : RADIUS;
    panel.style.width = `${at(from.width, to.width)}px`;
    panel.style.height = `${height}px`;
    panel.style.borderRadius = `${RADIUS}px ${RADIUS}px ${bottomRadius}px ${bottomRadius}px`;
    panel.style.transform =
      `translate(${at(from.left, to.x)}px, ${at(from.top, to.y) + down}px) ` +
      `scale(${1 - clamp(down / 500) / 10})`;
    hero.style.height = `${heroHeight}px`;
    // As wide as at the end from the start, so that the text does not wrap again on the way
    content.style.width = `${to.width}px`;
    content.style.top = `${heroHeight}px`;
    scrim.style.opacity = `${clamp(open) * 0.5 * (1 - Math.min(clamp(down / 600), 0.7))}`;

    const late = `${clamp((open - 0.5) / 0.4)}`;
    panel
      .querySelectorAll<HTMLElement>('[data-late]')
      .forEach((element) => (element.style.opacity = late));
    // The text is already on a slide, but not on the picture of a community trip
    if (this.item()?.kind === 'community') {
      hero.querySelector<HTMLElement>('[data-caption]')!.style.opacity = late;
      hero.querySelector<HTMLElement>('[data-shade]')!.style.opacity = `${clamp(open)}`;
    }
  }
}

function clamp(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}

/** The window is already open: pulling it up moves it less and less. */
function resist(distance: number): number {
  const limit = 300;
  return (distance * limit * 0.55) / (limit + 0.55 * Math.abs(distance));
}

function saveErrorKey(error: HttpErrorResponse): string {
  if (error.status === 409 && error.error?.code === 'OVERLAPPING_DATES') {
    return 'EXPLORE.APPLY.DATES_OVERLAP';
  }
  if (error.status === 404) return 'EXPLORE.PANEL.ERROR_NOT_FOUND';
  if (error.status === 400) return 'EXPLORE.APPLY.ERROR_VALIDATION';
  return 'EXPLORE.PANEL.ERROR_GENERIC';
}
