# Dialogs

## Overview

All 19 dialogs (`aria-modal="true"`) but one share one look and one behavior:

- the classes `.dialog-*` in `src/styles/_components.scss`,
- `DialogDirective` (`appDialog`) in `src/app/shared/directives/dialog.directive.ts`.

Every dialog still opens and closes by itself with a signal and `@if`. The directive only needs to be inside that `@if`.

The exception is `trip-panel` on the explore page. It grows out of a photo, follows the finger and can be caught while it closes, which the directive cannot do. The focus follows the rules below, and Tab stays inside it.

## Markup

```html
@if (isOpen()) {
  <div class="dialog-scrim" (click)="close()">
    <div
      appDialog
      class="dialog-panel sm:max-w-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="my-dialog-title"
      (click)="$event.stopPropagation()">
      <div class="dialog-header">… h2#my-dialog-title.dialog-title, button.dialog-close</div>
      <div class="dialog-body">…</div>
      <div class="dialog-footer">… button.dialog-button.dialog-button-quiet / -primary / -danger</div>
    </div>
  </div>
}
```

A question (`role="alertdialog"`) has one `.dialog-message` in place of the header and the body. `.dialog-body` is the part that scrolls.

`.dialog-panel` sets the font (Manrope). The shared form fields set none, and the app has no default, so without it they would use the system font.

Errors use two styles that the whole app shares: `.error-banner` for the form (in a dialog with `mx-6 mt-3`, between the header and the body) and `.field-error` under a single field.

## Focus

When a dialog opens, the focus goes to the first of these that exists:

1. the element marked `data-autofocus`. In questions this is the button that changes nothing, so a hasty Enter deletes nothing.
2. the first field of the form,
3. the dialog itself (the previews, whose content is still loading).

When it closes, the focus returns to the button that opened it. If that button is gone, it goes to the window (`role="dialog"`) around it. Example: a cancelled invite disappears together with its button, so the focus goes to the members window. A part of a page can do the same with `data-focus-fallback` and `tabindex="-1"`. Example: on the timeline of My Trips, a planned free time disappears together with its button.

If neither exists any more, the focus is lost. This happens for example after a day is deleted.

**Why a directive:** `open()` only sets a signal, and Angular renders later. A `focus()` from `open()`, also in `queueMicrotask`, runs before the dialog exists. The directive is created together with the dialog and waits for `afterNextRender`.

## Motion

- The window grows from the button that opened it and goes back the same way. No bounce.
- On a phone, forms and previews are a sheet that slides up from the bottom. Questions stay in the middle.
- Closing starts from what is on the screen, also in the middle of opening.
- With `prefers-reduced-motion` it only fades. The CSS variable `--dialog-closed` decides where the panel comes from.

Angular removes a closed dialog at once. For the 200 ms of fading out, the directive puts the removed element back, at the end of `<body>`. There it is `inert` and has no `aria-modal`. Otherwise Escape in the notifications and members windows would think that a dialog is still open.

## Known limits

- Tab can leave the dialog.
- Escape closes all open dialogs, not only the top one (a template preview with the apply dialog on it).

## Tests

`dialog.directive.spec.ts`: the focus in every dialog, a missing opener, fading out, leaving with the page. The fixtures use `autoDetectChanges()`, so they render when the app would. A `detectChanges()` right after `open()` would hide a focus that comes too early.

A new dialog needs one more line in the `dialogs` list there.
