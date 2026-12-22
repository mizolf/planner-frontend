import {
  DestroyRef,
  Directive,
  ElementRef,
  NgZone,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from "@angular/core";
import {
  FULL_TOP,
  SheetDetent,
  SheetPositions,
  nearestDetent,
  sheetOwnsMove,
  sheetPositions,
  softClamp,
} from "./bottom-sheet-physics";
import { Spring, project } from "../utils/spring";

/** Movement before a touch counts as a drag and not as a tap. */
const DRAG_THRESHOLD = 8;

interface Gesture {
  pointerId: number;
  startX: number;
  startY: number;
  onHandle: boolean;
  /** Finger position minus sheet position; null until the drag has started. */
  grabOffset: number | null;
}

/**
 * Turns an element into a sheet that can be dragged up from the bottom of its parent.
 *
 * Inside the element, mark the scrolling part with `data-sheet-scroll` and the grab
 * area with `data-sheet-handle`. Touch can drag the sheet from anywhere; a mouse
 * only from the handle, so that text can still be selected.
 *
 * At rest the sheet is placed with `top` and has no transform. That matters: a
 * transformed element traps the `position: fixed` dialogs opened from inside it.
 */
@Directive({
  selector: "[appBottomSheet]",
  standalone: true,
  exportAs: "bottomSheet",
})
export class BottomSheetDirective {
  /**
   * When false, the element is left alone and the page's CSS places it. Not a required
   * input, because the page may read the heights below before the input is set.
   */
  readonly enabled = input(false, { alias: "appBottomSheet" });
  /** How much of the sheet stays visible in its lowest position, in pixels. */
  readonly peekHeight = input(150);

  private readonly _detent = signal<SheetDetent>("half");
  readonly detent = this._detent.asReadonly();

  private readonly stageHeight = signal(0);
  private readonly positions = computed<SheetPositions>(() =>
    sheetPositions(this.stageHeight(), this.peekHeight()),
  );

  /** Height that the resting sheet covers at the bottom of its parent. */
  readonly coveredHeight = computed(() =>
    this.enabled() ? this.stageHeight() - this.positions()[this.detent()] : 0,
  );
  /** The same for the half-open sheet, where the map and the list are both usable. */
  readonly halfHeight = computed(() =>
    this.enabled() ? this.stageHeight() - this.positions().half : 0,
  );

  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);
  private readonly spring = new Spring(0);
  private readonly reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );

  private gesture: Gesture | null = null;
  private history: { time: number; y: number }[] = [];
  private restTop = 0;
  private frame = 0;
  private ignoreClick = false;
  private onRest: (() => void)[] = [];

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() =>
      this.zone.runOutsideAngular(() => {
        const stage = this.host.parentElement!;
        const measure = () =>
          this.zone.run(() => this.stageHeight.set(stage.clientHeight));
        const resize = new ResizeObserver(measure);
        resize.observe(stage);
        measure();

        const listeners: [string, (event: never) => void, AddEventListenerOptions?][] = [
          ["pointerdown", this.onPointerDown],
          ["pointermove", this.onPointerMove],
          ["pointerup", this.onPointerEnd],
          ["pointercancel", this.onPointerEnd],
          // Not passive: it has to be able to stop the browser's own scrolling.
          ["touchmove", this.onTouchMove, { passive: false }],
          ["click", this.onClick, { capture: true }],
        ];
        for (const [type, listener, options] of listeners) {
          this.host.addEventListener(type, listener as EventListener, options);
        }
        destroyRef.onDestroy(() => {
          resize.disconnect();
          cancelAnimationFrame(this.frame);
        });
      }),
    );

    // A new size (rotation, browser toolbar) moves the sheet at once, not animated.
    // Everything else is untracked. Above all the detent: if this ran whenever the
    // detent changed, it would cut off the animation that moveTo() just started.
    effect(() => {
      const enabled = this.enabled();
      const positions = this.positions();
      untracked(() => {
        if (this.stageHeight() === 0) return;
        this.stop();
        if (enabled) this.rest(positions[this._detent()]);
        else this.host.removeAttribute("style");
      });
    });
  }

  /**
   * Moves the sheet, starting from wherever it is at this moment. The promise resolves
   * once the sheet is at rest, wherever that turns out to be.
   */
  moveTo(detent: SheetDetent, velocity = 0): Promise<void> {
    if (!this.enabled()) return Promise.resolve();
    const atRest = new Promise<void>((resolve) => this.onRest.push(resolve));
    const target = this.positions()[detent];
    this._detent.set(detent);
    if (this.reducedMotion.matches) {
      this.stop();
      this.rest(target);
      return atRest;
    }
    this.spring.animateTo(target, velocity);
    this.run();
    return atRest;
  }

  /** For the handle button: the keyboard and single-tap way to resize the sheet. */
  toggle(): void {
    this.moveTo(this.detent() === "half" ? "full" : "half");
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    this.ignoreClick = false;
    if (!this.enabled() || this.gesture || event.button !== 0) return;
    const target = event.target as HTMLElement;
    const onHandle = target.closest("[data-sheet-handle]") != null;
    if (event.pointerType === "mouse" && !onHandle) return;
    if (target.closest("input, select, textarea")) return;

    this.gesture = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      onHandle,
      grabOffset: null,
    };
    this.history = [];
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    const gesture = this.gesture;
    if (gesture?.pointerId !== event.pointerId) return;

    if (gesture.grabOffset == null) {
      const dx = event.clientX - gesture.startX;
      const dy = event.clientY - gesture.startY;
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      if (!this.owns(gesture, dx, dy)) {
        this.gesture = null;
        return;
      }
      // Grab the sheet where it is now, even in the middle of an animation.
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      gesture.grabOffset = event.clientY - this.spring.value;
      this.ignoreClick = true;
      this.host.setPointerCapture(event.pointerId);
    }

    this.track(event.clientY);
    const { full, peek } = this.positions();
    this.spring.jumpTo(softClamp(event.clientY - gesture.grabOffset, full, peek));
    this.paint();
  };

  private readonly onPointerEnd = (event: PointerEvent): void => {
    const gesture = this.gesture;
    if (gesture?.pointerId !== event.pointerId) return;
    this.gesture = null;
    if (gesture.grabOffset == null) return;

    const velocity = this.releaseVelocity();
    const landing = project(this.spring.value, velocity);
    this.zone.run(() =>
      this.moveTo(nearestDetent(landing, this.positions()), velocity),
    );
  };

  private readonly onTouchMove = (event: TouchEvent): void => {
    const gesture = this.gesture;
    if (!gesture || !event.cancelable) return;
    const touch = event.touches[0];
    if (
      gesture.grabOffset != null ||
      this.owns(
        gesture,
        touch.clientX - gesture.startX,
        touch.clientY - gesture.startY,
      )
    ) {
      event.preventDefault();
    }
  };

  /** Letting go after a drag must not press the button under the finger. */
  private readonly onClick = (event: MouseEvent): void => {
    if (!this.ignoreClick) return;
    this.ignoreClick = false;
    if (event.detail === 0) return; // pressed with the keyboard
    event.preventDefault();
    event.stopPropagation();
  };

  private owns(gesture: Gesture, dx: number, dy: number): boolean {
    if (gesture.onHandle) return Math.abs(dy) > Math.abs(dx);
    return sheetOwnsMove(
      dx,
      dy,
      this._detent() === "full",
      this.scroller?.scrollTop ?? 0,
    );
  }

  private get scroller(): HTMLElement | null {
    return this.host.querySelector("[data-sheet-scroll]");
  }

  private track(y: number): void {
    const time = performance.now();
    this.history = this.history.filter((point) => time - point.time < 90);
    this.history.push({ time, y });
  }

  private releaseVelocity(): number {
    const first = this.history[0];
    const last = this.history[this.history.length - 1];
    // A finger that stopped before lifting has no momentum.
    if (!first || first === last || performance.now() - last.time > 80) return 0;
    return ((last.y - first.y) / (last.time - first.time)) * 1000;
  }

  private run(): void {
    if (this.frame) return;
    this.zone.runOutsideAngular(() => {
      let previous = performance.now();
      const tick = (now: number) => {
        const seconds = Math.min(Math.max(now - previous, 1) / 1000, 1 / 30);
        previous = now;
        if (this.spring.step(seconds)) {
          this.frame = 0;
          this.rest(this.spring.value);
          return;
        }
        this.paint();
        this.frame = requestAnimationFrame(tick);
      };
      this.frame = requestAnimationFrame(tick);
    });
  }

  private stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.gesture = null;
  }

  /** While moving: transform only, at a constant height that always fills the stage. */
  private paint(): void {
    const { style } = this.host;
    style.height = `${this.stageHeight() - FULL_TOP + 80}px`;
    style.transform = `translateY(${this.spring.value - this.restTop}px)`;
  }

  /** At rest: exactly as high as the visible part, so the list can be read to its end. */
  private rest(top: number): void {
    const { style } = this.host;
    this.spring.jumpTo(top);
    this.restTop = top;
    style.top = `${top}px`;
    style.height = `${this.stageHeight() - top}px`;
    style.transform = "";
    // The lowest position is there to show the trip's name, so start from the top.
    if (this._detent() === "peek") this.scroller?.scrollTo({ top: 0 });
    this.onRest.splice(0).forEach((resolve) => resolve());
  }
}
