import { DecimalPipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  NgZone,
  OnChanges,
  SimpleChanges,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { FeaturedTemplateResponse } from '../../../core/models/explore.model';
import { Interest } from '../../../core/models/trip.model';
import { PluralPipe } from '../../../shared/pipes/plural.pipe';
import { SM_SCREEN } from '../../../shared/utils/media-query';
import { Spring, VelocityTracker } from '../../../shared/utils/spring';
import { TripPhotoComponent } from '../../my-trips/trip-photo/trip-photo.component';
import { sharedInterests } from '../explore-ideas';
import {
  FLICK,
  FRAME_COUNT,
  landing,
  shortestTarget,
  surpriseTarget,
  visiblePositions,
  wrapIndex,
} from './carousel-physics';

/** Movement in pixels before a press counts as a drag and not as a click. */
const DRAG_THRESHOLD = 6;
/** A press on slides that move faster than this (px/s) only stops them. */
const MOVING = 80;
const WHEEL_PAUSE_MS = 90;
const ANNOUNCE_AFTER_MS = 400;

/** How long a move takes to arrive, in seconds. */
const STEP = 0.4;
const JUMP = 0.5;
const SPIN = 1.7;

interface Frame {
  position: number;
  template: FeaturedTemplateResponse;
  liked: Interest[];
}

interface Drag {
  pointerId: number;
  startX: number;
  from: number;
  active: boolean;
  wasMoving: boolean;
}

/**
 * Trips as large slides that go round without an end, with a strip of thumbnails below.
 *
 * Five frames are reused for the trips around the middle one, see `carousel-physics.ts`.
 * The browser's own scrolling is not used: it has an end, and jumping from there to the
 * start would cut off the momentum of a finger. While moving, only `transform` and
 * `opacity` change, outside of Angular. Angular renders when another trip gets to the middle.
 */
@Component({
  selector: 'app-trip-carousel',
  standalone: true,
  imports: [DecimalPipe, TranslateModule, PluralPipe, TripPhotoComponent],
  templateUrl: './trip-carousel.component.html',
  styleUrl: './trip-carousel.component.scss',
})
export class TripCarouselComponent implements OnChanges {
  /** Already in the order in which they are shown. */
  readonly templates = input.required<FeaturedTemplateResponse[]>();
  readonly interests = input<Interest[]>([]);

  /** `source` is the slide, from which the window of the trip grows. */
  readonly opened = output<{ trip: FeaturedTemplateResponse; source: HTMLElement }>();
  readonly activeChange = output<FeaturedTemplateResponse>();

  /** The whole position that is nearest to the middle. */
  readonly middle = signal(0);
  readonly active = computed(() => this.tripAt(this.middle()));
  /** By frame, not by position: a frame keeps its element while it moves. */
  readonly frames = computed<(Frame | null)[]>(() => {
    const frames: (Frame | null)[] = Array(FRAME_COUNT).fill(null);
    for (const position of visiblePositions(this.middle())) {
      const template = this.tripAt(position);
      // A single trip has no neighbours, not even itself
      if (!template || (this.templates().length === 1 && position !== 0)) continue;
      const liked = sharedInterests(template, this.interests()).slice(0, 2);
      frames[wrapIndex(position, FRAME_COUNT)] = { position, template, liked };
    }
    return frames;
  });
  readonly announcement = signal('');

  private readonly rail = viewChild.required<ElementRef<HTMLElement>>('rail');
  private readonly strip = viewChild.required<ElementRef<HTMLElement>>('strip');
  private readonly slides = viewChildren<ElementRef<HTMLElement>>('slide');
  private readonly thumbs = viewChildren<ElementRef<HTMLElement>>('thumb');

  private readonly zone = inject(NgZone);
  private readonly injector = inject(Injector);
  private readonly translate = inject(TranslateService);
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly smScreen = window.matchMedia(SM_SCREEN);

  private readonly spring = new Spring(0, {
    restDistance: 0.0005,
    restSpeed: 0.005,
    bounceFrom: FLICK,
  });
  private readonly tracker = new VelocityTracker();
  private slideWidth = 0;
  private drag: Drag | null = null;
  private ignoreClick = false;
  private frame = 0;
  private wheelTimer?: ReturnType<typeof setTimeout>;
  private announceTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      const active = this.active();
      if (active) untracked(() => this.activeChange.emit(active));
    });

    const destroyRef = inject(DestroyRef);
    afterNextRender(() =>
      this.zone.runOutsideAngular(() => {
        const rail = this.rail().nativeElement;
        const resize = new ResizeObserver(() => this.measure());
        resize.observe(rail);
        this.measure();

        const listeners: [string, (event: never) => void, AddEventListenerOptions?][] = [
          ['pointerdown', this.onPointerDown],
          ['pointermove', this.onPointerMove],
          ['click', this.onClick],
          ['keydown', this.onKeyDown],
          // Not passive: a sideways swipe must not go back in the browser's history
          ['wheel', this.onWheel, { passive: false }],
        ];
        for (const [type, listener, options] of listeners) {
          rail.addEventListener(type, listener as EventListener, options);
        }
        // The button can be released outside of the slides, before the pointer is captured
        window.addEventListener('pointerup', this.onPointerEnd);
        window.addEventListener('pointercancel', this.onPointerEnd);
        destroyRef.onDestroy(() => {
          resize.disconnect();
          window.removeEventListener('pointerup', this.onPointerEnd);
          window.removeEventListener('pointercancel', this.onPointerEnd);
        });
      }),
    );
    destroyRef.onDestroy(() => {
      cancelAnimationFrame(this.frame);
      clearTimeout(this.wheelTimer);
      clearTimeout(this.announceTimer);
    });
  }

  /** Not an effect: that would run after the render, and undo a `spin()` asked for with a new list. */
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['templates']) this.startOver();
  }

  likedKey(interest: Interest): string {
    return `EXPLORE.REASON.INTEREST.${interest}`;
  }

  /** One trip forward (1) or back (-1), counted from where it is already going. */
  move(by: number): void {
    this.goTo(this.goal + by, STEP);
  }

  goToTrip(index: number): void {
    this.goTo(shortestTarget(this.goal, index, this.templates().length), JUMP);
  }

  /** Turns round and stops on another trip, chosen by chance. */
  spin(): void {
    const from = Math.round(this.spring.value);
    this.goTo(surpriseTarget(from, this.templates().length, Math.random()), SPIN);
  }

  /** The trips slide in, one after another. For a change that the user can see coming. */
  enter(): void {
    if (this.reducedMotion.matches) return;
    const slideIn = ({ nativeElement }: ElementRef<HTMLElement>, delay: number) =>
      nativeElement.animate(
        [
          { opacity: 0, translate: '28px 0' },
          { opacity: 1, translate: '0 0' },
        ],
        { duration: 380, delay, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)', fill: 'backwards' },
      );
    this.slides().forEach((slide) => slideIn(slide, 0));
    this.thumbs().forEach((thumb, i) => slideIn(thumb, i * 25));
  }

  private get goal(): number {
    return Math.round(this.spring.goal);
  }

  /** The distance between two slides, in pixels. */
  private get stride(): number {
    return this.slideWidth + (this.smScreen.matches ? 18 : 12);
  }

  private tripAt(position: number): FeaturedTemplateResponse | null {
    const templates = this.templates();
    return templates.length > 0 ? templates[wrapIndex(position, templates.length)] : null;
  }

  private startOver(): void {
    this.stop();
    this.drag = null;
    this.spring.jumpTo(0);
    this.middle.set(0);
    clearTimeout(this.announceTimer);
    afterNextRender(() => this.paint(), { injector: this.injector });
  }

  private goTo(target: number, response: number, velocity = this.spring.velocity): void {
    if (this.templates().length < 2) target = 0;
    if (this.reducedMotion.matches) {
      this.stop();
      this.spring.jumpTo(target);
      this.update();
      return;
    }
    this.spring.animateTo(target, velocity, response);
    this.run();
  }

  // --- Gestures ---

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 || !event.isPrimary) return;
    // Between two trips it also counts: the pause after a swipe on a touchpad
    const wasMoving = this.frame !== 0 || !Number.isInteger(this.spring.value);
    this.ignoreClick = wasMoving && Math.abs(this.spring.velocity) * this.stride > MOVING;
    this.stop();
    this.tracker.reset();
    this.drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      from: this.spring.value,
      active: false,
      wasMoving,
    };
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    const drag = this.drag;
    if (drag?.pointerId !== event.pointerId) return;
    if (event.buttons === 0) return this.onPointerEnd(event); // the release was never reported

    if (!drag.active) {
      if (Math.abs(event.clientX - drag.startX) < DRAG_THRESHOLD) return;
      // From here on, so that the slide does not jump by the threshold
      drag.active = this.ignoreClick = true;
      drag.startX = event.clientX;
      const rail = this.rail().nativeElement;
      rail.setPointerCapture(event.pointerId);
      rail.classList.add('is-dragged');
      return;
    }

    let position = drag.from - (event.clientX - drag.startX) / this.stride;
    if (this.templates().length < 2) position = resist(position);
    this.tracker.add(position);
    this.spring.jumpTo(position);
    this.update();
  };

  private readonly onPointerEnd = (event: PointerEvent): void => {
    const drag = this.drag;
    if (drag?.pointerId !== event.pointerId) return;
    this.drag = null;
    this.rail().nativeElement.classList.remove('is-dragged');
    if (drag.active) {
      const velocity = this.tracker.velocity();
      this.goTo(landing(this.spring.value, velocity), STEP, velocity);
    } else if (drag.wasMoving) {
      this.goTo(Math.round(this.spring.value), STEP);
    }
  };

  private readonly onClick = (event: MouseEvent): void => {
    // detail is 0 when a button is pressed with the keyboard
    if (this.ignoreClick && event.detail !== 0) return;
    const slide = (event.target as HTMLElement).closest<HTMLElement>('[data-slide]');
    const frame = this.frames()[this.slides().findIndex((s) => s.nativeElement === slide)];
    if (!slide || !frame) return;
    this.zone.run(() => {
      if (frame.position === this.middle()) {
        this.opened.emit({ trip: frame.template, source: slide });
      } else {
        this.goTo(frame.position, STEP);
      }
    });
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    // With a modifier it is a shortcut of the browser, such as "back"
    if (!by || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    // Not on the button of a slide that is about to leave the middle
    this.rail().nativeElement.focus({ preventScroll: true });
    this.move(by);
  };

  private readonly onWheel = (event: WheelEvent): void => {
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) || this.templates().length < 2) return;
    event.preventDefault();
    this.stop();
    this.spring.jumpTo(this.spring.value + event.deltaX / this.stride);
    this.update();
    clearTimeout(this.wheelTimer);
    this.wheelTimer = setTimeout(() => {
      if (!this.drag) this.goTo(Math.round(this.spring.value), STEP);
    }, WHEEL_PAUSE_MS);
  };

  // --- Drawing ---

  private measure(): void {
    this.slideWidth =
      this.slides().find((slide) => !slide.nativeElement.hidden)?.nativeElement.offsetWidth ?? 0;
    this.paint();
  }

  private run(): void {
    if (this.frame) return;
    this.zone.runOutsideAngular(() => {
      let previous = performance.now();
      const tick = (now: number) => {
        const seconds = Math.min(Math.max(now - previous, 1) / 1000, 1 / 30);
        previous = now;
        this.frame = this.spring.step(seconds) ? 0 : requestAnimationFrame(tick);
        this.update();
      };
      this.frame = requestAnimationFrame(tick);
    });
  }

  private stop(): void {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.wheelTimer);
    this.frame = 0;
    this.spring.jumpTo(this.spring.value);
  }

  private update(): void {
    const middle = Math.round(this.spring.value) + 0;
    if (middle !== this.middle()) {
      this.zone.run(() => this.middle.set(middle));
      this.showThumb();
      this.announce();
    }
    this.paint();
  }

  private paint(): void {
    const still = this.reducedMotion.matches;
    for (const position of visiblePositions(this.spring.value)) {
      const slide = this.slides()[wrapIndex(position, FRAME_COUNT)]?.nativeElement;
      if (!slide) continue;
      const offset = position - this.spring.value;
      const near = Math.min(Math.max(offset, -1), 1);
      const away = Math.abs(near);
      const scale = still ? '' : ` scale(${1 - 0.05 * away})`;
      slide.style.transform = `translateX(${offset * this.stride}px)${scale}`;

      const photo = slide.querySelector<HTMLElement>('[data-photo]');
      const caption = slide.querySelector<HTMLElement>('[data-caption]');
      // The photo lags behind its frame a little, which gives the slides depth
      if (photo) photo.style.transform = still ? '' : `translateX(${-6 * near}%)`;
      if (caption) caption.style.opacity = `${Math.max(1 - 1.5 * away, 0)}`;
    }
  }

  private showThumb(): void {
    const index = wrapIndex(this.middle(), this.templates().length);
    const thumb = this.thumbs()[index]?.nativeElement;
    const strip = this.strip().nativeElement;
    if (!thumb) return;
    strip.scrollTo({
      left: thumb.offsetLeft - strip.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2,
      behavior: this.reducedMotion.matches ? 'auto' : 'smooth',
    });
  }

  /** Only once the slides calm down: a spin would otherwise read out every trip. */
  private announce(): void {
    clearTimeout(this.announceTimer);
    this.announceTimer = setTimeout(() => {
      const total = this.templates().length;
      const name = this.active()?.name;
      if (!name) return;
      const index = wrapIndex(this.middle(), total) + 1;
      this.zone.run(() =>
        this.announcement.set(
          this.translate.instant('EXPLORE.CAROUSEL.POSITION', { name, index, total }),
        ),
      );
    }, ANNOUNCE_AFTER_MS);
  }
}

/** A single trip can be pulled, but less and less, and never as far as to the next slide. */
function resist(position: number): number {
  const limit = 0.5;
  return (position * limit * 0.55) / (limit + 0.55 * Math.abs(position));
}
