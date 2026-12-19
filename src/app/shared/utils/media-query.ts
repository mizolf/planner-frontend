import { DestroyRef, Signal, inject, signal } from "@angular/core";

/** Tailwind's `lg` breakpoint, for the few cases where CSS alone is not enough. */
export const LG_SCREEN = "(min-width: 1024px)";
/** Tailwind's `sm` breakpoint. */
export const SM_SCREEN = "(min-width: 640px)";

/** Signal that follows a CSS media query. Call it in an injection context. */
export function mediaQuery(query: string): Signal<boolean> {
  const list = window.matchMedia(query);
  const matches = signal(list.matches);
  const update = () => matches.set(list.matches);

  list.addEventListener("change", update);
  inject(DestroyRef).onDestroy(() =>
    list.removeEventListener("change", update),
  );

  return matches.asReadonly();
}
