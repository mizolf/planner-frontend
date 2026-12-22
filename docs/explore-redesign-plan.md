# Redizajn stranice Istraži: plan izvedbe

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/explore` umjesto popisa s filtrima dobiva beskonačni slideshow, raspoloženja, „Iznenadi me” i jedan prozor od plana do spremljenog putovanja.

**Architecture:** Pravila (krug, zamah, redoslijed, datumi) su čiste funkcije s testovima. Dvije nove komponente, `trip-carousel` i `trip-panel`, crtaju kretanje izvan Angular zone. Stranica ih spaja s postojećim servisima. Backend se ne mijenja.

**Tech Stack:** Angular 18 (standalone, signali), Tailwind 3, ngx-translate 17, Karma + Jasmine. Bez novih paketa.

**Spec:** [explore-redesign.md](explore-redesign.md). Ako se plan i dizajn razlikuju, vrijedi dizajn.

**Prototip:** https://claude.ai/artifact/P5QagxH8XZANGtHzNKrCg3. Izvor (`index.html`, `app.js`) glavna sesija čita iz artefakta `b2c68ecc-a45f-4aec-b40d-5c0912a4cd8c` i daje ga izvođaču zadataka 5, 6 i 7. Iz njega se uzimaju mjere, sjene i kretanje, a ne imena ni struktura.

## Global Constraints

- Radi se na grani `feature/explore-redesign` iz `feature/redesign`, u zasebnom worktreeu, jer u glavnoj mapi rade i druge sesije. Obje `explore-redesign*.md` datoteke prenose se u worktree.
- **Commit samo uz Mislavovo dopuštenje.** Korak „Commit” znači: izvođač predloži poruku, glavna sesija pita. Bez retka `Co-Authored-By`.
- Nikad `docker compose up`. Ne čitaj `.env`.
- Svaki tekst je ključ u `en.json` i `hr.json`. Datumi idu kroz `LocalizedDatePipe`.
- Boje, fontovi i radijusi dolaze iz `tailwind.config.js`. Iznosi: `number:'1.0-2'` i `&nbsp;€`, kao u `trip-budget`.
- Opruga bez odskoka. Odskok samo nakon brzog zamaha. Uz `prefers-reduced-motion` nema klizanja ni rasta.
- Prozor je `position: fixed`: nijedan njegov roditelj nema `transform`, `filter` ni `backdrop-filter`.
- Početna stranica se ne mijenja. `template-card`, `template-preview-dialog` i `apply-template-dialog` ostaju.
- Test jedne datoteke: `npx ng test --watch=false --browsers=ChromeHeadless --include='<putanja>'`. Build: `npx ng build --configuration development`.

## Review Focus

Slučajevi koje dizajn ne spominje, a lako pogode korisnika. Svaki ima test u navedenom zadatku.

1. Otvoriš putovanje A, zatvoriš ga i odmah otvoriš B, a odgovor za A stigne zadnji: vidi se plan B (zadatak 6).
2. Tipka „natrag” u pregledniku dok je prozor otvoren: sljedeća stranica se normalno lista (zadatak 6).
3. Dvostruki klik na „Spremi putovanje”: šalje se jedan zahtjev (zadatak 6).
4. Putovanje bez slike, budžeta, opisa ili s nepoznatim stilom: nema praznina ni teksta „null” (zadaci 5 i 7).
5. Pretraga makne putovanje koje se upravo gleda, ili ne ostavi nijedno: slideshow stane na prvom preostalom ili nestane, bez greške (zadatak 5).

## Datoteke

| Datoteka (`src/app/…`) | Odgovornost |
|---|---|
| `shared/utils/spring.ts` | `Spring`, `project`, `VelocityTracker` |
| `shared/pipes/plural.pipe.ts` | Oblik riječi uz broj: 1 dan, 2 dana |
| `features/explore/explore-item.ts` | Zajednički tip predloška i putovanja zajednice |
| `features/explore/explore-ideas.ts` | Redoslijed, razlog, filter, boja |
| `features/explore/start-date.ts` | Ponuđeni datumi i računanje povratka |
| `features/explore/trip-carousel/carousel-physics.ts` | Račun kruga i zamaha |
| `features/explore/trip-carousel/trip-carousel.component.*` | Slideshow i sličice |
| `features/explore/trip-panel/trip-panel.component.*` | Prozor: plan, datum, spremanje |
| `features/explore-page/*` | Naslov, raspoloženja, pretraga, zajednica |

---

### Task 1: Zajednička opruga

**Files:**
- Create: `src/app/shared/utils/spring.ts`, `src/app/shared/utils/spring.spec.ts`
- Modify: `src/app/shared/directives/bottom-sheet-physics.ts`, `bottom-sheet-physics.spec.ts`, `bottom-sheet.directive.ts` (samo uvozi)

**Interfaces — Produces:**

```ts
export interface SpringOptions { restDistance?: number; restSpeed?: number; bounceFrom?: number } // 0.5, 5, 250
export class Spring {
  velocity: number;
  readonly goal: number; // getter
  constructor(public value: number, options?: SpringOptions);
  animateTo(target: number, velocity?: number, response?: number): void; // response = 0.35 s
  jumpTo(value: number): void;
  step(seconds: number): boolean;
}
export function project(position: number, velocity: number): number;
export class VelocityTracker {
  reset(): void;
  add(value: number, time?: number): void;    // time = performance.now()
  velocity(now?: number): number;             // po sekundi
}
```

- [ ] **Step 1:** Premjesti `describe("Spring")` iz `bottom-sheet-physics.spec.ts` u `spring.spec.ts` i dodaj testove:

```ts
it("works in small units, such as slides", () => {
  const spring = new Spring(0, { restDistance: 0.0005, restSpeed: 0.005, bounceFrom: 0.3 });
  spring.animateTo(1);
  spring.step(1 / 60);
  expect(spring.value).toBeGreaterThan(0);
  expect(spring.value).toBeLessThan(0.5); // s pragom u pikselima stala bi odmah na 1
  expect(spring.goal).toBe(1);
});
it("takes longer with a longer response", () => {
  const [quick, slow] = [new Spring(0), new Spring(0)];
  quick.animateTo(100); slow.animateTo(100, 0, 1.7);
  quick.step(0.1); slow.step(0.1);
  expect(slow.value).toBeLessThan(quick.value);
});
it("measures only the last moment before the release", () => {
  const tracker = new VelocityTracker();
  tracker.add(0, 0); tracker.add(10, 200); tracker.add(40, 230);
  expect(tracker.velocity(230)).toBeCloseTo(1000);
  expect(tracker.velocity(400)).toBe(0); // prst je stao prije puštanja
});
```

- [ ] **Step 2:** Pokreni `--include='src/app/shared/utils/spring.spec.ts'`. Očekivano: pada, datoteka `./spring` ne postoji.
- [ ] **Step 3:** Premjesti `Spring` i `project` u `spring.ts` i dodaj opcije. `VelocityTracker` pamti zadnjih 90 ms i vraća 0 ako je zadnja točka starija od 80 ms, kao danas `track` i `releaseVelocity` u direktivi. Direktivu inače ne diraj.
- [ ] **Step 4:** Pokreni `--include='src/app/shared/**/*.spec.ts'`. Očekivano: sve prolazi, i stari testovi donje ploče.
- [ ] **Step 5:** Commit: `refactor: share the spring between moving parts`

---

### Task 2: Račun kruga

**Files:** Create `src/app/features/explore/trip-carousel/carousel-physics.ts` i `carousel-physics.spec.ts`

**Interfaces — Consumes:** `project` iz zadatka 1.
**Produces** (položaj je u slikama i nema kraja, brzina je u slikama po sekundi):

```ts
export const FRAME_COUNT = 5;
export const FLICK = 0.3;
export function wrapIndex(position: number, count: number): number;
export function visiblePositions(position: number): number[];                          // 5 cijelih brojeva oko sredine
export function shortestTarget(from: number, index: number, count: number): number;
export function landing(position: number, velocity: number): number;
export function surpriseTarget(from: number, count: number, random: number): number;   // random iz [0, 1)
```

- [ ] **Step 1:** Napiši testove:

```ts
it("goes round in both directions", () => {
  expect([8, -1, 15, -9].map((p) => wrapIndex(p, 8))).toEqual([0, 7, 7, 7]);
  expect([2, -1].map((p) => wrapIndex(p, 2))).toEqual([0, 1]);
  expect(wrapIndex(3, 1)).toBe(0);
});
it("shows two trips on each side of the middle one", () => {
  expect(visiblePositions(-0.4)).toEqual([-2, -1, 0, 1, 2]);
  expect(visiblePositions(7.6)).toEqual([6, 7, 8, 9, 10]);
});
it("takes the shorter way to a trip", () => {
  expect(shortestTarget(0, 7, 8)).toBe(-1);
  expect(shortestTarget(9, 0, 8)).toBe(8);
  expect(shortestTarget(0, 1, 2)).toBe(1);
});
it("lets a flick move on and a slow release fall back", () => {
  expect(landing(0.2, 0)).toBe(0);
  expect(landing(0.2, 0.5)).toBe(1);
  expect(landing(0.8, -0.5)).toBe(0);
});
it("surprises after more than one turn, never with the same trip", () => {
  for (const random of [0, 0.5, 0.999]) {
    const target = surpriseTarget(3, 8, random);
    expect(target).toBeGreaterThan(11);
    expect(wrapIndex(target, 8)).not.toBe(3);
  }
  expect(surpriseTarget(0, 1, 0.5)).toBe(0);
});
```

- [ ] **Step 2:** Pokreni test. Očekivano: pada, datoteka ne postoji.
- [ ] **Step 3:** Napiši funkcije. `landing`: zaokruži `project(position, velocity)`; iznad `FLICK` rezultat je barem susjedna slika u smjeru zamaha. `surpriseTarget`: `from + count + 1 + ⌊random · (count − 1)⌋`, a za `count < 2` vraća `from`. Pazi da `-0` ne izađe van.
- [ ] **Step 4:** Pokreni test. Očekivano: prolazi.
- [ ] **Step 5:** Commit: `feat: add the maths of an endless carousel`

---

### Task 3: Redoslijed, razlog i filter

**Files:**
- Create: `src/app/features/explore/explore-item.ts`, `explore-ideas.ts`, `explore-ideas.spec.ts`
- Modify: `src/app/shared/utils/trip-search.ts` (izvezi `toWords`)

**Interfaces — Produces:**

```ts
// explore-item.ts
export type ExploreItem =
  | { kind: 'template'; trip: FeaturedTemplateResponse }
  | { kind: 'community'; trip: PublicTripSummaryResponse };

// explore-ideas.ts
export function sharedInterests(template: FeaturedTemplateResponse, liked: readonly Interest[]): Interest[]; // redom iz `liked`
export function orderForUser(templates: readonly FeaturedTemplateResponse[], liked: readonly Interest[]): FeaturedTemplateResponse[];
export interface IdeaFilter {
  style: string | null;
  query: string;
  /** Prevedene riječi po kojima se predložak može naći: raspoloženje i sezona. */
  describe: (template: FeaturedTemplateResponse) => string;
}
export function filterTemplates(templates: readonly FeaturedTemplateResponse[], filter: IdeaFilter): FeaturedTemplateResponse[];
export function styleTint(styleSlug: string): string;
```

- [ ] **Step 1:** Napiši testove s četiri predloška: `ibiza` (nightlife, `NIGHTLIFE, FOOD`), `bali` (relax, `RELAXATION, NATURE, FOOD`), `prague` (weekend-escape, „Prague City Break”, „Prague, Czech Republic”, `CULTURE, HISTORY, FOOD`), `iceland` (adventure, `ADVENTURE, NATURE`).
  - `orderForUser(all, ['NATURE', 'FOOD'])` daje `bali, ibiza, prague, iceland`: jednaki ostaju po redu s backenda.
  - `orderForUser(all, [])` daje isti redoslijed i ne mijenja ulazni niz.
  - `sharedInterests(bali, ['FOOD', 'NATURE'])` je `['FOOD', 'NATURE']`; za `[]` je `[]`.
  - `filterTemplates`: `style: 'relax'` daje `bali`; `query: 'PRÁG'` daje `prague`; `query: 'vikend'` uz `describe` koji za `prague` vraća `'Vikend jesen'` daje `prague`; `style: 'relax', query: 'prag'` daje `[]`; prazan upit daje sve.
  - `styleTint('unknown')` je `'#34b5fa'`.
- [ ] **Step 2:** Pokreni test. Očekivano: pada, datoteka ne postoji.
- [ ] **Step 3:** Napiši funkcije. Upit se uspoređuje kao u `searchTrips`: svaka riječ upita počinje neku riječ iz naziva, mjesta, opisa ili `describe`. Boje: `nightlife #6a6fd0`, `relax #35b4d6`, `weekend-escape #9a6fae`, `adventure #e8944a`, ostalo `#34b5fa`.
- [ ] **Step 4:** Pokreni `--include='src/app/features/explore/explore-ideas.spec.ts'` i `--include='src/app/shared/utils/trip-search.spec.ts'`. Očekivano: oba prolaze.
- [ ] **Step 5:** Commit: `feat: order and filter trip ideas for the user`

---

### Task 4: Datumi, množina i prijevodi

**Files:**
- Create: `src/app/features/explore/start-date.ts` + spec, `src/app/shared/pipes/plural.pipe.ts` + spec
- Modify: `public/assets/i18n/en.json`, `public/assets/i18n/hr.json`

**Interfaces — Produces:**

```ts
export interface StartDateOption { labelKey: string; date: string } // yyyy-MM-dd
export function startDateOptions(season: Season | null, today?: Date): StartDateOption[];
export function addDays(date: string, days: number): string;
// {{ 3 | plural:'EXPLORE.COUNT.DAYS' }} → prijevod ključa EXPLORE.COUNT.DAYS.FEW s { count: 3 }
@Pipe({ name: 'plural', standalone: true, pure: false }) export class PluralPipe
```

- [ ] **Step 1:** Napiši testove. Danas je `new Date(2026, 11, 22)`, utorak:
  - `startDateOptions('SUMMER', today)` daje datume `2026-12-25`, `2027-01-21`, `2027-06-21` i ključeve `EXPLORE.PANEL.NEXT_FRIDAY`, `EXPLORE.PANEL.IN_A_MONTH`, `EXPLORE.PANEL.SEASON_START.SUMMER`.
  - Kad je danas petak `2026-12-25`, prvi datum je `2027-01-01`.
  - `'WINTER'` za `today` daje `2027-12-21`; `'YEAR_ROUND'` i `null` daju samo prva dva.
  - Za `new Date(2027, 4, 22)` i `'SUMMER'` nema dvostrukog `2027-06-21`: ostaju dvije ponude.
  - `addDays('2026-12-30', 3)` je `2027-01-02`; `addDays('2027-03-27', 2)` je `2027-03-29` (pomak sata).
  - `PluralPipe` na `hr`: 1 i 21 → `ONE`, 2 → `FEW`, 5 i 11 → `OTHER`. Na `en`: 1 → `ONE`, 2 → `OTHER`.
- [ ] **Step 2:** Pokreni oba testa. Očekivano: padaju, datoteke ne postoje.
- [ ] **Step 3:** Napiši kod. Počeci sezona: 21. 3., 21. 6., 23. 9., 21. 12. Uvijek prvi takav datum **nakon** danas. Računaj u lokalnom vremenu, bez `toISOString`. Pipe koristi `Intl.PluralRules` i jezik kao `LocalizedDatePipe`.
- [ ] **Step 4:** Dodaj ključeve pod `EXPLORE`, točno ovim tekstom:

| Ključ | EN | HR |
|---|---|---|
| `HERO.TITLE` | What kind of trip do you want? | Kakvo putovanje želiš? |
| `HERO.SEARCH_PLACEHOLDER` | Where to? | Kamo ideš? |
| `HERO.SEARCH_LABEL` | Search trips | Pretraži putovanja |
| `HERO.SURPRISE` | Surprise me | Iznenadi me |
| `HERO.NO_RESULTS` | No trips match. | Nema putovanja koje odgovara. |
| `HERO.SHOW_ALL_TRIPS` | Show all trips | Prikaži sva putovanja |
| `MOOD.LABEL` / `MOOD.ALL` | Mood / All | Raspoloženje / Sve |
| `MOOD.STYLE.nightlife` | Nightlife | Noćni život |
| `MOOD.STYLE.relax` | Relax | Opuštanje |
| `MOOD.STYLE.weekend-escape` | Weekend | Vikend |
| `MOOD.STYLE.adventure` | Adventure | Avantura |
| `REASON.ONE` | Because you like {{first}} | Jer voliš {{first}} |
| `REASON.TWO` | Because you like {{first}} and {{second}} | Jer voliš {{first}} i {{second}} |
| `REASON.INTEREST.*` (redom `CULTURE`, `FOOD`, `ADVENTURE`, `NATURE`, `NIGHTLIFE`, `SHOPPING`, `RELAXATION`, `HISTORY`) | culture, food, adventure, nature, nightlife, shopping, relaxation, history | kulturu, hranu, avanturu, prirodu, noćni život, kupovinu, opuštanje, povijest |
| `COUNT.DAYS.ONE` / `FEW` / `OTHER` | {{count}} day / {{count}} days / {{count}} days | {{count}} dan / {{count}} dana / {{count}} dana |
| `COUNT.TRAVELERS.ONE` / `FEW` / `OTHER` | {{count}} traveler / {{count}} travelers / {{count}} travelers | {{count}} putnik / {{count}} putnika / {{count}} putnika |
| `BUDGET_ABOUT` | budget about | budžet oko |
| `CAROUSEL.LABEL` | Trip ideas. Browse with the left and right arrow keys. After the last one comes the first. | Ideje za putovanje. Listaj strelicama lijevo i desno. Iza zadnje dolazi prva. |
| `CAROUSEL.PREV` / `NEXT` | Previous trip / Next trip | Prethodno putovanje / Sljedeće putovanje |
| `CAROUSEL.POSITION` | {{name}}, {{index}} of {{total}} | {{name}}, {{index}} od {{total}} |
| `CAROUSEL.OPEN` | View plan | Pogledaj plan |
| `COMMUNITY.TITLE` | Trips by other travelers | Putovanja drugih putnika |
| `COMMUNITY.SHOW_ALL` / `SHOW_LESS` | Show all / Show less | Prikaži sva / Prikaži manje |
| `PANEL.BEST_TIME` | Best time: | Najljepše: |
| `PANEL.SHARED_BY` | {{name}} shares this plan. You get your own copy to change as you like. | {{name}} dijeli ovaj plan. Dobivaš svoju kopiju koju slobodno mijenjaš. |
| `PANEL.START` | Go on this trip | Kreni na ovo putovanje |
| `PANEL.DATE_LABEL` | When do you leave? | Kada krećeš? |
| `PANEL.DATE_HINT` | Pick the first day of the trip. | Odaberi prvi dan putovanja. |
| `PANEL.NEXT_FRIDAY` / `IN_A_MONTH` | Next Friday / In a month | Sljedeći petak / Za mjesec dana |
| `PANEL.SEASON_START.*` (`SPRING`, `SUMMER`, `AUTUMN`, `WINTER`) | Start of spring / summer / autumn / winter | Početak proljeća / ljeta / jeseni / zime |
| `PANEL.RETURN` | Return: {{date}} | Povratak: {{date}} |
| `PANEL.BACK` / `SAVE` / `SAVING` | Back / Save trip / Saving… | Natrag / Spremi putovanje / Spremanje… |
| `PANEL.SAVED` | Trip saved. | Putovanje je spremljeno. |
| `PANEL.DATE_REQUIRED` | Pick the day you leave. | Odaberi datum polaska. |
| `PANEL.DATE_PAST` | The date must be today or later. | Datum mora biti danas ili kasnije. |
| `PANEL.ERROR_NOT_FOUND` | This trip is no longer available. | Ovo putovanje više nije dostupno. |
| `PANEL.ERROR_GENERIC` | The trip could not be saved. Try again. | Putovanje nije spremljeno. Pokušaj ponovno. |

- [ ] **Step 5:** Pokreni testove i usporedi ključeve dvaju jezika. Očekivano: testovi prolaze, a naredba ispiše `set()`.

```bash
python3 -c "import json;f=lambda d,p='':{k for a,b in d.items() for k in (f(b,p+a+'.') if isinstance(b,dict) else {p+a})};print(f(json.load(open('public/assets/i18n/en.json')))^f(json.load(open('public/assets/i18n/hr.json'))))"
```

- [ ] **Step 6:** Commit: `feat: add trip dates, plurals and texts for explore`

---

### Task 5: Slideshow

**Files:**
- Create: `src/app/features/explore/trip-carousel/trip-carousel.component.{ts,html,scss,spec.ts}`
- Modify: `src/app/features/my-trips/trip-photo/trip-photo.component.ts` (ulaz `trip` prima `Pick<TripResponse, 'id' | 'destination' | 'imageUrl'>`)

**Interfaces — Consumes:** zadaci 1–4. **Produces:**

```ts
selector: 'app-trip-carousel'
readonly templates = input.required<FeaturedTemplateResponse[]>(); // već poredani i filtrirani
readonly interests = input<Interest[]>([]);
readonly opened = output<{ trip: FeaturedTemplateResponse; source: HTMLElement }>(); // source = slika koja raste u prozor
readonly activeChange = output<FeaturedTemplateResponse>();
spin(): void;
```

Oznake za testove i stil: `[data-rail]`, `[data-slide]` (pet okvira, srednji bez `aria-hidden`), `[data-thumb]`, `[data-prev]`, `[data-next]`, `[role=status]`.

- [ ] **Step 1:** Napiši testove. U `beforeEach` zamijeni `window.matchMedia` tako da `(prefers-reduced-motion: reduce)` vraća `matches: true`: tada je svaki pomak trenutan. Pomoćna funkcija `middle()` čita naziv iz srednjeg okvira.
  - S 8 putovanja: osam puta „sljedeće” vraća na prvo; „prethodno” s prvog daje zadnje; `ArrowLeft` na `[data-rail]` radi isto.
  - S 2 putovanja: tri puta „sljedeće” daje drugo, prvo, drugo, a oba susjedna okvira nisu prazna.
  - S 1 putovanjem: strelice su `disabled`, a vidi se samo jedan okvir.
  - Klik na sedmu sličicu pokaže sedmo putovanje i ona ima `aria-current="true"`.
  - Klik na susjedni okvir ga dovede u sredinu i ne šalje `opened`. Klik na srednji šalje `opened` s tim putovanjem i njegovim elementom.
  - `spin()` uz `Math.random` = 0 pokaže drugo putovanje i pošalje `activeChange`.
  - Razlog: uz `['NATURE', 'FOOD']` predložak s oba koristi `REASON.TWO`, s jednim `REASON.ONE`, s tri i dalje `REASON.TWO` s prva dva, bez zajedničkih nema oznake.
  - Samo gumb srednjeg okvira ima `tabindex` 0.
  - *Review Focus 5:* na trećem si putovanju, a `templates` se promijeni u dva druga: vidi se prvo od njih. Na `[]` komponenta ne crta ništa i ne baca grešku; povratak na 8 opet radi.
  - *Review Focus 4:* `imageUrl: null`, `estimatedBudget: null` i prazni `interests`: u tekstu nema `null`, `€` ni `BUDGET_ABOUT`, a slika je `.ph-image`.
  - Bez smanjenog kretanja: `pointerdown`, pomak veći od 6 px i `pointerup` na srednjem okviru ne šalje `opened`.
- [ ] **Step 2:** Pokreni test. Očekivano: pada, komponenta ne postoji.
- [ ] **Step 3:** Napiši komponentu.
  - Položaj drži `Spring(0, { restDistance: 0.0005, restSpeed: 0.005, bounceFrom: FLICK })`. Okvir za položaj `k` je `wrapIndex(k, FRAME_COUNT)`. Signal okvira mijenja se samo kad sredina prijeđe na drugu sliku; `transform` i prozirnost pišu se izravno u stil, izvan zone.
  - Geste po tablici „Slideshow” iz dizajna: `touch-action: pan-y`, prag 6 px, hvatanje pokazivača tek nakon praga, vodoravni `wheel` s `preventDefault` i stajanjem nakon 90 ms.
  - Pritisak dok se slika kreće brže od 80 px/s samo zaustavlja. Klik tipkovnicom (`event.detail === 0`) uvijek prolazi.
  - Trajanja opruge: strelice i puštanje 0,4 s, sličica 0,5 s, `spin()` 1,7 s.
  - Kad se promijeni popis putovanja, položaj se vraća na 0.
  - `[role=status]` dobiva `CAROUSEL.POSITION` 400 ms nakon zadnje promjene.
  - Klizač se ugasi u `onDestroy`: petlja, `ResizeObserver` i odgode.
  - Mjere: visina `clamp(340px, 54vh, 540px)`, do `sm` `clamp(380px, 58svh, 520px)`; širina najviše 1160 px; razmak 18 px, na mobitelu 12 px.
- [ ] **Step 4:** Pokreni test i build. Očekivano: oboje prolazi.
- [ ] **Step 5:** Commit: `feat: add an endless trip carousel`

---

### Task 6: Prozor putovanja

**Files:**
- Create: `src/app/features/explore/trip-panel/trip-panel.component.{ts,html,scss,spec.ts}`, `src/app/core/services/explore.service.spec.ts`, `src/app/core/services/public-trips.service.spec.ts`
- Modify: `src/app/core/services/explore.service.ts` (`loadTemplate`, `clearCurrentTemplate`), `src/app/core/services/public-trips.service.ts` (`loadPublicTrip`, `clearDetail`), `src/app/shared/directives/dialog.directive.spec.ts`

**Interfaces — Consumes:** `ExploreItem`, `startDateOptions`, `addDays`, `Spring`, `VelocityTracker`, `PluralPipe`. **Produces:**

```ts
selector: 'app-trip-panel'
readonly isOpen: Signal<boolean>;
open(item: ExploreItem, source: HTMLElement): void;
close(): void;
```

- [ ] **Step 1:** *Review Focus 1.* Napiši test u oba servisa: traži A, traži B, `expect(requestA.cancelled).toBeTrue()`, odgovori na B, trenutni detalj je B. U `ExploreService` još: traži A, pa predložak iz predmemorije. Zahtjev A je otkazan.
- [ ] **Step 2:** Pokreni oba. Očekivano: padaju, `cancelled` je `false`.
- [ ] **Step 3:** U oba servisa čuvaj `Subscription` detalja. Otkaži je na početku novog učitavanja i u metodi za čišćenje, kao `loadRequest` u `UserService`. Pokreni testove. Očekivano: prolaze.
- [ ] **Step 4:** Napiši testove prozora, uz `matchMedia` kao u zadatku 5. Svaki koji se tiče spremanja vrti se za obje vrste (`template`, `community`):
  - `open` odmah pokaže naziv, prije odgovora servera; nakon odgovora vide se svi dani s vremenom `HH:mm`. Greška pri učitavanju pokaže poruku i „Pokušaj ponovo”, koji šalje novi zahtjev.
  - „Kreni na ovo putovanje” pokaže datum; odabir `2027-06-21` za 4 dana pokaže povratak `2027-06-24`.
  - Prazan datum daje `DATE_REQUIRED`, jučerašnji `DATE_PAST`; nijedan ne šalje zahtjev.
  - Spremanje šalje samo `{ startDate }` na `/explore/styles/{style}/templates/{slug}/apply` ili `/trips/{id}/clone`. Nakon odgovora prozor je zatvoren, ide se na `/trips/{id}` i toast je `PANEL.SAVED`.
  - 409 s `code: 'OVERLAPPING_DATES'` daje `EXPLORE.APPLY.DATES_OVERLAP`, 404 `PANEL.ERROR_NOT_FOUND`, 400 `EXPLORE.APPLY.ERROR_VALIDATION`, 500 `PANEL.ERROR_GENERIC`. Prozor ostaje otvoren na datumu, a datum ostaje upisan.
  - *Review Focus 3:* dva klika na „Spremi putovanje” daju jedan zahtjev. Dok traje, Escape i gumb za zatvaranje ne zatvaraju prozor.
  - *Review Focus 2:* `fixture.destroy()` uz otvoren prozor vrati `document.body.style.overflow` na `''`.
  - Escape, klik na pozadinu i gumb zatvaraju; stranica se opet lista.
  - Tab sa zadnjeg elementa ide na prvi, Shift+Tab s prvog na zadnji.
- [ ] **Step 5:** U `dialog.directive.spec.ts` dodaj redak za `TripPanelComponent` (fokus dobiva sam prozor) i makni retke za `CloneTripDialogComponent` i `CommunityPreviewDialogComponent`. Pokreni testove. Očekivano: padaju, komponenta ne postoji.
- [ ] **Step 6:** Napiši komponentu.
  - Pozadina i prozor su `fixed` i na `z-50`, kao `.dialog-scrim`. Prozor ima `role="dialog"`, `aria-modal="true"` i `tabindex="-1"`. `appDialog` se ovdje ne koristi, jer sam vodi kretanje i fokus.
  - Dvije opruge: otvorenost 0–1 i pomak prema dolje u pikselima. Položaj, veličina i radijus su između `source.getBoundingClientRect()` i konačne veličine: 860 × 880 px najviše, na mobitelu puna širina i 12 px od vrha. `source` je skriven dok je prozor otvoren.
  - Povlačenje samo za sliku. Zatvara se kad pomak s pola zamaha prijeđe 30 % visine. Hvatanje tijekom zatvaranja vraća prozor.
  - Detalj se crta samo ako mu se `id` slaže s otvorenim putovanjem.
  - Za `community` nema budžeta; uvod je `PANEL.SHARED_BY`. Za `template` uvod je opis, ako postoji.
  - `BodyScrollLockService` se otključava u `close`, nakon spremanja i u `ngOnDestroy`, točno jednom.
  - Datum provjerava `dateNotInPast()`. Povratak je `addDays(start, durationDays - 1)` kroz `localizedDate:'fullDate'`.
- [ ] **Step 7:** Pokreni `--include='src/app/features/explore/trip-panel/**/*.spec.ts'`, `dialog.directive.spec.ts` i build. Očekivano: sve prolazi.
- [ ] **Step 8:** Commit: `feat: open and save a trip idea in one window`

---

### Task 7: Stranica, čišćenje i dokumentacija

**Files:**
- Modify: `src/app/features/explore-page/explore-page.component.{ts,html}`, `public/assets/i18n/{en,hr}.json`, `docs/explore-page.md`, `docs/community-trips.md`, `docs/dialogs.md`, `docs/explore-redesign.md`
- Create: `src/app/features/explore-page/explore-page.component.spec.ts`
- Delete: `src/app/features/explore/public-trip-card/`, `community-preview-dialog/`, `clone-trip-dialog/`

**Interfaces — Consumes:** `app-trip-carousel` (`templates`, `interests`, `opened`, `activeChange`, `spin()`), `app-trip-panel` (`open`), `orderForUser`, `filterTemplates`, `styleTint`.

- [ ] **Step 1:** Napiši testove stranice s 4 predloška (po jedan stil) i korisnikom s interesima `NATURE, FOOD` u `UserService`:
  - Pri otvaranju se traže predlošci i `/trips/public?page=0&size=12`. Prvo je putovanje s najviše zajedničkih interesa.
  - Klik na raspoloženje ostavi samo taj stil i postavi `aria-pressed="true"`. Drugi klik vrati sve.
  - *Review Focus 4:* za nepoznat `styleSlug` gumb piše `styleName`.
  - Pretraga koja ništa ne nađe pokaže `HERO.NO_RESULTS`; „Prikaži sva putovanja” isprazni polje i vrati sve.
  - Pretraga nakon 300 ms šalje `search` zajednici, jednom.
  - „Iznenadi me” uz uključeno raspoloženje ga poništi, pa tek onda zavrti (provjeri špijunom na `spin`).
  - Od 5 putovanja zajednice vide se 3. „Prikaži sva” pokaže 5 i promijeni adresu u `/explore/community`; „Prikaži manje” vrati 3 i `/explore`.
  - Ruta s `data: { tab: 'COMMUNITY' }` odmah pokaže svih 5.
  - Tijekom pretrage zajednica pokazuje sve rezultate, bez gumba „Prikaži sva”.
  - Klik na putovanje zajednice zove `open({ kind: 'community', … })` sa slikom kartice.
  - Greška predložaka ne skriva zajednicu, i obrnuto. Svaka ima svoj „Pokušaj ponovo”.
- [ ] **Step 2:** Pokreni test. Očekivano: pada na starom izgledu.
- [ ] **Step 3:** Prepiši stranicu prema tablici „Raspored” iz dizajna.
  - Omot od ruba do ruba. Sadržaj je u `max-w-7xl`, slideshow ide punom širinom.
  - Boja pozadine je sloj od 30 % `styleTint(active.styleSlug)` koji se gubi prema dnu, s prijelazom od 0,7 s.
  - `app-trip-panel` je zadnji element na stranici, izvan svih omota.
  - „Iznenadi me” poništava filtre ako je ostalo manje od 4 putovanja, a `spin()` zove u `afterNextRender`, kad slideshow već ima novi popis.
  - Kartica zajednice: slika, naziv, „3 dana · 4 putnika · Lucija P.” kroz `plural`.
  - Dok se učitava, skeleton ima oblik slideshowa.
- [ ] **Step 4:** Obriši tri mape. Obriši ključeve koje više nitko ne koristi: `EXPLORE.PAGE`, `RESULTS`, `FILTER`, `TEMPLATES`, `SEARCH_PLACEHOLDER`, `COMING_SOON`, te iz `COMMUNITY` `TAB`, `HEADING`, `SUBTITLE`, `MEMBER_COUNT`, `BY_OWNER`, `CLONE_BUTTON` i `CLONE`. Prije brisanja svakoga provjeri `grep -rn "EXPLORE.<ključ>" src/app`.
- [ ] **Step 5:** Pokreni cijeli skup testova, build i usporedbu ključeva iz zadatka 4. Očekivano: sve prolazi, ključevi `set()`.
- [ ] **Step 6:** Ažuriraj dokumentaciju. `explore-page.md` opisuje novu stranicu umjesto stare faze. U `community-trips.md` dijelovi 3.4–3.7 upućuju na nju. U `dialogs.md` broj je 19, uz bilješku zašto `trip-panel` nema `appDialog`. U `explore-redesign.md` status je „izvedeno”.
- [ ] **Step 7:** Provjeri uživo s lokalnim backendom (`./gradlew bootRun`, profil `dev`) i `npm start`. Portovi 8080 i 4200 moraju biti slobodni: ako na njima rade Docker kontejneri, zaustavlja ih Mislav. Prođi:
  1. 1440, 768 i 390 px, na oba jezika, bez vodoravnog listanja stranice.
  2. Krug mišem, touchpadom, strelicama i sličicama; hvatanje usred „Iznenadi me”.
  3. Otvaranje, prekid zatvaranja, spremanje predloška i putovanja zajednice, zauzeti datumi.
  4. Smanjeno kretanje i samo tipkovnica.
  5. Početna stranica: predložak se otvara i primjenjuje kao prije.
- [ ] **Step 8:** Commit: `feat: redesign explore around an endless slideshow`

---

## Nakon zadataka

1. `reviewer` pregleda cijelu granu.
2. Mislav isproba geste na pravom mobitelu. Testovi i Chrome to ne mogu potvrditi.
3. Merge u `feature/redesign` samo uz Mislavovo dopuštenje.
