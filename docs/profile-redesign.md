# Redizajn stranice Moj profil

Status: izvedeno 22. 12. 2026.

Prototip: https://claude.ai/artifact/CqcYcur5hNTVNBTQQTeswG (privatan). Za izgled i raspored profila
vrijedi prototip, za sve ostalo ovaj dokument. Postavke u prototipu samo su skica i za njih ne vrijedi.

## Cilj
Profil treba biti jasan bez objašnjenja. Korisnik na njemu mijenja podatke o sebi i vidi gdje je bio.

Danas stranica to ne nudi:
- Interesi se na profilu vide, ali se mijenjaju u Postavkama. Ime se ne može promijeniti nigdje.
- Putovanja i aktivnosti ponavljaju „Moja putovanja” i prozor iza zvona.
- „Destinacije” broje i putovanja koja se još nisu dogodila.
- „Nedavna putovanja” poredana su po datumu izrade, a ne po datumu puta.

## Što ne radimo
- Nema promjene e-pošte ni slike profila. E-pošta je korisničko ime za prijavu.
- Nema javnog profila. Stranicu vidi samo njezin vlasnik.
- Obrazac za lozinku i dijalog za brisanje računa rade kao i dosad.
- Države na karti nisu obojene. To je samo ukras u prototipu.
- Nema upozorenja o nespremljenim promjenama pri odlasku sa stranice. Radi se o jednom polju i osam
  gumba, pa se izgubljeno brzo ponovi.

## Razmotreni smjerovi
| Smjer | Prednost | Mana |
|---|---|---|
| **A. Profil „o meni”, Postavke zasebno (odabrano)** | Svaka stranica ima jednu svrhu. Brisanje računa je daleko od svakodnevnih radnji | Dvije stranice umjesto jedne |
| B. Profil i Postavke na jednoj stranici | Sve je na jednom mjestu | Duga stranica, a brisanje računa blizu svakodnevnih radnji |
| C. Samo novi izgled postojeće stranice | Najmanje posla, bez backenda | Ime i interesi i dalje se ne mogu urediti na profilu |

Prvi prijedlog bio je B. Nakon usporedbe sa smjernicama NN/g predložen je A, prema njemu je napravljen
prototip i Mislav ga je prihvatio, uz manje veličine.

## Raspored, odozgo prema dolje
| Dio | Sadržaj |
|---|---|
| Osobni podaci | Inicijali, ime s olovkom, e-pošta, veza „Postavke” |
| „Što voliš” | Odabrani interesi, gumb „Uredi”, rečenica o preporukama |
| „Posjećena mjesta” | Broj putovanja, mjesta i dana, karta, popis mjesta |

Popis aktivnosti, kartice putovanja i kartice s brojkama nestaju s ove stranice.

**Veličine.** Mislav je tražio manje elemente nego u prvoj verziji.
- Sadržaj je širok najviše 960 px. Razmak među karticama je 16 px, a na mobitelu 12 px.
- Ime 26 px (mobitel 22 px), naslovi kartica 17 px, tekst 14 do 15 px, sitni tekst 13 px.
- Avatar 60 px (mobitel 52 px), oznake interesa 32 px, karta 360 px (ispod 900 px širine 300 px, ispod
  560 px 250 px).
- Gumbi su visoki 36 px, a ispod `md` barem 44 px.
- Ispod 560 px „Postavke” su samo ikona, s `aria-label`.

## Uređivanje
Ime i interesi imaju isto pravilo: „Uredi”, zatim „Spremi” ili „Odustani”. Ništa se ne sprema samo.

| Događaj | Ime | Interesi |
|---|---|---|
| „Uredi” | Polje zamijeni ime, tekst je označen | Svih osam interesa zamijeni oznake |
| „Spremi” | `PUT /users/me/name` | `PUT /users/me/preferences` |
| „Odustani” ili Escape | Vraća staro ime | Vraća stari izbor |
| Enter | Sprema | Mijenja gumb koji je u fokusu |
| Uspjeh | Poruka „Ime je spremljeno.” | Poruka „Interesi su spremljeni.” |
| Greška servera | Uređivanje ostaje otvoreno, unos ostaje, poruka iznad gumba | Isto |

- Dok traje spremanje, „Spremi” i „Odustani” su isključeni.
- Oba dijela mogu biti otvorena istodobno, svaki sa svojim unosom. Dok se jedan sprema, „Spremi” je
  isključen i u drugom. Svaki odgovor zamijeni cijeli `currentUser`, pa bi zakašnjeli vratio stare podatke.
  Zato je oznaka `saving` u `UserService` i vrijedi i kad korisnik ode sa stranice pa se vrati.
- Nakon spremanja ili odustajanja fokus se vraća na gumb „Uredi”, odnosno „Odaberi interese”, osim ako je
  korisnik u međuvremenu prešao na drugi dio stranice.
- Ime ima od 2 do 100 znakova, bez razmaka na rubovima. Najmanje 2 traži i obrazac za registraciju.
  Greška piše ispod polja.
- Izbor bez ijednog interesa je dopušten.
- Novo ime odmah vide izbornik i pozdrav na početnoj, jer čitaju isti `UserService.currentUser`.

**Bez interesa:** „Još nema odabranih interesa. Odaberi ih i preporuke će ti bolje odgovarati.” i gumb
„Odaberi interese”.

## Posjećena mjesta
Računa se na front-endu iz `GET /trips`, preko signala `TripService`. Novi endpoint ne treba.

`visitedPlaces()` u `shared/utils/visited-places.ts` čista je funkcija:
- Uzima samo putovanja sa statusom `COMPLETED`, i ona na kojima je korisnik samo član.
- Mjesto je `destination` bez razmaka na rubovima i bez razlike u velikim slovima. Putovanja u isto
  mjesto idu zajedno.
- Prikazuje se dio prije zareza („Rim”). Ako dva različita mjesta imaju isti taj dio, oba prikazuju cijeli
  `destination`.
- Koordinate su od najnovijeg putovanja koje ih ima. Bez njih mjesto ostaje u popisu, ali ne na karti.
- Mjesta su poredana od najnovijeg putovanja. Tako su poredana i putovanja unutar mjesta.
- Broj dana je zbroj trajanja putovanja, s prvim i zadnjim danom.

Isto mjesto upisano na dva jezika („Rim” i „Rome”) broji se dvaput. To prihvaćamo.

### Popis i karta
Imaju jedno zajedničko stanje: odabrano mjesto ili ništa.

- Klik na mjesto u popisu otvori njegova putovanja i približi kartu. Drugi klik ga zatvori i vrati cijelu
  kartu. Klik na točku radi isto.
- Otvoreno mjesto prikazuje naziv i datume svakog putovanja. Klik vodi na `/trips/{id}`.
- Mjesto bez koordinata otvori putovanja, a karta pokaže sve. Uz njega piše „Putovanje nema točku na karti.”
- Točka ima broj samo kad mjesto ima više putovanja. Naziv mjesta piše ispod nje.
- Odabrana točka je tamna i veća, kao na karti putovanja (`.trip-pin.is-selected`).
- Od 900 px popis je desno od karte i lista se unutar kartice. Klik na točku pomakne samo popis.
- Ispod 900 px popis je ispod karte, u punoj visini. Klik na točku pomakne stranicu samo onoliko koliko
  treba da se otvoreno mjesto vidi iznad donje navigacije.

### Karta
Nova komponenta `VisitedMapComponent`. `TripOverviewMapComponent` ne odgovara: crta dane i rute jednog
putovanja, a točke joj se ne mogu kliknuti.

- Koristi istu podlogu: `addBaseLayer` iz `trip-map-base-layer.ts`. Autor karte ostaje vidljiv.
- Kretanje je isto kao na početnoj: miš povlači kartu, dva prsta je pomiču, a kotačić i jedan prst listaju
  stranicu. Gumbi + i − su gore desno.
- Osvježavanje putovanja u pozadini ne vraća kadar koji je korisnik pomaknuo.
- „Prikaži sve” se pojavi kad je mjesto odabrano ili karta pomaknuta. Poništi oboje.
- Početni kadar obuhvaća sve točke. Zoom je najviše 6, i za jedno odabrano mjesto, da se vidi okolica.
- Novi odabir tijekom pomicanja karte vrijedi odmah nakon njega. Leaflet zanemari promjenu dok traje
  zoom, pa se kadar ponovno postavi na `zoomend`, kao u `TripOverviewMapComponent`.
- Karta nije na putu tipke Tab. Popis nudi sve isto, pa je dovoljan za tipkovnicu i čitač ekrana.
- Stoji u `@defer` bloku, da Leaflet i MapLibre ne uspore otvaranje profila.
- Nazivi mjesta dolaze od korisnika. U oznaku idu kao `textContent`, nikad kao HTML.
- `buildPinIcon` uvijek ispiše broj, pa točka treba svoju ikonu. Pravilo `.trip-pin span` oblikuje svaki
  `span` kao krug, zato naziv ispod točke mora biti drugi element.

### Stanja
| Stanje | Prikaz |
|---|---|
| Putovanja se učitavaju | Skeleton karte i popisa. Ime i interesi rade |
| `GET /trips` ne uspije | Poruka i „Pokušaj ponovo” samo u ovoj kartici |
| Nema putovanja | „Karta čeka prvo putovanje” i „Planiraj putovanje”, vodi na `/home` |
| Ima putovanja, ali nijedno nije završilo | „Kad putovanje završi, mjesto se samo pojavi ovdje.” i veza „Moja putovanja” |
| Nijedno mjesto nema koordinate | Samo popis, bez karte |

Bez posjećenih mjesta nema ni brojki.

Učitavanje korisnika i grešku pri tome već prikazuje `DashboardLayoutComponent`, umjesto cijele stranice.
Profil zato uvijek ima korisnika i ne treba vlastita stanja za to.

## Postavke
- Interesi odlaze na profil. Ostaju lozinka i brisanje računa.
- Raspored, širina i uvijek otvoren obrazac za lozinku ostaju kao danas.
- Podnaslov postaje „Lozinka i brisanje računa.”
- Razmak prije brisanja računa je 60 px, 28 px više nego inače među karticama.
- Dvije veze u `recommended-trips.component.html` („Postavi interese”, „Uredi interese”) sada vode na
  `/profile`.

## Backend
Jedan novi endpoint, bez migracije.

| Metoda | Putanja | Tijelo | Uspjeh | Greška |
|---|---|---|---|---|
| PUT | `/users/me/name` | `{ "fullName": "Ana Kovač" }` | `200` `UserResponse` | `400` s `fieldErrors.fullName` |

- `UpdateNameDTO`: `@NotBlank` i `@Size(min = 2, max = 100)`. Razmaci na rubovima uklanjaju se prije
  provjere, pa „ A ” nije valjano.
- Registracija na backendu nema ta ograničenja. Postojeća imena izvan njih ostaju dok ih korisnik ne
  promijeni.
- Korisnik dolazi iz tokena, kao kod `/me/password`. Servis ga ponovno učita unutar transakcije i mijenja
  samo ime, da ne prepiše istodobnu promjenu drugog podatka.
- Token ostaje valjan, jer je vezan uz e-poštu.
- Članovi putovanja, chat i pozivnice čitaju ime iz korisnika, pa prikazuju novo. Stari zapisi aktivnosti
  čuvaju ime iz tog trenutka (`actor_name` i `entity_name` u `trip_events`) i ne mijenjaju se.

## Izvedba
| Dio | Mjesto |
|---|---|
| Stranica, stanja, odabrano mjesto | `features/profile-page/` |
| Ime | `features/profile-page/profile-name/` |
| Interesi | `features/profile-page/profile-interests/` |
| Karta | `features/profile-page/visited-map/` |
| Popis | `features/profile-page/visited-list/` |
| Računanje mjesta | `shared/utils/visited-places.ts` |
| Spremanje imena | `UserService.updateName()` i `UpdateNameRequest` u `user.model.ts` |

- `InterestChipsComponent` dobiva ikonu, kvačicu i `aria-pressed`. Mijenja se i na uvodu i u dijalozima za
  novo putovanje i uređivanje, da isti gumbi svugdje izgledaju isto. Četiri stupca ima tek od 720 px, jer se
  na užem dijalogu „Noćni život” ne bi stao u jedan red. Kvačica uvijek zauzima mjesto, pa odabir ne pomiče
  tekst.
- Ako korisnik ode sa stranice dok se sprema, spremanje se dovrši, a ishod javi poruka na vrhu ekrana.
- Inicijale računa postojeći `initialsOf()`, i na profilu i u izborniku. Izbornik danas uzima prve dvije
  riječi, a `initialsOf()` prvu i zadnju, pa bi se inače razlikovali. „Ana Marija Horvat” postaje AH umjesto
  AM, pa se mijenja i očekivanje u `profile-menu.component.spec.ts`.
- Oblici riječi idu kroz `plural`, a datumi kroz `localizedDateRange`.
- Tekstovi ne pretpostavljaju spol: „Posjećena mjesta”, a ne „Gdje si bio”.
- Svi tekstovi su u `hr.json` i `en.json`. Ključevi `PROFILE.STATS`, `TRAVEL_STYLE*`, `RECENT_TRIPS`,
  `EMPTY` i `SETTINGS.PREFERENCES` se zamjenjuju ili brišu.
- Briše se `features/trips/trip-card/`, jer ga koristi samo stari profil. Iz istog razloga
  `ActivityFeedComponent` više ne treba ulaz `scrolls`: lista unutar sebe listala se samo na profilu.
- Pravila privatnosti (`PRIVACY.S4_ITEM2`, oba jezika) spominju samo kartu putovanja. Dodaje se karta na
  profilu, jer i ona dohvaća podatke s OpenFreeMapa.
- Kratak odziv na pritisak (`.press`). Uz `prefers-reduced-motion` nema pomicanja karte ni prijelaza.

**Dokumentacija u istoj promjeni.** Front-end: `profile-settings.md`, `my-trips-page.md`,
`trip-image-upload.md`, `onboarding-interests.md`, `notifications.md`, `trip-map.md`. Briše se
`activity-feed-full-height.md`, jer vrijedi samo za stari profil. Backend: `docs/profile-settings.md`.

## Redoslijed i grane
1. Backend: grana `feature/profile-name` iz `develop`.
2. Front-end: grana `feature/profile-redesign` iz `feature/redesign`, kao i prijašnji dijelovi redizajna.
   Prvo ime, interesi, popis i brojke, a karta zadnja. Tako se može izostaviti bez drugih promjena.
3. Pregled oba projekta (`reviewer`), pa commit tek uz Mislavovo odobrenje.

## Testovi
**Backend:** spremanje imena s uklonjenim razmacima, odbijanje praznog, prekratkog i predugog imena.

**Front-end:**
- `visited-places.spec.ts`: samo završena putovanja, spajanje istog mjesta, isti grad u dvije države, bez
  koordinata, redoslijed, broj dana.
- `UserService.updateName()`: zahtjev i osvježen `currentUser`.
- Ime i interesi: spremanje, odustajanje, greška servera, fokus.
- Popis i karta: zajednički odabir, mjesto bez koordinata, „Prikaži sve”.
- Stranica: stanja iz tablice.

**Ručno:** oba jezika, mobitel i računalo, tipkovnica, dugo ime, dijalozi s novim gumbima za interese.

## Otvoreno
Karta još nije provjerena s korisnicima. Prijedlog: nekolicini ljudi dati prototip i zadatak „Promijeni što
voliš i pronađi datume svih putovanja u Rim”. Ako im karta ne pomaže, izostavlja se `VisitedMapComponent`,
a popis i brojke ostaju. Test ne zaustavlja ostali posao.
