import {
  DestroyRef,
  Directive,
  ElementRef,
  afterNextRender,
  inject,
} from "@angular/core";

// Settles without a bounce: nobody threw the dialog, it only appears.
const ENTER: KeyframeAnimationOptions = {
  duration: 320,
  easing: "cubic-bezier(0.2, 0.9, 0.3, 1)",
};
const LEAVE: KeyframeAnimationOptions = {
  duration: 200,
  easing: "ease-out",
  fill: "forwards",
};

/**
 * Put it on the `.dialog-panel`, right inside the `.dialog-scrim` and the `@if` that
 * opens the dialog. The look is in `styles/_components.scss`.
 *
 * **Focus.** The keyboard and screen readers continue in the dialog, and after it closes
 * where they were before. The focus goes to the first of these that exists: the element
 * marked `data-autofocus`, the first field of the form, the dialog itself.
 *
 * **Motion.** The dialog grows from the button that opened it and goes back the same way.
 */
@Directive({
  selector: "[appDialog]",
  standalone: true,
  host: { tabindex: "-1" },
})
export class DialogDirective {
  private readonly panel: HTMLElement = inject(ElementRef).nativeElement;
  private readonly opener = document.activeElement as HTMLElement | null;
  /** For when the opener disappears: the cancelled invite takes its button along. */
  private readonly around = this.opener?.closest<HTMLElement>(
    "[role=dialog], [data-focus-fallback]",
  );

  private entering: Animation[] = [];
  /** How the closed panel is placed. The CSS decides, as it depends on the screen. */
  private closed = "none";
  private scrollTop = 0;

  constructor() {
    // Not sooner: the content of the dialog does not exist yet.
    afterNextRender(() => {
      this.takeFocus();
      this.enter();
    });
    inject(DestroyRef).onDestroy(() => {
      (this.opener?.isConnected ? this.opener : this.around)?.focus();
      this.leave();
    });
  }

  private takeFocus(): void {
    const target = this.panel.querySelector<HTMLElement>(
      "[data-autofocus], form input",
    );
    (target ?? this.panel).focus();
  }

  private enter(): void {
    const { panel, opener } = this;
    this.closed =
      getComputedStyle(panel).getPropertyValue("--dialog-closed").trim() || "none";

    if (opener && opener !== document.body) {
      const from = opener.getBoundingClientRect();
      const { left, top } = panel.getBoundingClientRect();
      const x = from.left + from.width / 2 - left;
      const y = from.top + from.height / 2 - top;
      panel.style.transformOrigin = `${x}px ${y}px`;
    }

    this.entering = [
      panel.parentElement!.animate({ opacity: [0, 1] }, ENTER),
      panel.animate({ transform: [this.closed, "none"] }, ENTER),
    ];

    const body = panel.querySelector(".dialog-body");
    body?.addEventListener("scroll", () => (this.scrollTop = body.scrollTop), {
      passive: true,
    });
  }

  /**
   * Angular has already taken the dialog out of the page. Its last picture comes back
   * for a moment, only to be seen: it takes no clicks and no longer counts as open.
   */
  private leave(): void {
    const { panel } = this;
    const scrim = panel.parentElement;
    // Still inside something: the whole page is going away, not just the dialog.
    if (!scrim || scrim.parentNode) return;

    panel.removeAttribute("aria-modal");
    scrim.inert = true;
    document.body.appendChild(scrim);
    panel.querySelector(".dialog-body")?.scrollTo({ top: this.scrollTop });

    // Both start from what is on the screen now, even in the middle of entering.
    this.entering.forEach((animation) => animation.pause());
    panel.animate({ transform: this.closed }, LEAVE);
    scrim.animate({ opacity: 0 }, LEAVE).onfinish = () => scrim.remove();
  }
}
