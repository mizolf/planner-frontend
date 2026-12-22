# Notifications Window

## Overview

The bell in the navbar opens a window with the user's pending invites and the recent activity of their trips. Invites can be answered there. The page `/invites` still exists, for the link in the footer and for direct addresses.

There is no push from the backend. Both lists load when the app starts and each time the window opens.

## Parts

| Part | Role |
|------|------|
| `NavbarComponent` | The bell, its marks, and whether the window is open |
| `NotificationsWindowComponent` (`features/notifications/`) | The window. It exists only while it is open. |
| `MyInvitesComponent` (`features/invites/`) | Invites with Accept and Decline, shared with `/invites`. See `invite-flow.md`. |
| `ActivityFeedComponent` (`features/activity-feed/`) | Activities, shared with the profile. `[scrolls]="false"`, because the window itself scrolls. |
| `NotificationsService` | Whether there is new activity |

## The bell

- **Number:** pending invites.
- **Dot:** somebody else did something since the user last opened the window.
- Both can be shown at the same time. The `aria-label` says the same in words.

## New activity

The backend does not store what a user has seen, so the browser does: `localStorage`, key `notifications_seen_at:<userId>`. The value is the `createdAt` of the newest activity, so it is the server's time and not the device's.

An activity is new if all of this is true:

- the feed shows its type (`isVisibleEvent()` in `shared/utils/activity-events.ts`). Otherwise the dot could appear with nothing new in the window.
- the current user did not do it,
- it is newer than the stored time.

The time is stored when the activities have loaded in the open window. If loading fails, nothing is marked as seen.

Limits: every device has its own dot, and only the last 20 events are checked. On a new device the dot stays until the window is opened for the first time.

## Behavior

- **From `sm` up** it is a small window under the bell. **Below `sm`** it fills the screen under the navbar, and the page behind does not scroll. It also covers the tabs at the bottom.
- It closes with Escape, the close button, a click anywhere else, and when the page changes.
- The focus moves into the window and returns to the bell. When an answered invite disappears with the focused button, the focus goes to the window.
- Escape belongs to the question about declining while that is open.
- After accepting, the window stays open and a toast offers to open the trip.

## States

| Part | Loading | Error | Empty |
|------|---------|-------|-------|
| Invites | Skeleton, only without an older list | Message and "Try again" | One line |
| Activities | Skeleton, only without an older list | Message and "Try again" | Message |

The parts are independent, so an error in one does not hide the other. If a refresh fails, the older list and the dot stay.

## Why it is outside `<header>`

The window and the dialog inside it are `position: fixed`. A `filter`, `backdrop-filter` or `transform` on the bar would trap them in it, so the window comes after `<header>` in `navbar.component.html`. The window itself must not have a lasting `transform` or a filter either.

Do not give `<app-navbar>` `display: block`. The bar inside would then stop being sticky.

## Tests

- `notifications.service.spec.ts`: what counts as new, the stored time, separate users.
- `notifications-window.component.spec.ts`: focus, closing, the dialog on top, marking as seen, scroll lock.
- `navbar.component.spec.ts`: number, dot, place of the window, return of the focus.
