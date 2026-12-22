# My Trips Page

## Overview

The page `/my-trips` shows every trip of the user on a timeline that starts today. The running or the next trip is the largest, the other active trips follow it, and the free time between them can be planned with one click. The completed trips are below. One search field replaces tabs, filters and sorting: the order always comes from time.

The backend has no endpoint of its own for this page. It uses `GET /trips`, through the signals of `TripService`.

## Layout

| Order | Part | Component |
|-------|------|-----------|
| 1 | Title, summary, search and "New trip" button | `MyTripsPageComponent` |
| 2 | Timeline of the active trips and the free time | `TripTimelineComponent` (`trip-timeline/`) |
|   | Running or next trip, on the timeline | `FeaturedTripComponent` (`featured-trip/`) |
|   | Other active trips, on the timeline | `TripRowComponent` (`trip-row/`) |
| 3 | Completed trips | `CompletedTripComponent` (`completed-trip/`) |

- **Large card:** the image is next to the text from `lg` up, and above it on smaller screens. It shows the description of the trip in at most three lines.
- **Left of the line** is the month of departure. The year is there only when it changes. Below `sm` this column is hidden, because the cards have the dates too.
- **"Today"** is the first point of the line. While a trip is running, "Today" is next to that trip. Below `sm` it is then not shown, because the card says "Day 2 of 5".
- **For screen readers** the timeline is an ordered list with a hidden heading. The line and the dots are hidden from them.
- **Below `lg`** the search has a row of its own.
- **Below `sm`** the "New trip" button is a round `+`.
- `TripPhotoComponent` (`trip-photo/`) is the image of a trip, or a gradient when it has none. The parent sets its size.
- In a row, the time moves under the dates when both do not fit next to each other.
- The page also holds the create-trip dialog. No wrapper around it may have `transform`, `filter`, `backdrop-filter` or `z-index`, see `dialogs.md`.

`TripCardComponent` is not used here any more. The profile still uses it.

## States

| State | What is shown |
|-------|---------------|
| Trips are loading | Skeleton in the shape of the timeline: free time, the large card and two rows |
| `GET /trips` fails | Message and "Try again", without the search and the "New trip" button |
| No trips | Invitation to create the first trip, without the search |
| All trips completed | "Where to next?" card in place of the timeline |
| One active trip | The trip, with "Nothing planned after that" below it |
| A trip is running | The timeline starts with it, without free time in front |
| No completed trips | Part 3 is hidden |

## Which trips are shown

`groupTrips()` in `shared/utils/trip-groups.ts` is a pure function:

- **Featured:** first an `IN_PROGRESS` trip, then the `UPCOMING` trip that starts first. The same rule as on the home page (`dashboard.md`).
- **Upcoming:** the remaining active trips in the same order. A second running trip is here too, so no trip disappears.
- **Completed:** from the newest `endDate`, all of them.

## Free time

`buildTimeline()` in `shared/utils/trip-timeline.ts` is a pure function. It puts the free time between the active trips:

- The first free time starts tomorrow, the others on the day after a return. The last one has no end.
- Free time shorter than 3 days is left out, because it would only make the page longer.
- Up to 20 days it is in days, from 21 days in whole weeks.
- It is counted from the latest return so far. The backend rejects overlapping trips, but older ones may still overlap. Between those there is no free time.
- "Plan a trip" opens the create-trip dialog with the first free day as the start date. The end date stays empty, because the page cannot know it.

## Time and dates

- **Pipe `tripTiming`:** "Day 2 of 5", "in 24 days", "3 months ago". From 60 days it speaks about months, from 24 months about years (`shared/utils/relative-days.ts`).
- **Pipe `localizedDateRange`:** "Jan 12 – 14, 2027". Always with a year.
- The server decides the status, but the browser counts the days. Around midnight or in another time zone the two can be in different days. The number is therefore kept within what the status allows: never "Day 0 of 5", and never "1 day ago" for an upcoming trip.
- A running trip of at most 21 days also has one mark per day.

## Search

`searchTrips()` in `shared/utils/trip-search.ts` is a pure function. While there is a search term, one list of rows replaces parts 2 and 3.

- It looks at the name, destination, every month of the trip, the first and last day with the month, the years and the status.
- Every word of the query must be the start of some word of the trip: "hrvatska svibanj" finds trips to Croatia in May.
- A number of one or two digits is a day and must match as a whole. Otherwise "2. svibnja" would find every trip in May 2027, because "2027" starts with "2".
- Upper case and diacritics do not matter: "cakovec" finds Čakovec.
- Month names follow the selected language. The words for a status are a constant in the file, because they are never shown.
- The results follow the list of trips, so a new or accepted trip appears in them at once.
- The number of results is in a `role="status"` element, so screen readers announce it.

## Translation keys

Under `MY_TRIPS`: `TITLE`, `SUBTITLE` (when there is no active trip), `SUMMARY.*`, `DAY_OF`, `TIMELINE.*`, `COMPLETED`, `SEARCH_PLACEHOLDER`, `SEARCH_LABEL`, `RESULTS`, `NO_RESULTS`, `CLEAR_SEARCH`. The states and the button share keys with the home page: `HOME.EMPTY.*`, `HOME.ALL_COMPLETED.*`, `HOME.CREATE_NEW_TRIP`, `HOME.OPEN_PLAN`, `HOME.RETRY`.

## Tests

- `shared/utils/`: `relative-days`, `iso-date`, `trip-groups`, `trip-timeline`, `trip-search`.
- `shared/pipes/`: `trip-timing`, `localized-date-range`, `localized-date`.
- `featured-trip.component.spec.ts`: the marks of the days, a trip without a description.
- `trip-timeline.component.spec.ts`: order of trips, the chosen free day, days and weeks, today.
- `create-trip-dialog.component.spec.ts`: the start date from the timeline.
- `my-trips-page.component.spec.ts`: the states above, order of trips, search.
