# Home Page

## Overview

The home page (`/home`) is the first page after login. It is built around the **next trip**: where it is, when it starts, and what is still not planned. It uses the same look as the trip screen (a map with a glass card over it).

The backend has no endpoint of its own for this page. It uses `GET /trips` and `GET /trips/{id}`.

## Layout

| Order | Part | Component |
|-------|------|-----------|
| 1 | Greeting and "New trip" button | `HomePageComponent` |
| 2 | Next trip, one frame: map and summary card | `NextTripComponent` (`next-trip/`) |
|   | Same frame, below: day plan | `DayPlanComponent` (`day-plan/`) |
| 3 | Other trips | `HomePageComponent` |
| 4 | Recommended trips | `RecommendedTripsComponent` |

The frame around the next trip and its day plan is in `home-page.component.html`. It shows that the days belong to that trip, so the day plan has a smaller heading (`h3`) under the trip's name (`h2`). The frame has `overflow-hidden`, so do not put a dialog in it.

`HomePageComponent` also holds the create-trip dialog. No wrapper around a dialog may have `transform`, `filter`, `backdrop-filter` or `z-index`, because dialogs are `position: fixed` and would get trapped in it.

## States

| State | What is shown |
|-------|---------------|
| Trips are loading | Skeleton in the shape of the next trip and its days |
| `GET /trips` fails | Message and "Try again", without the "New trip" button. No details are requested. |
| No trips | Invitation to create the first trip, recommended trips and explore templates. The explore templates are shown only here. |
| All trips completed | "Where to next?" card instead of the next trip and the day plan. The rest stays. |
| Trip details are loading | The card and the destination on the map at once, skeleton day cards |
| `GET /trips/{id}` fails | The card and the destination stay. The day plan shows an error and "Try again". |

## Which trips are shown

- **Next trip:** first an `IN_PROGRESS` trip, then the `UPCOMING` trip that starts first (`sortedTrips`).
- **Other trips:** the remaining active trips in the same order, then completed ones from the newest. At most 4; with more, there is a link to `/my-trips`. From `lg` up they are in two columns, a single one takes the whole row. Without other trips the section is hidden and the recommended trips follow the plan.

The recent activity is not on this page. It is in the window behind the bell, see `notifications.md`. When an invite is accepted there, the new trip appears here without a skeleton (`TripService.refreshTrips()`).

## Loading the details

```
trips, loading (TripService)
    ↓
detailTripId      id of the next trip; null while the list loads
    ↓ switchMap   a new id cancels the old request
getTripDetail(id) does not touch the signals of the trip screen
    ↓
detailState       { tripId, detail, failed }
    ↓ only if tripId is the trip on screen
nextTripDetail, nextTripDetailFailed
```

- An error is caught inside `switchMap`. Otherwise it would end the stream, and neither "Try again" nor the next trip would load.
- The check of `tripId` matters: the next trip can change (a new, sooner trip) before the new request starts. Without it the page would briefly show the plan of the wrong trip.

## Next trip

- **From `lg` up** the card is in the normal flow and the map lies behind it, so the card decides the height. The glass is a separate layer behind the content. `CARD_SPACE` in `next-trip.component.ts` must match the card's width and margin in the template.
- **Below `lg`** the map is a strip and the card is under it.
- The map (`TripOverviewMapComponent`, see `trip-map.md`) is in a `@defer` block, so Leaflet and MapLibre are not in the code of the home page.
- The user can move the map, but the wheel and one finger still scroll the page. See `trip-map.md`.
- The budget needs the trip details. A trip with a budget keeps space for it, so the card does not jump.
- **Below `lg`** the image is only a thumbnail and the status chip is on the map. This keeps the map and the days close enough to see both.
- The button says "Open plan", not "Continue planning", because a `VIEWER` cannot edit.

## Day plan

`buildDayPlan()` in `day-plan/day-plan.ts` is a pure function:

- One card for **every date** of the trip, also when nobody has added that day. A day without activities has a dashed border.
- Several day records on the same date become one card. Records outside the trip dates are ignored.
- A trip in progress starts from today, marked "Today".
- From `lg` up five days fit; with more, a scrollbar appears and stays visible (`.scrollbar-x`). On smaller screens fewer fit, because the cards keep a readable width.
- At most 14 cards, then a link to the whole plan.
- "Planned days" counts days with at least one activity over the whole trip, not only the visible ones.
- All dates are local. Do not use `new Date('yyyy-MM-dd')` or `toISOString()` here; both work in UTC and move the day.

### Choosing a day

A click on a day keeps the user on the home page and zooms the map in on that day. Its activities get numbered pins, joined by a line in the order of their start times. A second click, or "Whole trip", goes back.

- `HomePageComponent.selectedDay` holds the choice together with the trip id, so it is forgotten when the next trip changes.
- The button on the card becomes "Open day" and links to `/trips/:id?day=<id>`. A day without a day record keeps "Open plan".
- A day with nothing on the map keeps the whole trip in view, with a short note on the map.
- Below `lg` the map may be off the screen at that moment, so `NextTripComponent.revealMap()` scrolls it back.

## Translation keys

Under `HOME`: `GREETING_*`, `CREATE_NEW_TRIP`, `OPEN_PLAN`, `OPEN_DAY`, `OTHER_TRIPS`, `VIEW_ALL`, `DAY_PLAN.*`, `ALL_COMPLETED.*`, `EMPTY.*`, `STATUS.*`, `DAYS_TO_GO`, `DAYS_TO_GO_ONE`, `ERROR_LOADING_TRIPS`, `RETRY`.

## Tests

- `day-plan/day-plan.spec.ts`: dates, merging, trip in progress, 14-day limit, planned days.
- `home-page.component.spec.ts`: the states above, order of trips, choosing a day, retry, change of the next trip. The `@defer` block is in manual mode, so no map loads.
