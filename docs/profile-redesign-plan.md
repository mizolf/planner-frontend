# Redizajn profila: plan izvedbe

> Izvedeno 22. 12. 2026. Gdje se plan i kod razlikuju, vrijedi `profile-redesign.md`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Korisnik na profilu mijenja ime i interese te vidi posjećena mjesta na popisu i karti.

**Architecture:** Backend dobiva jedan endpoint za ime. Na front-endu čista funkcija iz `GET /trips` slaže posjećena mjesta. Stranica drži odabrano mjesto, a ime, interesi, popis i karta zasebne su komponente.

**Tech Stack:** Spring Boot 4.0 / Java 21, JUnit 5. Angular 18 (standalone, signali), Tailwind 3.4, ngx-translate 17, Leaflet 1.9, Karma + Jasmine. Bez novih paketa.

**Spec:** [profile-redesign.md](profile-redesign.md). Izgled: prototip naveden u njemu.

## Global Constraints

- Svaki tekst je ključ u `en.json` i `hr.json`. Datumi idu kroz `localizedDateRange`, oblici riječi kroz `plural`.
- Tekstovi ne pretpostavljaju spol.
- Veličine: sadržaj najviše 960 px, ime 26 px (mobitel 22), naslovi kartica 17, tekst 14 do 15, sitni tekst 13, avatar 60 (mobitel 52), oznake interesa 32, karta 360 (ispod 900 px: 300, ispod 560 px: 250). Gumbi 36 px, ispod `md` barem 44 px.
- Uz `prefers-reduced-motion` nema pomicanja karte ni prijelaza.
- Nijedan omotač na stranici nema `transform`, `filter` ni `z-index`.
- Nema migracije baze. Nikad `docker compose up`. `.env` se ne čita.
- Commit tek uz Mislavovo dopuštenje. Zato koraka „Commit” nema.
- Grane: backend `feature/profile-name` iz `develop`, front-end `feature/profile-redesign` iz `feature/redesign`.
- Naredbe za front-end: test `npx ng test --watch=false --browsers=ChromeHeadless`, build `npx ng build --configuration development`. Backend: `./gradlew test --tests '<klasa>'`.

## Review Focus

1. Ime od samih razmaka, npr. `"   "` ili `" A "`: odbija se s porukom, ništa se ne sprema (zadaci 1 i 4).
2. Dvostruki klik na „Spremi” ili spremanje imena i interesa odjednom: u tijeku je najviše jedan zahtjev (zadatak 4).
3. Putovanje ima samo jednu koordinatu ili koordinatu 0: samo jedna znači „bez točke”, a 0 je valjana (zadatak 2).
4. Odabrano mjesto nestane nakon osvježavanja putovanja: karta pokaže sve i nema gumba „Prikaži sve” (zadatak 5).
5. Naziv mjesta sadrži HTML, npr. `<img src=x>`: na karti piše kao tekst (zadatak 7).

---

### Task 1: Backend, promjena imena

**Files** (u `planner-backend/`, paket `com.mcesnik.planner_backend`):
- Create: `DTO/UpdateNameDTO.java`, testovi `DTO/UpdateNameDTOTest.java` i `service/UserServiceTest.java`
- Modify: `service/UserService.java`, `controller/UserController.java`, `docs/profile-settings.md`, `README.md`

**Interfaces — Produces:** `PUT /users/me/name`, tijelo `{ "fullName": string }` → `200 UserResponse`, ili `400` s `fieldErrors.fullName`.

- [ ] **Step 1: Test za DTO**, s `Validation.buildDefaultValidatorFactory().getValidator()`:

| `setFullName` | `getFullName()` | Greške |
|---|---|---|
| `"  Ana Kovač "` | `"Ana Kovač"` | 0 |
| `null`, `""`, `"   "`, `" A "` | | barem 1 |
| 100 znakova | | 0 |
| 101 znak | | 1 |

- [ ] **Step 2: Test za servis**, s Mockito `UserRepository`. Zahtjev nosi korisnika `stale` (id 1, bez interesa), a `findById(1L)` vraća `stored` (id 1, interes `FOOD`):

```java
UserResponse response = service.updateName(stale, "Ana Kovač");
assertEquals("Ana Kovač", stored.getFullName());
assertEquals("Ana Kovač", response.getFullName());
assertEquals(Set.of(Interest.FOOD), response.getPreferredInterests());
verify(userRepository, never()).save(stale);
```

- [ ] **Step 3: Pokreni oba testa.** Očekivano: ne prolaze, jer klasa i metoda ne postoje.
- [ ] **Step 4: Implementiraj.**
  - `UpdateNameDTO`: `@NotBlank(message = "Full name is required")`, `@Size(min = 2, max = 100, message = "Full name must be between 2 and 100 characters")`. Setter je ručno napisan i radi `strip()`, jer provjera dolazi nakon njega.
  - `@Transactional public UserResponse updateName(User user, String fullName)`: učita korisnika po id-u, inače `ResourceNotFoundException("User not found")`, i mijenja samo ime.
  - `@PutMapping("/me/name") ResponseEntity<UserResponse> updateName(@Valid @RequestBody UpdateNameDTO dto)`.
- [ ] **Step 5: Pokreni oba testa i `./gradlew compileJava`.** Očekivano: PASS.
- [ ] **Step 6: Dopuni `docs/profile-settings.md`:** endpoint, pravila i napomena da stari zapisi aktivnosti čuvaju staro ime. U tablici API-ja u `README.md` retku `/users` dodaj promjenu imena.

### Task 2: Posjećena mjesta

**Files:** Create `src/app/shared/utils/visited-places.ts` i `visited-places.spec.ts`.

**Interfaces — Produces:**

```ts
export interface VisitedPlace {
  /** `destination` bez razmaka na rubovima, malim slovima. */
  key: string;
  name: string;
  position: [lat: number, lng: number] | null;
  /** Od najnovijeg. */
  trips: TripResponse[];
}
export function visitedPlaces(trips: TripResponse[]): VisitedPlace[];
export function visitedDays(places: VisitedPlace[]): number;
```

- [ ] **Step 1: Napiši testove:**
  - samo `COMPLETED` ulazi, a prazan niz daje `[]` i 0 dana
  - `'Rim, Italija'` i `' rim, italija '` jedno su mjesto s dva putovanja, novije prvo, naziv `'Rim'`
  - `'Pariz, Francuska'` i `'Pariz, SAD'` dva su mjesta s punim nazivima
  - mjesta su poredana po najnovijem `endDate`
  - `position` je od najnovijeg putovanja koje ima obje koordinate, i kad još novije nema nijednu
  - `{ latitude: 45, longitude: null }` daje `null`, a `{ latitude: 0, longitude: 0 }` daje `[0, 0]`
  - dani: `2026-05-08` do `2026-05-10` je 3, isti dan je 1, `2026-03-28` do `2026-03-30` (pomak sata) je 3
- [ ] **Step 2: Pokreni testove.** Očekivano: ne prolaze, jer modula nema.
- [ ] **Step 3: Implementiraj.** Redoslijed daje postojeći `groupTrips(trips).completed`, a trajanje `daysUntil(endDate, parseLocalDate(startDate)) + 1`.
- [ ] **Step 4: Pokreni testove.** Očekivano: PASS.

### Task 3: Zajednički dijelovi: servis, inicijali, gumbi za interese

**Files:**
- Modify: `core/models/user.model.ts`, `core/services/user.service.ts`, `shared/components/navbar/profile-menu.component.ts` i `.spec.ts`, `shared/components/interest-chips/interest-chips.component.{ts,html}`, `core/models/trip.model.ts`
- Create: `core/services/user.service.spec.ts`, `shared/components/interest-chips/interest-chips.component.spec.ts`

**Interfaces — Produces:**

```ts
export interface UpdateNameRequest { fullName: string }                 // user.model.ts
updateName(req: UpdateNameRequest): Observable<User>                    // UserService, osvježi currentUser
export const INTERESTS: Interest[]                                      // trip.model.ts, današnji redoslijed iz ALL_INTERESTS
export const INTEREST_ICONS: Record<Interest, string>                   // trip.model.ts, uz CATEGORY_ICONS
```

Ikone: `CULTURE` theater_comedy, `FOOD` restaurant, `ADVENTURE` hiking, `NATURE` forest, `NIGHTLIFE` nightlife, `SHOPPING` shopping_bag, `RELAXATION` spa, `HISTORY` account_balance.

- [ ] **Step 1: Napiši testove:**
  - `updateName({ fullName: 'Ana' })` šalje `PUT ${apiUrl}/users/me/name`, a nakon odgovora `currentUser()` je odgovor
  - izbornik za „Ana Marija Horvat” prikazuje `AH` (postojeće očekivanje je `AM`)
  - gumb za interes ima `aria-pressed="true"` samo kad je odabran, a klik mijenja vrijednost kontrole
- [ ] **Step 2: Pokreni testove.** Očekivano: ta tri ne prolaze.
- [ ] **Step 3: Implementiraj.** Izbornik koristi `initialsOf()`. Gumbi za interese dobivaju ikonu lijevo i kvačicu desno (obje `aria-hidden`), visinu 42 px i ispod `md` 44 px, 2 stupca i od `sm` 4. Grupa ima `role="group"` i naziv iz `label`.
- [ ] **Step 4: Pokreni testove i build.** Očekivano: PASS.

### Task 4: Uređivanje imena i interesa

**Files:**
- Create: `features/profile-page/profile-name/profile-name.component.{ts,html,spec.ts}`, `features/profile-page/profile-interests/profile-interests.component.{ts,html,spec.ts}`, `shared/validators/name.validators.ts` i `.spec.ts`
- Modify: `en.json`, `hr.json`

**Interfaces**
- Consumes: `UserService.updateName`, `updatePreferences`, `INTERESTS`, `INTEREST_ICONS`, `InterestChipsComponent`.
- Produces:

```ts
export function trimmedLength(min: number, max: number): ValidatorFn; // { required } | { minlength } | { maxlength } | null
// <app-profile-name [(busy)]="saving" />  i  <app-profile-interests [(busy)]="saving" />
readonly busy = model(false); // zajednički: true dok se bilo koji od dva dijela sprema
```

Novi ključevi pod `PROFILE`:

| Ključ | HR | EN |
|---|---|---|
| `EDIT`, `SAVE`, `CANCEL` | Uredi, Spremi, Odustani | Edit, Save, Cancel |
| `NAME.EDIT` | Uredi ime | Edit name |
| `NAME.LABEL` | Ime i prezime | Full name |
| `NAME.REQUIRED` | Upiši ime i prezime. | Enter your full name. |
| `NAME.TOO_SHORT` | Ime mora imati najmanje 2 znaka. | The name needs at least 2 characters. |
| `NAME.TOO_LONG` | Ime može imati najviše 100 znakova. | The name can have at most 100 characters. |
| `NAME.SUCCESS` | Ime je spremljeno. | Name saved. |
| `NAME.ERROR` | Spremanje imena nije uspjelo. Pokušaj ponovo. | The name could not be saved. Try again. |
| `INTERESTS.TITLE` | Što voliš | What you like |
| `INTERESTS.EDIT` | Uredi što voliš | Edit what you like |
| `INTERESTS.QUESTION` | Što voliš na putovanju? | What do you like when you travel? |
| `INTERESTS.HINT` | Odaberi koliko god želiš. | Choose as many as you want. |
| `INTERESTS.WHY` | Prema ovome ti preporučujemo putovanja na početnoj i u Istraži. | We use this to recommend trips on the home page and in Explore. |
| `INTERESTS.EMPTY` | Još nema odabranih interesa. Odaberi ih i preporuke će ti bolje odgovarati. | No interests chosen yet. Choose some to get better recommendations. |
| `INTERESTS.CHOOSE` | Odaberi interese | Choose interests |
| `INTERESTS.SUCCESS` | Interesi su spremljeni. | Interests saved. |
| `INTERESTS.ERROR` | Spremanje interesa nije uspjelo. Pokušaj ponovo. | The interests could not be saved. Try again. |

- [ ] **Step 1: Test za `trimmedLength(2, 100)`:** `''` i `'   '` → `required`, `' A '` → `minlength`, 101 znak → `maxlength`, `' Ana '` → `null`.
- [ ] **Step 2: Testovi za ime:**
  - klik na olovku pokaže polje s trenutnim imenom, označenim i u fokusu
  - `'   '` i spremanje: poruka `PROFILE.NAME.REQUIRED`, `aria-invalid="true"`, nijedan zahtjev
  - `' Ana Horvat '` šalje `{ fullName: 'Ana Horvat' }`, zatvara polje i vraća fokus na olovku
  - dva slanja obrasca prije odgovora: jedan zahtjev
  - odgovor 500: polje ostaje otvoreno s unosom, vidi se `PROFILE.NAME.ERROR`, `busy()` je `false`
  - Escape i „Odustani”: staro ime, fokus na olovci, nijedan zahtjev
  - `busy = true` izvana: „Spremi” je isključen, a unos ostaje
- [ ] **Step 3: Testovi za interese:**
  - prikaz ide redom iz `INTERESTS`, neovisno o redu s backenda
  - „Uredi”, promjena, „Odustani”: stari izbor, nijedan zahtjev, a ponovno „Uredi” kreće od spremljenog
  - spremanje šalje `{ interests: [...] }`, i prazan niz, pa vraća fokus na „Uredi” ili „Odaberi interese”
  - odgovor 500: izbor ostaje, vidi se `PROFILE.INTERESTS.ERROR`
  - bez interesa: vidi se `PROFILE.INTERESTS.CHOOSE`
- [ ] **Step 4: Pokreni testove.** Očekivano: ne prolaze.
- [ ] **Step 5: Implementiraj.** Uspjeh javlja `ToastService`. Greška servera je `.error-banner` iznad gumba, greška polja `.field-error`. „Odustani” je isključen samo dok se sprema taj dio. Fokus se postavlja u `afterNextRender`, jer gumb tek treba nastati. Ime je `h1`, a interesi `h2`.
- [ ] **Step 6: Pokreni testove i build.** Očekivano: PASS.

### Task 5: Nova stranica s popisom i brojkama

**Files:**
- Create: `features/profile-page/visited-list/visited-list.component.{ts,html,spec.ts}`, `features/profile-page/profile-page.component.spec.ts`
- Modify: `features/profile-page/profile-page.component.{ts,html}`, `features/activity-feed/activity-feed.component.{ts,html}`, `features/notifications/notifications-window.component.html`, `en.json`, `hr.json`
- Delete: `features/trips/trip-card/`, `docs/activity-feed-full-height.md`

**Interfaces**
- Consumes: `visitedPlaces`, `visitedDays`, `VisitedPlace`, obje komponente iz zadatka 4.
- Produces:

```ts
// VisitedListComponent, <app-visited-list>
readonly places = input.required<VisitedPlace[]>();
readonly selectedKey = input<string | null>(null);
readonly toggled = output<string>();
reveal(key: string): void; // pokaže otvoreno mjesto nakon klika na karti

// ProfilePageComponent
readonly places: Signal<VisitedPlace[]>;
readonly selectedKey: Signal<string | null>; // null i kad odabranog mjesta više nema
toggle(key: string): void;                   // isto mjesto drugi put poništava odabir
```

Novi ključevi pod `PROFILE.VISITED`:

| Ključ | HR | EN |
|---|---|---|
| `TITLE` | Posjećena mjesta | Places visited |
| `TRIPS.ONE/FEW/OTHER` | putovanje, putovanja, putovanja | trip, trips, trips |
| `PLACES.ONE/FEW/OTHER` | mjesto, mjesta, mjesta | place, places, places |
| `DAYS.ONE/FEW/OTHER` | dan, dana, dana | day, days, days |
| `NO_POINT` | Putovanje nema točku na karti. | This trip has no point on the map. |
| `EMPTY_TITLE` | Karta čeka prvo putovanje | The map is waiting for your first trip |
| `EMPTY_TEXT` | Kad putovanje završi, mjesto se samo pojavi ovdje. | When a trip ends, the place appears here by itself. |
| `EMPTY_CTA` | Planiraj putovanje | Plan a trip |

- [ ] **Step 1: Testovi za popis:**
  - jedno putovanje pokazuje datume, više njih broj i `PROFILE.VISITED.TRIPS`
  - klik emitira `key`. Otvoreno mjesto ima `aria-expanded="true"` i veze na `/trips/{id}`
  - `NO_POINT` se vidi samo uz otvoreno mjesto bez koordinata, i samo ako barem jedno drugo mjesto ima koordinate
- [ ] **Step 2: Testovi za stranicu:**
  - dok se putovanja učitavaju: skeleton, a ime i interesi su vidljivi
  - `GET /trips` 500: poruka i „Pokušaj ponovo” koji šalje novi zahtjev, ime i interesi ostaju
  - bez putovanja: `EMPTY_TITLE`, `EMPTY_TEXT` i veza na `/home`, bez brojki
  - samo `UPCOMING`: `EMPTY_TEXT` i veza na `/my-trips`, bez `EMPTY_TITLE` i bez brojki
  - dva putovanja u Rim (4 i 4 dana) i jedno u Prag (3 dana): brojke 3, 2 i 11
  - `toggle(key)` dvaput: `selectedKey()` je `null`
  - odabrano mjesto nestane iz `TripService.trips`: `selectedKey()` je `null`
- [ ] **Step 3: Pokreni testove.** Očekivano: ne prolaze.
- [ ] **Step 4: Implementiraj.** Od 900 px (`min-[900px]:`) popis je širok 280 px i lista se u najviše 360 px. Lijevi stupac za kartu dodaje zadatak 7, dotad je popis preko cijele širine.
  - `reveal()` od 900 px mijenja samo `scrollTop` popisa. Ispod toga zove `scrollIntoView({ block: 'nearest' })`, uz `scroll-margin-bottom` od 110 px zbog donje navigacije.
- [ ] **Step 5: Ukloni staro.** Obriši `trip-card/`, ulaz `scrolls` i njegovu granu u predlošku, te ključeve `PROFILE.STATS`, `TRAVEL_STYLE`, `TRAVEL_STYLE_EMPTY`, `RECENT_TRIPS` i `EMPTY`. Pretragom provjeri da ih nitko ne koristi, kao ni ključeve koje je koristio samo `trip-card`.
- [ ] **Step 6: Pokreni testove i build.** Očekivano: PASS.

### Task 6: Postavke bez interesa

**Files:** Modify `features/settings-page/settings-page.component.{ts,html}`, `features/explore/recommended-trips/recommended-trips.component.html`, `en.json`, `hr.json`. Create `features/settings-page/settings-page.component.spec.ts`.

- [ ] **Step 1: Napiši testove:** stranica nema `app-interest-chips`, a ima obrazac za lozinku i gumb za brisanje računa. `RecommendedTripsComponent` bez interesa vodi na `/profile`.
- [ ] **Step 2: Pokreni testove.** Očekivano: ne prolaze.
- [ ] **Step 3: Implementiraj.**
  - Ukloni karticu i kod za interese te `SETTINGS.PREFERENCES`.
  - `SETTINGS.SUBTITLE`: „Lozinka i brisanje računa.” / „Password and account deletion.”
  - Razmak prije brisanja računa je 28 px veći od razmaka među karticama.
  - Obje veze `/settings` u `recommended-trips.component.html` postaju `/profile`.
- [ ] **Step 4: Pokreni testove i build.** Očekivano: PASS.

### Task 7: Karta

Može se izostaviti ako test s korisnicima pokaže da karta ne pomaže. Zadaci 1 do 6 rade bez nje.

**Files:**
- Create: `features/profile-page/visited-map/visited-map.component.{ts,html,spec.ts}`
- Modify: `features/profile-page/profile-page.component.{html,spec.ts}`, `src/styles/_components.scss`, `en.json`, `hr.json` (i `PRIVACY.S4_ITEM2`)

**Interfaces**
- Consumes: `VisitedPlace`, `toggle`, `VisitedListComponent.reveal`, `addBaseLayer(map, signal)` iz `trip-map-base-layer.ts`.
- Produces:

```ts
// VisitedMapComponent, <app-visited-map>
readonly places = input.required<VisitedPlace[]>(); // mjesta bez position preskače
readonly selectedKey = input<string | null>(null);
readonly toggled = output<string>();
readonly cleared = output<void>(); // „Prikaži sve”
```

- [ ] **Step 1: Napiši testove**, s lažnim pločicama kao u `trip-overview-map.component.spec.ts`:
  - broj točaka jednak je broju mjesta s koordinatama, a broj piše samo uz više putovanja
  - naziv `'<img src=x>'` piše kao tekst i u točki nema elementa `img`
  - klik na točku emitira `key`
  - odabrana točka ima `is-selected`, a karta je na njoj sa zoomom najviše 6
  - jedno mjesto na karti: zoom najviše 6
  - „Prikaži sve” se vidi uz odabrano mjesto s koordinatama ili nakon povlačenja. Klik emitira `cleared` i vraća početni kadar
  - odabrano mjesto bez koordinata: početni kadar, bez gumba „Prikaži sve”
  - novi odabir tijekom zooma: nakon `zoomend` karta je na zadnjem odabranom mjestu
- [ ] **Step 2: Pokreni testove.** Očekivano: ne prolaze.
- [ ] **Step 3: Implementiraj** po uzoru na `TripOverviewMapComponent`: iste postavke Leafleta, `moved`, `zoomend`, `ResizeObserver` i gašenje.
  - Točka je `L.divIcon` od 44 × 44 px, a `html` je DOM element. Klase su `.place-pin`, `.place-pin-dot` (22 px) i `.place-pin-name`. Odabrana je `#203044` i 1,25 puta veća.
  - Gumbi + i − koriste `TRIPS.DETAIL.MAP.ZOOM_IN` i `ZOOM_OUT`. Novi ključ `PROFILE.VISITED.SHOW_ALL`: „Prikaži sve” / „Show all”.
  - Nakon „Prikaži sve” fokus ide na gumb +, jer gumb nestaje.
- [ ] **Step 4: Spoji sa stranicom.** Karta je u `@defer`, s praznim blokom iste visine dok se učitava. Klik na točku zove `toggle(key)`, a ako je mjesto otvoreno i `reveal(key)`. Ako nijedno mjesto nema koordinate, karte nema i popis je preko cijele širine. Dodaj test za to.
- [ ] **Step 5: Dopuni `PRIVACY.S4_ITEM2`:** „pri prikazu karte putovanja ili karte na profilu…” / „when a trip map or the map on your profile is shown…”. Ostatak rečenice ostaje.
- [ ] **Step 6: Pokreni testove i build.** Očekivano: PASS. Leaflet nije u početnom paketu.

### Task 8: Dokumentacija i završna provjera

**Files:** Modify u `docs/`: `profile-redesign.md`, `profile-settings.md`, `my-trips-page.md`, `trip-image-upload.md`, `onboarding-interests.md`, `notifications.md`, `trip-map.md`.

- [ ] **Step 1: Uskladi dokumentaciju.**
  - `profile-redesign.md`: status „izvedeno” i datum.
  - `profile-settings.md`: na vrhu napomena da su interesi sada na profilu, s vezom na `profile-redesign.md`.
  - `my-trips-page.md`, `trip-image-upload.md`, `notifications.md`: ukloni spomen kartice i popisa aktivnosti na profilu.
  - `onboarding-interests.md`: interesi se kasnije mijenjaju na profilu, a gumbi imaju ikone.
  - `trip-map.md`: podlogu koristi i `VisitedMapComponent`.
- [ ] **Step 2: Pokreni sve testove i build** u oba projekta. `PlannerBackendApplicationTests` treba lokalni PostgreSQL. Ako nije pokrenut, to napiši u izvještaj.
- [ ] **Step 3: Provjeri u pregledniku** s lokalnim backendom, na 1280 × 800 i 375 × 812, na oba jezika:
  - promjena imena vidi se odmah u izborniku i u pozdravu na početnoj
  - promjena interesa, pa preporuke na početnoj
  - karta, popis, „Prikaži sve” i jedan prst koji lista stranicu
  - cijeli profil samo tipkovnicom
  - ime od 100 znakova ne širi stranicu
  - gumbi za interese na uvodu i u dijalozima za novo putovanje i uređivanje
- [ ] **Step 4: Pregled agentom `reviewer`** za oba projekta. Zatim predloži commit poruke i pitaj Mislava.
