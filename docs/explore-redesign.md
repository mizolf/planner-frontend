# Redizajn stranice Istraži

Status: izvedeno 22. 12. 2026. Kako radi: [explore-page.md](explore-page.md). Plan: [explore-redesign-plan.md](explore-redesign-plan.md).

Prototip: https://claude.ai/artifact/P5QagxH8XZANGtHzNKrCg3 (privatan). Za kretanje i raspored vrijedi
prototip, za sve ostalo ovaj dokument.

## Cilj
Korisnik brzo nađe putovanje koje mu se sviđa i usput se zabavi. Umjesto popisa s filtrima dobije
velike slike koje lista, a do vlastitog putovanja dođe u jednom prozoru.

## Što ne radimo
- Nema promjena na backendu.
- Nema favorita ni automatskog listanja. Slideshow pokreće samo korisnik.
- Početna stranica ostaje ista, zajedno sa svojim dijalozima za predloške.
- Nazivi i opisi predložaka ostaju na engleskom. Prijevod traži backend i zaseban je posao.
- Novi predlošci su zaseban posao. Danas ih je 8.

## Razmotreni smjerovi
| Smjer | Prednost | Mana |
|---|---|---|
| **A. Vođeni odabir sa slideshowom (odabrano)** | Jasno odmah, radi s postojećim API-jem | Manje neobično od B |
| B. Špil karata, lijevo ili desno | Najzabavnije na mobitelu | 8 karata prođe za minutu, traži favorite |
| C. Karta svijeta | Dobro odgovara na „kamo?” | API predložaka ne šalje koordinate, 8 pinova izgleda prazno |

Mislav je odlučio: slideshow zamjenjuje mrežu kartica i lista se beskonačno, u oba smjera.

## Raspored, odozgo prema dolje
| Dio | Sadržaj |
|---|---|
| Naslov | „Kakvo putovanje želiš?”, tražilica, gumb „Iznenadi me” |
| Raspoloženja | „Sve” i po jedan gumb za svaki stil, s dvije male slike |
| Slideshow | Velika slika, razlog preporuke, naziv, mjesto, dani, budžet, „Pogledaj plan” |
| Sličice | Sva putovanja iz slideshowa, s danima i budžetom. Klik vodi na to putovanje |
| Zajednica | „Putovanja drugih putnika”: prva 3, pa „Prikaži sva” |

Tabova više nema. Pozadina vrha stranice blago mijenja boju prema putovanju u sredini.

## Slideshow
| Radnja | Ponašanje |
|---|---|
| Povlačenje prstom ili mišem | Slika prati prst. Brzina se nastavlja nakon puštanja |
| Vodoravno listanje na touchpadu | Pomiče slideshow, pa stane na najbližem putovanju |
| Okomito povlačenje na mobitelu | Lista stranicu |
| Strelice na ekranu i tipkovnici | Jedno putovanje naprijed ili natrag |
| Klik na susjednu sliku | Dovede je u sredinu |
| Pritisak usred kretanja | Zaustavi kretanje. Ne otvara putovanje |

**Krug.** Iza zadnjeg putovanja dolazi prvo, a ispred prvog zadnje, bez vidljivog skoka.
- Položaj je broj bez kraja: s 8 putovanja je 8 opet prvo, a −1 zadnje.
- Pet okvira stalno se koristi iznova i prikazuje putovanja oko sredine. Zato krug radi i s 2
  putovanja i s mnogo njih.
- S jednim putovanjem nema kruga. Strelice su isključene, a povlačenje pruža otpor.
- Klik na sličicu ide kraćim putem.
- Ne koristimo listanje preglednika (`overflow` i `scroll-snap`): ono ima kraj, a premještanje
  s kraja na početak prekinulo bi zalet na mobitelu.

**Redoslijed.** Prvo putovanja s najviše zajedničkih interesa s korisnikom, ostala po redu s backenda.
Računa se na front-endu iz `preferredInterests` i `interests`. `GET /explore/recommended` ovdje ne
treba, jer su svi predlošci već učitani.

**Razlog.** „Jer voliš prirodu i hranu”, najviše dva interesa. Bez zajedničkih interesa nema oznake.

**„Iznenadi me”.** Napravi više od jednog kruga i stane na drugom putovanju. Ako filter ili pretraga
ostave manje od 4 putovanja, prvo se poništavaju.

## Pretraga i raspoloženja
- Raspoloženje je jedno po jedno. Drugi klik na isto vraća „Sve”.
- Raspoloženje filtrira samo predloške. Pretraga filtrira predloške i zajednicu.
- Predlošci se filtriraju na front-endu, zajednica preko postojećeg `search` parametra (300 ms odgode).
- Nazivi stilova prevode se po `styleSlug`. Za nepoznat stil prikazuje se `styleName`.
- Bez rezultata: „Nema putovanja koje odgovara” i gumb „Prikaži sva putovanja”.

## Zajednica
- `/explore/community` i dalje radi: otvara stranicu na tom dijelu, s prikazanim svim putovanjima.
- „Prikaži sva” pokazuje cijelu stranicu rezultata i postojeći `PaginatorComponent`.
- Putovanja se učitavaju pri otvaranju stranice, jer više nisu iza taba.

## Prozor putovanja
Jedan prozor zamjenjuje četiri dijaloga na ovoj stranici: pregled i primjenu predloška te pregled i
kloniranje putovanja zajednice.

1. **Plan.** Slika naraste iz kartice. Naziv i slika vide se odmah, dani imaju skeleton dok ne stignu.
2. **Datum.** „Kreni na ovo putovanje” otvara izbor: sljedeći petak, za mjesec dana, početak
   preporučene sezone ili vlastiti datum. Odmah se vidi datum povratka.
3. **Kraj.** Nakon spremanja otvara se `/trips/{id}` novog putovanja, uz kratku poruku. Završni ekran
   iz prototipa samo zamjenjuje tu stranicu.

- Zatvara se gumbom, tipkom Escape, klikom izvan prozora ili povlačenjem slike prema dolje.
- Slika se vraća na karticu iz koje je došla. Zatvaranje se može prekinuti hvatanjem.
- Naziv i budžet više se ne upisuju ovdje. Backend uzima one iz predloška, a mijenjaju se na stranici
  putovanja. Za putovanje zajednice budžet se, kao i dosad, ne prenosi.

| Greška | Poruka |
|---|---|
| 409 `OVERLAPPING_DATES` | Datumi se preklapaju s drugim putovanjem. Prozor ostaje otvoren na datumu |
| 404 | Putovanje više nije dostupno |
| 400 | Provjeri datum |
| Plan se ne učita | Poruka i „Pokušaj ponovo” umjesto dana |

Dijalog za kloniranje danas za 409 prikazuje opću grešku, iako backend šalje `OVERLAPPING_DATES`.
Novi prozor to ispravlja.

## Kretanje i pristupačnost
- Opruga bez odskoka. Blagi odskok samo nakon brzog zamaha.
- `prefers-reduced-motion`: nema klizanja ni rasta slike, samo kratak prijelaz.
- Čitač ekrana čuje naziv i položaj („Vikend u Pragu, 5 od 8”) tek kad se slideshow smiri.
- Samo slika u sredini je na putu tipke Tab.
- Fokus ulazi u prozor, ostaje u njemu i vraća se na gumb koji ga je otvorio.

## Izvedba
| Dio | Mjesto |
|---|---|
| Stranica, filteri, zajednica | `features/explore-page/` |
| Slideshow i sličice | nova komponenta `features/explore/trip-carousel/` |
| Račun kruga i zamaha, bez DOM-a | `features/explore/trip-carousel/carousel-physics.ts` |
| Prozor putovanja | nova komponenta `features/explore/trip-panel/` |
| Opruga | izdvojiti `Spring` iz `bottom-sheet-physics.ts` u `shared/utils/spring.ts` |

- `Spring` danas ima fiksnu brzinu i prag u pikselima. Treba ih primati kao parametre, a donja ploča na
  stranici putovanja mora se ponašati isto kao prije.
- Animacija slideshowa i prozora radi izvan Angular zone.
- Prozor je `position: fixed`, pa njegov roditelj ne smije imati `transform`, `filter` ni
  `backdrop-filter`. Zato stoji na razini stranice, a ne u slideshowu.
- Boja pozadine dolazi iz stila putovanja (4 boje), a ne iz slike.
- Putovanje bez slike dobiva postojeći `ph-image` gradijent.
- Iznosi su u eurima, kao na stranici putovanja: `900 €`.
- Brišu se `public-trip-card`, `community-preview-dialog` i `clone-trip-dialog`, jer ih koristi samo ova
  stranica. `dialog.directive.spec.ts` ih spominje, pa se i on mijenja.
- `template-card`, `template-preview-dialog` i `apply-template-dialog` ostaju zbog početne stranice.
- Svi tekstovi idu u `en.json` i `hr.json` pod `EXPLORE`. Interesi u rečenici „Jer voliš…” trebaju svoje
  ključeve, jer je u hrvatskom oblik drukčiji („prirodu”, ne „Priroda”).

## Provjera
Testovi:
- krug: sa zadnjeg naprijed na prvo, s prvog natrag na zadnje, s 8, 2 i 1 putovanjem,
- kraći put do sličice i odredište nakon zamaha,
- „Iznenadi me” nikad ne stane na istom putovanju,
- redoslijed i razlog po interesima, bez interesa i s njima,
- datum u prošlosti, datum povratka i poruka za 409 za obje vrste putovanja,
- `/explore/community` prikazuje sva putovanja zajednice,
- postojeći testovi donje ploče prolaze nakon izdvajanja opruge.

Ručno: miš, touchpad, tipkovnica i pravi mobitel. Geste se testom ne mogu pouzdano provjeriti.

Uz kod se ažuriraju `explore-page.md`, `community-trips.md` i `dialogs.md`.

## Kasnije
- Kad bude 20 ili više predložaka: slideshow samo za preporuke, a mreža ispod njega.
- Isti prozor putovanja i na početnoj stranici, umjesto starih dijaloga.

## Grana
`feature/explore-redesign` iz `feature/redesign`, jer se na njoj skuplja cijeli redizajn.
