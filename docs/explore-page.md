# Stranica Explore

Rute `/explore` i `/explore/community`. Zašto izgleda ovako piše u
[`explore-redesign.md`](explore-redesign.md). Podaci zajednice: [`community-trips.md`](community-trips.md).

## Dijelovi

| Dio | Mjesto |
|---|---|
| Naslov, pretraga, raspoloženja, zajednica | `features/explore-page/` |
| Beskonačni slideshow i sličice | `features/explore/trip-carousel/` |
| Prozor putovanja: plan, datum, spremanje | `features/explore/trip-panel/` |
| Redoslijed, filter, boja stila | `features/explore/explore-ideas.ts` |
| Ponuđeni datumi polaska | `features/explore/start-date.ts` |
| Opruga i zalet | `shared/utils/spring.ts` (koristi je i donja ploča na stranici putovanja) |

## Podaci

- `GET /explore/templates`: svi predlošci odjednom. Filtriraju se i slažu na front-endu.
- `GET /trips/public?page&size=12&search`: zajednica. Traži i straniči backend, 300 ms nakon tipkanja.
- Plan se učitava tek kad se prozor otvori. Kasni odgovor za prethodno putovanje se odbacuje:
  `ExploreService` i `PublicTripsService` prekinu stari zahtjev.
- Spremanje šalje samo `startDate`. Naziv i budžet određuje backend.

## Slideshow

- Položaj je broj bez kraja. Pet okvira se koristi iznova, vidi komentar u `carousel-physics.ts`.
- Tijekom kretanja mijenjaju se samo `transform` i `opacity`, izvan Angular zone.
  Angular ponovno crta tek kad drugo putovanje dođe u sredinu.
- Slika je široka najviše 880 px i visoka najviše 400 px. Iste mjere ima i skeleton u
  `explore-page.component.html`, pa ih mijenjaj zajedno.
- Strelice stoje lijevo i desno od reda sličica, od `sm` (640 px) naviše. Na mobitelu se lista prstom.
  Na širokom ekranu su izvan širine stranice, pa sličice ostaju poravnate s ostatkom sadržaja.
- Širinu sličice računa CSS iz njihova broja (`--count`). Po njoj strelica stoji na sredini slike.
- Novi popis vraća slideshow na početak u `ngOnChanges`. **Ne u `effect`:** on se izvrši nakon
  crtanja i poništi „Iznenadi me”, koje istodobno mijenja popis i pokreće vrtnju.

## Prozor putovanja

- Dvije opruge: koliko je otvoren (0–1) i koliko je povučen prema dolje (px).
- Raste iz slike koja mu je predana u `open(item, source)` i vraća se u nju.
- Ne koristi `appDialog`, vidi [`dialogs.md`](dialogs.md).
- Mora ostati zadnji na stranici i izvan elemenata s `transform`, `filter` ili `backdrop-filter`.

## Novi stil putovanja

Radi i bez promjene na front-endu: gumb pokaže `styleName`, a boja je zadana. Za puni izgled dodaj:
1. `EXPLORE.MOOD.STYLE.<slug>` u `en.json` i `hr.json`,
2. boju u `STYLE_TINTS` u `explore-ideas.ts`.

## Početna stranica

I dalje koristi `template-card`, `template-preview-dialog` i `apply-template-dialog`.
