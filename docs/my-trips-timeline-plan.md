# Vremenska crta na „Moja putovanja”: dizajn

**Status:** dizajn i četiri odluke potvrđeni 22. 12. 2026.

**Prototip:** https://claude.ai/artifact/1BQk7Dz6uqrtt9LpqrB3QA, varijanta C. Iz prototipa se uzima izgled, ne kod. Ako se razlikuju, vrijedi ovaj dokument.

## Cilj

Stranica s malo putovanja danas je prazna: desno piše samo „Nema drugih planova.”, a ispod kartice nema ničega. Vremenska crta tu prazninu pretvara u sadržaj. Pokazuje kad korisnik putuje, kad je slobodan, i nudi da slobodno vrijeme isplanira.

**Nije cilj:** promjena backenda, kalendar sa zauzetim danima u dijalogu, pomicanje putovanja povlačenjem.

## Razmotreni pristupi

| Pristup | Zašto da | Zašto ne |
|---|---|---|
| A: traka od 12 mjeseci | Kratka, današnji raspored ostaje | Kratko putovanje je vrlo tanka crta |
| B: kalendar s danima | Precizan izbor datuma | Važniji od samih putovanja, na mobitelu presitan |
| **C: vremenska crta (odabrano)** | Slobodno vrijeme postaje sadržaj, isti oblik na računalu i mobitelu | S više putovanja stranica je duga |

## Izgled

```
 Danas  ●
22. pro │
        ○  ┌ 20 slobodnih dana · 23. pro – 11. sij     + Planiraj ┐
   Sij  ●  [ slika            |  Za 21 dan · Zimski Oslo          ]
  2027  │  [                  |  opis · Otvori plan →             ]
        ○  ┌ 13 slobodnih tjedana                      + Planiraj ┐
   Tra  ●  [ Vikend u Rimu                          za 4 mjeseca  ]
        ○  ┌ Dalje nema planova · od 27. travnja       + Planiraj ┐

Završena   [ ] [ ] [ ] [ ]
```

1. Crta ide od danas prema budućnosti i zamjenjuje današnja dva stupca.
2. Prvo putovanje (u tijeku ili sljedeće) je velika kartica preko cijele širine. Ostala su redovi, isti kao danas.
3. Lijevo piše mjesec polaska. Godina piše samo kad se promijeni. Ispod `sm` tog stupca nema, jer datumi pišu na kartici.
4. Slobodno razdoblje je jedan gumb s crtkanim rubom.
5. Završena putovanja ostaju galerija ispod crte.
6. Pretraga radi kao danas: dok ima teksta, popis rezultata zamjenjuje crtu.

## Stanja

| Stanje | Što se vidi |
|---|---|
| Učitavanje | Kostur u obliku crte: velika kartica i dva reda |
| Greška, nema putovanja | Kao danas |
| Sva putovanja završena | Kartica „Kamo dalje?” kao danas, bez crte |
| Jedno aktivno putovanje | Slobodno vrijeme, velika kartica, „Dalje nema planova” |
| Putovanje u tijeku | Crta počinje tim putovanjem, bez slobodnog vremena prije njega |

## Pravila za slobodno vrijeme

- Prvo razdoblje počinje sutra. Ostala počinju dan nakon povratka.
- Razdoblje kraće od 3 dana se ne prikazuje.
- Do 20 dana piše u danima, a od 21 dana u punim tjednima.
- Računa se od najkasnijeg povratka do tada. Backend danas brani preklapanje, ali starija putovanja se mogu preklapati. Tada se između njih ne prikazuje ništa.
- Status određuje server, a dane broji preglednik. Oko ponoći se mogu razlikovati. Negativno razdoblje se zato ne prikazuje.

## Potvrđene odluke

| # | Pitanje | Odluka i razlog |
|---|---|---|
| 1 | Što „Planiraj” upiše u dijalog? | **Samo datum polaska**, prvi slobodan dan. Prototip upisuje i povratak nakon 5 dana, ali to je nagađanje koje korisnik mora ispravljati. |
| 2 | Koliko putovanja pokazati? | Sva. Popis nadolazećih je rijetko dug, a pretraga već postoji. |
| 3 | Opis na velikoj kartici | Da, najviše 3 retka. `GET /trips` ga već vraća. |
| 4 | Grana | `feature/my-trips-timeline` iz `feature/redesign`. Današnja stranica postoji samo ondje. |

## Dijelovi

| Dio | Promjena |
|---|---|
| `shared/utils/trip-timeline.ts` | Novo. Čista funkcija: iz aktivnih putovanja i današnjeg dana slaže niz putovanja i slobodnih razdoblja. |
| `my-trips/trip-timeline/` | Nova komponenta. Crta niz i javlja koji je početni dan odabran. |
| `featured-trip/` | Na `lg` slika lijevo, podaci desno. Dobiva opis i „Otvori plan”. |
| `my-trips-page` | Crta umjesto dva stupca, novi kostur. |
| `create-trip-dialog` | `open()` prima neobavezan datum polaska. Početna ga zove bez njega, pa se ondje ništa ne mijenja. |
| `en.json`, `hr.json` | Novi ključevi pod `MY_TRIPS.TIMELINE`. `NEXT`, `NOW`, `AFTER_THAT` i `NO_MORE_PLANS` se brišu ako ih više nitko ne koristi. |
| Množina | Postojeći pipe `plural` („1 slobodan tjedan”, „3 slobodna tjedna”). |
| `docs/my-trips-page.md` | Novi raspored, stanja i pravila. |

**Pristupačnost:** crta je `<ol>` sa skrivenim naslovom. Linija i točke su `aria-hidden`. Gumb se čita cijeli, npr. „Planiraj, 13 slobodnih tjedana, 15. siječnja – 21. travnja”.

## Testovi

- `trip-timeline.spec.ts`: jedno putovanje, više njih, putovanje u tijeku, razdoblje od 2 i 3 dana, prijelaz s dana na tjedne, preklapanje, prijelaz godine, pomak sata.
- `my-trips-page.component.spec.ts`: redoslijed na crti, „Planiraj” otvara dijalog s datumom, postojeći testovi za stanja i pretragu.
- `create-trip-dialog`: `open()` bez datuma i dalje otvara prazan obrazac.

---

# Plan izvedbe

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** „Moja putovanja” prikazuje vremensku crtu s putovanjima i slobodnim razdobljima.

**Architecture:** Čista funkcija slaže niz stavki, nova komponenta ga crta, a stranica otvara postojeći dijalog. Backend se ne mijenja.

**Tech Stack:** Angular 18 (standalone, signali), Tailwind 3.4, ngx-translate 17, Karma + Jasmine. Bez novih paketa.

**Spec:** gornji dio ovog dokumenta.

## Global Constraints

- Svaki tekst je ključ u `en.json` i `hr.json`. Datumi idu kroz `localizedDate` i `localizedDateRange`, množina kroz `plural`.
- Nijedan omotač na stranici nema `transform`, `filter` ni `z-index`, jer je dijalog `position: fixed`.
- Commit tek uz Mislavovo dopuštenje. Zato koraka „Commit” nema.
- Testovi: `npx ng test --watch=false --browsers=ChromeHeadless`. Build: `npx ng build --configuration development`.

## Review Focus

1. Dva starija putovanja se preklapaju, a prvo završava kasnije: nema lažnog slobodnog vremena (zadatak 1).
2. Server je već u idućem danu: nema „-1 dan” (zadatak 1).
3. Razdoblje prelazi pomak sata ili Novu godinu: broj dana je točan (zadatak 1).
4. Dijalog otvoren s crte, zatvoren, pa otvoren gumbom „Novo putovanje”: datum je prazan (zadatak 2).
5. Putovanje bez opisa: nema praznog odlomka na kartici (zadatak 3).

### Task 1: Niz stavki

**Files:** Create `src/app/shared/utils/trip-timeline.{ts,spec.ts}`, `src/app/shared/utils/iso-date.ts` (premješteni `toIsoDate` i `addDays` iz `features/explore/start-date.ts`). Modify: importi u `explore`.

**Interfaces — Produces:**

```ts
type TimelineItem =
  | { kind: 'trip'; trip: TripResponse; year: string | null } // godina samo kad se promijeni
  | { kind: 'free'; from: string; to: string | null; days: number | null }; // null = bez kraja
buildTimeline(activeTrips: TripResponse[], today?: Date): TimelineItem[]
```

- [x] Napiši testove, danas je 22. 12. 2026.:
  - Oslo 12.–14. 1. 2027.: slobodno `2026-12-23`–`2027-01-11` (20 dana), putovanje s godinom `2027`, slobodno od `2027-01-15` bez kraja
  - razdoblje od 2 dana se izostavlja, od 3 dana ostaje
  - putovanje u tijeku je prva stavka i nema godinu
  - preklapanje: 1.–20. 2. i 5.–8. 2., pa slobodno počinje `2027-02-21`
  - `UPCOMING` koji počinje danas ili jučer: ništa ispred njega
  - 1. 3.–30. 4. 2027. (pomak sata): 61 dan
  - bez putovanja: prazan niz
- [x] Pokreni, padaju. Implementiraj s `daysUntil(date, today)`. Pokreni, prolaze.

### Task 2: Dijalog s datumom polaska

**Files:** Modify `create-trip-dialog.component.ts`. Create `create-trip-dialog.component.spec.ts`.

**Interfaces — Produces:** `open(startDate?: string): void`

- [x] Test: `open('2027-01-15')` upisuje polazak, a povratak je prazan. Zatim `close()` i `open()`: oba datuma su prazna.
- [x] Pokreni, pada. Implementiraj. Pokreni, prolazi.

### Task 3: Crta i široka kartica

**Files:** Create `features/my-trips/trip-timeline/trip-timeline.component.{ts,html,spec.ts}`. Modify `featured-trip.component.{html,spec.ts}`, `localized-date.pipe.ts` (format `monthShort`), `en.json`, `hr.json`.

**Interfaces:**
- Consumes: `buildTimeline`
- Produces: `<app-trip-timeline [trips]="TripResponse[]" (plan)="string" />`, događaj nosi prvi slobodan dan

- [x] Testovi crte: redoslijed (`app-featured-trip` prvo, ostalo `app-trip-row`), klik na slobodno razdoblje javlja `from`, 20 dana koristi `FREE_DAYS`, 21 dan `FREE_WEEKS` s brojem 3, „Danas” se vidi i kad je putovanje u tijeku.
- [x] Test kartice: bez opisa nema `[data-description]`.
- [x] Pokreni, padaju. Napiši komponente i ključeve `MY_TRIPS.TIMELINE.*`. Pokreni, prolaze.

### Task 4: Stranica i dokumentacija

**Files:** Modify `my-trips-page.component.{ts,html,spec.ts}`, `en.json`, `hr.json`, `docs/my-trips-page.md`.

- [x] Promijeni testove stranice: „Planiraj” otvara dijalog s datumom, crte nema kad su sva putovanja završena ni tijekom pretrage.
- [x] Zamijeni dva stupca crtom, promijeni kostur, obriši `NOW`, `NEXT`, `UPCOMING`, `AFTER_THAT`, `NO_MORE_PLANS`.
- [x] Ažuriraj dokumentaciju. Pokreni sve testove i build.
- [x] Provjeri izgled na 1440 i 375 px, na hrvatskom i engleskom.
