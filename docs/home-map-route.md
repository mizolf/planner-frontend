# Karta na početnoj stranici: ruta i kretanje

Status: odobreno i izvedeno. Kako karta sada radi piše u `trip-map.md` („Pregledna karta”).

## Cilj
Na karti sljedećeg putovanja vidi se koje aktivnosti idu zajedno i kojim redom. Korisnik može
pomicati i zumirati kartu, a stranica se i dalje normalno lista.

## Što ne radimo
- Nema promjena na backendu.
- Linije su ravne i ne prate ceste. Za to bi trebao servis za rute.
- Nema popupa ni klika na pin. Detalji su na ekranu putovanja.
- Ekran putovanja (`TripMapComponent`) izgleda i radi isto kao prije.

## Razmotrene opcije za prikaz cijelog putovanja
| Opcija | Prednost | Mana |
|---|---|---|
| **A. Točke i tanka linija po danu, bez brojeva (odabrano)** | Pregledno | Poredak se vidi tek kad se odabere dan |
| B. Svaki dan u svojoj boji, s brojevima | Sve se vidi odjednom | Brojevi se ponavljaju, karta je šarena |
| C. Jedna linija i brojevi kroz cijelo putovanje | Vidi se cijeli put | Brojevi se ne slažu s ekranom putovanja |

## Ruta i poredak
| Stanje | Odabrani dan | Ostali dani |
|---|---|---|
| Cijelo putovanje | – | Plave točke, tanka isprekidana linija za svaki dan |
| Odabran dan | Numerirani pinovi i linija, kao na ekranu putovanja | Sive točke, bez linija |
| Odabran dan bez lokacija | Postojeća napomena, kadar ostaje cijelo putovanje | Sive točke, bez linija |

- Poredak daje postojeći `locatedActivities()`: po `startTime`, bez vremena na kraj.
- Dan s jednom lokacijom nema liniju. Linija nikad ne spaja dva dana.
- Ako isti datum ima više zapisa dana, svaki zapis ima svoju liniju i svoje brojeve od 1. Tako se
  brojevi slažu s ekranom putovanja.

## Kretanje kartom
| Radnja | Ponašanje |
|---|---|
| Povlačenje mišem | Pomiče kartu |
| Kotačić miša | Lista stranicu, ne zumira |
| Jedan prst | Lista stranicu |
| Dva prsta | Pomiču i zumiraju kartu |
| Gumbi + i − | Zumiraju, na svim veličinama ekrana, gore desno |
| Gumb za povratak | Pojavi se ispod + i − tek kad korisnik pomakne ili zumira kartu |

- Gumb za povratak vraća kadar trenutnog odabira: dan ako je odabran, inače cijelo putovanje.
- Odabir dana, „Cijelo putovanje” i novi podaci uvijek ponovno namjeste kadar.
- Promjena veličine prozora ne vraća kadar ako je korisnik pomaknuo kartu.
- Sama karta i pinovi nisu na putu tipke Tab. Gumbi jesu.

## Izvedba
- Glavna promjena je u `trip-overview-map.component.ts`. `NextTripComponent` ne treba nove ulaze.
- Izgled pina (`buildPinIcon`) i stil linije sele se iz `trip-map.component.ts` u
  `trip-map-view.ts`, da ih koriste obje karte. **Ne u `trip-pins.ts`:** njega početna stranica
  učitava odmah, pa bi povukao Leaflet u njezin kod.
- Povlačenje je uključeno samo kad je glavni pokazivač miš (`(pointer: fine)`). Inače Leaflet
  postavi `touch-action: none` i jedan prst više ne lista stranicu.
- `touchZoom` je uključen. U Leafletu 1.9.4 on s dva prsta i pomiče kartu, a jedan prst ostavlja
  stranici (`touch-action: pan-x pan-y`).
- Pomak korisnika prepoznaje se po povlačenju, dva prsta i gumbima. `pointerdown` nije dovoljan:
  na mobitelu ga okine i obično listanje.
- Gumbi su u Angular predlošku, a ne `L.control.zoom`, jer Leafletovi natpisi nisu prevedeni.
- Gumbi zumiraju oko sredine dijela karte koji kartica ne pokriva. Inače bi pinovi klizili pod nju.
- Leaflet zanemari novi prikaz dok traje zoom, pa se kadar ponovno postavi na `zoomend`. To popravlja
  i stariju grešku: nakon brze promjene dana karta je mogla ostati na krivom danu.
- Kad gumb za povratak nestane, fokus prelazi na gumb +.

### Prijevodi (`en.json` i `hr.json`, pod `TRIPS.DETAIL.MAP`)
| Ključ | EN | HR |
|---|---|---|
| `ZOOM_IN` | Zoom in | Približi |
| `ZOOM_OUT` | Zoom out | Udalji |
| `RESET_VIEW` | Reset view | Vrati prikaz |

## Provjera
Testovi u `trip-overview-map.component.spec.ts`:
- linija po danu; bez linije za jednu lokaciju; dva dana nikad nisu spojena,
- odabrani dan ima brojeve po `startTime`, ostali su sive točke bez linija,
- gumb za povratak: skriven, pojavi se nakon pomaka, vrati kadar i nestane,
- promjena veličine ne vraća kadar nakon pomaka, a odabir dana ga vraća,
- postojeći test „cannot be moved, zoomed or reached with Tab” zamijeniti novim: kotačić ne zumira,
  povlačenje ovisi o pokazivaču, karta nije na putu tipke Tab.

Ručno: miš na računalu, te jedan i dva prsta na pravom mobitelu. Geste se ne mogu pouzdano
provjeriti testom.

Uz kod se ažuriraju `trip-map.md` („Pregledna karta”) i `dashboard.md`.

## Grana
`feature/home-map-route` iz `feature/redesign`, jer početna stranica s ovom kartom živi na toj grani.
