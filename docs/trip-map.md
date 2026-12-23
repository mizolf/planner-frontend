# Trip Map — Leaflet karta u Trip Details

## Cilj
Na stranici detalja putovanja prikazati interaktivnu Leaflet kartu za
**trenutno odabrani dan**. Svaka aktivnost koja ima koordinate dobiva **numerirani
pin**, pinovi su spojeni neutralnom linijom rute (redom po `startTime`), a lista aktivnosti
i karta su dvosmjerno sinkronizirane.

Koordinate već postoje (Photon autocomplete) na `ActivityResponse` i `TripDetailResponse`,
pa **nema promjena na backendu**.

## Odluke
| Tema | Odluka |
|------|--------|
| Opseg karte | Samo odabrani dan, sinkronizirano s postojećim day pickerom |
| Redoslijed | Lista već prikazuje aktivnosti po `startTime`; karta isto sortira → pinovi i redovi se slažu (listu NE re-sortiramo) |
| Boja pina | Svi pinovi su u primarnoj boji, odabrani je taman i veći (`.trip-pin` u `_components.scss`). Razlikuje ih broj |
| Legenda | Broj pina piše i uz aktivnost u listi; obje strane ga uzimaju iz `trip-pins.ts` |
| Linija rute | Jedna neutralna boja (`#68788f`), dashed, `weight 3`, opacity ~0.6 |
| Interakcija | Dvosmjerna, preko jednog stanja `selectedActivityId`: otvorena aktivnost u listi = istaknut pin s popupom |
| Markeri | Custom HTML `DivIcon` (numerirani krug), bez Leaflet slika |
| Podloga karte | OpenFreeMap, stil Positron (vektorska); rezerva su posivljene OpenStreetMap pločice. Vidi „Podloga karte” |
| Map init | `afterNextRender` (Angular 18) — element zajamčeno postoji, nema init race |

## Brojevi pinova — `trip-pins.ts`
- `locatedActivities(activities)`: aktivnosti s koordinatama, po `startTime` (bez vremena idu na kraj).
- `pinNumbers(activities)`: broj pina po id-u aktivnosti. Koriste ga karta i lista, pa se brojevi
  uvijek poklapaju.

## Komponenta: `TripMapComponent`
Lokacija: `src/app/features/trips/trip-detail/trip-map.component.ts` (+ `.html`).
Standalone, signali, Tailwind, ngx-translate — kao i ostale komponente u feature-u.

### API
```
// Inputs
day              = input<TripDayResponse | null>(null)
centerLat        = input<number | null>(null)   // destinacija putovanja, fallback centar
centerLng        = input<number | null>(null)
selectedActivityId = input<number | null>(null)
leftInset          = input(0)                   // širina (px) koju lijevo pokriva panel s planom
bottomInset        = input(0)                   // visina (px) koju dolje pokriva panel na mobitelu
showPopups         = input(true)                // false ispod lg: detalji su već u listi, a karta je mala

// Output
selectActivity = output<number>()   // emitira id aktivnosti kad se klikne pin
```

### Template
- `<div class="relative z-0">` wrapper → vlastiti stacking context drži Leaflet z-index
  (paneovi/kontrole) ispod stranica/dijaloga (`z-50`).
- `#mapEl` uvijek puni cijeli ekran ispod navigacije. Ima vlastiti `z-0`, inače Leafletovi paneovi
  (z-index 200+) prekriju napomene.
- Napomene su male oznake: od `lg` pri dnu, ispod `lg` gore lijevo, da ne prekriju pinove.
  - `MAP.NO_LOCATIONS`: odabrani dan nema **nijednu** aktivnost s koordinatama. Putovanje bez dana
    nema ovu napomenu.
  - `MAP.HIDDEN_COUNT`: broj aktivnosti bez lokacije, samo kad ih ima.
- Oznaka autora karte mora uvijek biti vidljiva. Stranica zato postavlja `--map-covered` (visinu
  panela), a pravilo u `_components.scss` podigne oznaku iznad njega.
- Zoom gumbi su gore desno, jer lijevu stranu pokriva panel.

### Lifecycle
- `afterNextRender` (konstruktor): `L.map(mapEl, { maxZoom: 19 })`, `renderDay()` (postavlja prvi
  prikaz, bez kojeg se podloga ne može dodati), `addBaseLayer(map, signal)`, pa jednom
  `setTimeout(() => map.invalidateSize())` (veličinu određuje samo CSS).
- `effect()` (konstruktor): čita `day()` i `leftInset()` → guard `if (!map) return;`, inače `renderDay()`.
  **Bez pisanja signala u effectu** (izbjegava NG0600) — samo imperativni Leaflet pozivi.
- `effect()`: čita `selectedActivityId()` → istakne pin i pokaže ga (`showPin`). S popupom Leaflet
  sam pomakne kartu (`popupPadding`), a bez njega to radi `panInside` (`pinPadding`). Karta se
  pomakne samo ako pin nije vidljiv. Bez odabira zatvori popup.
- `renderDay()` čita `selectedActivityId` kroz `untracked()`, inače bi svaki odabir ponovno
  nacrtao dan i vratio kartu na početni kadar.
- `effect()`: čita `bottomInset()`. Kad se panel na mobitelu pomakne, karta ponovno namjesti kadar,
  ali **samo ako je korisnik još nije dirao** (`viewTaken`). Odabir drugog dana to poništi.
- `ngOnDestroy`: `destroyed.abort()` (podloga više ne dira kartu), pa `map.remove()`.

### `renderDay()`
1. Filtriraj `day()?.activities` na one s oba `latitude` i `longitude` (computed `located()`).
2. Sortiraj po `startTime` (null na kraj).
3. Ukloni prethodne markere (`Map<id, L.Marker>`) + polyline.
4. Za svaku (index `i`): `L.marker` s custom `L.divIcon` — klasa `trip-pin`, broj `i+1`.
   `bindPopup` se gradi kao **DOM element s `textContent`** (sigurno od HTML injectiona iz
   korisničkih naziva): naziv, `formatTime(start[-end])`, kategorija preko
   `TranslateService.instant('TRIPS.CATEGORIES.' + (cat ?? 'NONE'))`, lokacija.
   `marker.on('click')` → `selectActivity.emit(activity.id)`.
5. Ako ≥2 aktivnosti: `L.polyline` (neutralna boja `#68788f`, `weight: 3`, dashed, opacity ~0.6).
6. Kadar (`trip-map-view.ts`): `frameDay` smjesti sve pinove u dio karte koji plan ne pokriva
   (zoom najviše 16, za 1 pin najviše 14). Bez pinova `frameDestination` pokaže odredište (zoom 11),
   a bez odredišta ostaje svjetski prikaz.

> Napomena: `.instant()` je snapshot — popup se neće prevesti na promjenu jezika dok je otvoren.
> Prihvatljivo jer su popupi prolazni.

## Pregledna karta: `TripOverviewMapComponent`
Lokacija: `src/app/features/trips/trip-detail/trip-overview-map.component.ts`. Karta cijelog
putovanja za početnu stranicu. `TripMapComponent` je za jedan dan i za rad s kartom, zato su odvojene.
Koristi je `NextTripComponent` (vidi `dashboard.md`), unutar `@defer` bloka.

```
days      = input<TripDayResponse[]>([])
centerLat = input<number | null>(null)   // destinacija, dok nema pinova
centerLng = input<number | null>(null)
focusDate = input<string | null>(null)   // yyyy-MM-dd odabranog dana; null = cijelo putovanje
leftInset = input(0)                     // širina (px) koju lijevo pokriva kartica
```

- **Cijelo putovanje:** sve aktivnosti s koordinatama su točke (`L.circleMarker`). Tanka isprekidana
  linija spaja točke istog dana po `startTime`. Linija nikad ne spaja dva dana. Nema brojeva ni popupa.
- **Odabrani dan:** karta se približi na njegove aktivnosti. One dobiju numerirane pinove i liniju kao
  na ekranu putovanja (`buildPinIcon`, `ROUTE_LINE` iz `trip-map-view.ts`). Ostali dani su sive točke
  bez linija. Dan bez pinova ne mijenja kadar. Pomak je animiran, osim uz `prefers-reduced-motion`.
- **Više zapisa na isti datum:** svaki ima svoju liniju i brojeve od 1, kao na ekranu putovanja.
- **Kadar:** iste funkcije kao na ekranu putovanja (`frameDay`, `frameDestination`), inače bez animacije.
  Bez pinova pokaže odredište, a bez odredišta svijet. `CONTROLS_SPACE` čuva mjesto za gumbe desno.
- **Kretanje:** miš povlači kartu, dva prsta je pomiču i zumiraju, a gumbi + i − zumiraju oko sredine
  vidljivog dijela. Kotačić i jedan prst listaju stranicu. Povlačenje je zato uključeno samo uz
  `(pointer: fine)`: inače Leaflet postavi `touch-action: none` i stranica se ne lista.
- **`moved`:** true nakon što korisnik pomakne kartu. Tada se pojavi gumb za povratak, a promjena
  veličine više ne mijenja kadar. Odabir dana i novi podaci to ponište.
- **Brza promjena dana:** Leaflet zanemari novi prikaz dok traje zoom. Zato se kadar ponovno postavi
  na `zoomend`, ako korisnik nije pomaknuo kartu.
- **Tipkovnica:** karta i pinovi nisu na putu tipke Tab, a gumbi jesu.
- **Veličina:** određuje je roditelj (npr. `class="block absolute inset-0"`). `ResizeObserver` javi
  svaku promjenu i karta ponovno namjesti kadar. Dok nema veličinu, pokazuje svijet, jer Leaflet ne
  može izračunati kadar za prazan prostor.
- **Z-index:** `relative z-0` na elementu karte, kao i kod `TripMapComponent`.
- Pravila za `app-trip-map` u `_components.scss` ovdje ne trebaju: nema panela odozdo, a gumbi su u
  predlošku komponente (Leafletovi natpisi nisu prevedeni).
- Testovi: `trip-overview-map.component.spec.ts`. Pločice su u njima zamijenjene praznim slikama, pa
  ne trebaju mrežu.

## Podloga karte — `trip-map-base-layer.ts`
Podloga je mirna, siva karta, da pinovi i ruta budu u prvom planu.
Koriste je `TripMapComponent`, `TripOverviewMapComponent` i `VisitedMapComponent` (posjećena mjesta na
profilu, vidi `profile-redesign.md`).

- **Glavni izvor:** OpenFreeMap (`https://tiles.openfreemap.org/styles/positron`). Nema ključa ni
  registracije. Servis je „as is” i može se ugasiti bez najave, zato postoji rezerva.
- **Crtanje:** MapLibre GL unutar Leafleta, preko `@maplibre/maplibre-gl-leaflet`. Pinovi, popupi i
  linija rute i dalje su obični Leaflet.
- **Veličina:** MapLibre je ~233 KB komprimirano. Učitava se dinamičkim `import()`, tek kad se karta
  prikaže, pa ne usporava ostatak stranice.
- **Rezerva:** OpenStreetMap pločice s CSS klasom `.map-tiles-muted` (siva, manji kontrast).
  Uključuje se jednom, kad:
  - preglednik nema WebGL 2,
  - se MapLibre ne može učitati,
  - MapLibre javi grešku prije prvog cijelog prikaza,
  - stil ne stigne unutar 8 sekundi.
- Greška pojedine pločice **nakon** prvog prikaza ne mijenja podlogu.
- **Atribucija:** stalni tekst u kodu (OpenFreeMap, OpenMapTiles, OpenStreetMap), uvijek vidljiv. Ne
  uzimamo ga sa servera karte, jer ga Leaflet umeće kao HTML (opasnost od XSS-a).
- **CSS:** ne učitavamo MapLibreov stylesheet. Jedino pravilo koje treba je `.leaflet-gl-layer` u
  `src/styles/_components.scss`.
- Testovi: `trip-map-base-layer.spec.ts`.

## Izmjene postojećih datoteka

### `TripDetailPageComponent` (`.ts` + `.html`)
- `selectedActivityId` je jedino stanje odabira. Briše se pri promjeni dana i putovanja.
- `onToggleActivity(id)` (klik u listi): otvori aktivnost ili je zatvori ako je već otvorena.
- `onSelectPin(id)` (klik na pin): otvori aktivnost i pomakne listu do nje
  (`TripDayCardComponent.reveal`). Na mobitelu prvo podigne panel ako je u najnižem položaju, jer
  bez popupa detalji pišu samo u listi.
- `<app-trip-map>` je prvi element rasporeda, prije panela s planom (vidi „Layout” u `trip-detail.md`).

### `TripDayCardComponent` (`.ts` + `.html`)
- Popis aktivnosti koji se širi na klik, opisan u `trip-detail.md` („Activity list”).

### `angular.json`
- `"node_modules/leaflet/dist/leaflet.css"` u `styles` (build + test, prije `src/styles.scss`).
- `"allowedCommonJsDependencies": ["leaflet", "maplibre-gl"]` (nisu ESM — gasi optimization-bailout warning).

### i18n (`public/assets/i18n/en.json` + `hr.json`)
- `TRIPS.DETAIL.MAP.NO_LOCATIONS`
- `TRIPS.DETAIL.MAP.HIDDEN_COUNT` (`{{count}}`)
- `TRIPS.DETAIL.MAP.ZOOM_IN`, `ZOOM_OUT`, `RESET_VIEW` (pregledna karta)

## Dependencies
- `leaflet`, `@types/leaflet` (dev).
- `maplibre-gl` (5.x), `@maplibre/maplibre-gl-leaflet`.

## Verifikacija
- Dan s ≥2 locirane aktivnosti → numerirani pinovi + iscrtkana ruta; promjena dana ažurira pinove i zatvori otvorenu aktivnost.
- Klik na pin → popup; odgovarajući red u listi se istakne; nema dvostrukog/trzajućeg pana.
- Klik na aktivnost → otvore se detalji, pin se istakne i otvori popup; uređivanje se NE pokreće.
- Aktivnost bez `startTime` ide na kraj; bez kategorije → popup pokazuje `CATEGORIES.NONE`.
- Dan s aktivnostima bez koordinata → overlay napomena + caption s brojem skrivenih.
- Blokiran `tiles.openfreemap.org` → karta prijeđe na sive OpenStreetMap pločice, pinovi ostaju.
- `npm run build` prolazi bez warninga; `TripMapComponent` je u lazy trips chunku (Leaflet izvan initial bundlea).

## Watch-items
- z-index: Leaflet kontrole ne smiju preklapati header dropdown; dijalozi (`z-50`) iznad karte — riješeno `relative z-0` wrapperom.
- `invalidateSize` jednom nakon init-a i pri svakoj promjeni dana ili `leftInset`.
- Tailwind purge za `divIcon` klase — statične klase moraju ostati cijele u string literalu.
