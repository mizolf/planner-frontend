# Navbar

## Overview

The bar at the top is transparent while the page is at its top and becomes glass when it scrolls. The three main links (Dashboard, My Trips, Explore) are in the bar from `md` (768 px) up. On a smaller screen they are tabs at the bottom, close to the thumb. There is no hamburger menu.

## Parts

All in `shared/components/navbar/`.

| Part | Role |
|------|------|
| `NavbarComponent` | The bar, the glass, the bell, and where everything goes |
| `NavLinksComponent` | The three links with the sliding mark, in the bar or as `tabs` |
| `ProfileMenuComponent` | The avatar and its menu |
| `nav-section.ts` | From an address: the active link, and whether it is a page of the profile menu |

`.glass-bar` in `styles/_components.scss` is the glass of the bar and of the tabs. The shadow comes from `--glass-shadow`.

## Active link

| Address | Active |
|---------|--------|
| `/home` | Dashboard |
| `/my-trips`, `/trips/:id` | My Trips |
| `/explore`, `/explore/community` | Explore |
| `/profile`, `/settings` | None. The avatar has a ring. |
| `/invites` | None |

The mark slides to the new link in 380 ms. Without an active link it fades out where it is.

**All links are equally wide.** The mark is then always one column wide and moves by whole columns, so CSS alone can do it. With links of different widths the code would have to measure them, again after each change of the language and when the font arrives.

## The bar

- 56 px high on every screen. The height is `--navbar-height` in `styles/_tailwind.scss`. The layout, the trip page, the chat, Explore, the profile menu, the notifications window and the scroll margins read it, so do not write the number anywhere else.
- What is seen is smaller than what can be pressed: the mark and the hover of a link are 36 px, the avatar is 32 px. The link and the buttons stay 44 px.
- The glass appears when the page has scrolled more than 4 px.
- The colour behind the transparent bar is that of `<body>` (`index.html`). iOS Safari shows it behind its own bars too. On Explore the coloured background starts one bar height higher, so that its edge does not show under the bar.

## Tabs

- 16 px from the edges, 68 px high. The footer has more room at the bottom below `md`, so that they cover nothing.
- On a full-screen page (route `data: { fullScreen: true }`, the trip) they slide down and are `inert`, so the keyboard cannot reach them. The layout decides that with `[hideTabs]`.
- They are `inert` while the notifications window is open too, because it covers them.

## Profile menu

- Name and email, My Profile, Settings, language, Logout. Name and email are missing until the user has loaded.
- It closes with Escape (the focus returns to the avatar), a click outside, when the focus leaves it, and when the page changes. A change of the language leaves it open.
- On a low screen (a phone held sideways) it scrolls, so that Logout stays within reach.
- It is a plain list of links and buttons, not a `role="menu"`, because that would promise arrow keys.
- `focusout` without a target does not close it: Safari does not focus a button on click.

## Layers

| Layer | `z-index` |
|-------|-----------|
| Tabs | 40 |
| Bar, dialogs, notifications window | 50 |
| Toast | 60 |

## Rules

- **The glass is a layer of its own** (`[data-glass]`) behind the content of the bar. `backdrop-filter`, `filter` and `transform` trap `position: fixed` elements inside of them, and the profile menu has one: the invisible layer that catches clicks outside.
- Do not give `<app-navbar>` `display: block`. The bar would stop being sticky.
- `app-notifications-window` stays outside `<header>`, see `notifications.md`.

## Scroll position

A new page starts at the top (`withInMemoryScrolling` in `app.config.ts`). "Back" tries to return to the old place. That fails when the content loads later and the page is still too short.

## Accessibility

- Reduced motion: nothing slides, the mark only fades.
- Reduced transparency and more contrast: solid colour instead of glass.
- Everything that can be pressed is at least 44 × 44 px, except the language buttons (44 × 36 px).

## Tests

- `nav-section.spec.ts`: which address belongs to which link.
- `nav-links.component.spec.ts`: the active link, the mark, icons in the tabs.
- `profile-menu.component.spec.ts`: opening, all ways of closing, language, user, logout.
- `navbar.component.spec.ts`: the glass, the bell.
- `dashboard-layout.component.spec.ts`: the tabs on full-screen pages.
