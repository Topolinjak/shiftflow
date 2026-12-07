# Specifikacija 002 – Izračun načrtovanih delovnih ur

* Uporabniška zgodba: [US-08 – Izračun načrtovanih delovnih ur](../../05-uporabniske-zgodbe.md#us-08--izračun-načrtovanih-delovnih-ur)
* Status: Potrjeno
* Datum: 2026-12-07

## Uporabniška zgodba

Kot **zaposleni** želim videti **skupno število načrtovanih delovnih ur**, da
vem, koliko dela imam v izbranem obdobju.

## Obseg

**V obsegu**

- Seštevek trajanja lastnih **objavljenih** izmen v izbranem tednu
  (ponedeljek–nedelja).
- Prikaz seštevka na obstoječi strani zaposlenega »Moje izmene«
  (`/my-schedule`) za teden, ki je tam že izbran.
- Seštevek vrne backend kot del obstoječega odgovora
  `GET /api/me/shifts?weekStart=…`.

**Izven obsega**

- Drugačna obdobja (mesec, poljuben interval).
- Pregled ur vseh zaposlenih za vodjo.
- Upoštevanje odmorov, nadur ali dejansko opravljenih ur (samo načrtovane).

## Funkcionalne zahteve

1. **Izbira tedna** – zaposleni izbere teden z obstoječimi kontrolami na
   strani »Moje izmene« (prejšnji/naslednji teden, izbira datuma). Teden je
   določen s ponedeljkom (`weekStart`).
2. **Izračun** – seštevek je vsota trajanj (`endTime − startTime`) vseh
   izmen, ki so **dodeljene prijavljenemu zaposlenemu**, imajo status
   `PUBLISHED` in datum v izbranem tednu. Osnutki in izmene drugih
   zaposlenih niso vključeni.
3. **Enota** – backend vrne seštevek v **minutah** (`totalMinutes`, celo
   število), da ni napak zaokroževanja.
4. **Prikaz** – vmesnik seštevek prikaže v obliki `37 h 30 min`
   (cele ure brez minut kot `40 h`, nič kot `0 h`) skupaj s številom izmen.
5. **Prazen teden** – teden brez objavljenih izmen prikaže `0 h`.
6. **Menjave** – seštevek se vedno izračuna iz trenutnih izmen, zato je po
   potrjeni menjavi pravilen pri obeh zaposlenih brez dodatne logike.
7. **Dostop** – kot doslej za `GET /api/me/shifts`: samo prijavljen
   uporabnik z vlogo `EMPLOYEE`.

## Nefunkcionalne zahteve

- Sprememba odgovora je **združljiva nazaj**: obstoječi polji `weekStart` in
  `shifts` ostaneta nespremenjeni, doda se samo `totalMinutes`.
- Izračun ne zahteva spremembe podatkovnega modela ali migracije.
- Napake ostanejo v obliki JSON `{ message }`.

## Sprejemni kriteriji

| # | Kriterij | Kje se preveri |
| --- | --- | --- |
| AC-1 | Zaposleni na strani »Moje izmene« za izbrani teden vidi skupno število načrtovanih ur. | ročno, frontend |
| AC-2 | `GET /api/me/shifts` vrne `totalMinutes`, ki je vsota trajanj objavljenih lastnih izmen v tednu. | backend test |
| AC-3 | Osnutki, izmene drugih zaposlenih in izmene sosednjih tednov niso vključeni v seštevek. | backend test |
| AC-4 | Teden brez objavljenih izmen vrne `totalMinutes: 0`; vmesnik prikaže `0 h`. | backend test, frontend test |
| AC-5 | Po potrjeni menjavi izmene se seštevek pri predlagatelju zmanjša, pri prevzemniku pa poveča za trajanje izmene. | backend test |
| AC-6 | Oblikovanje: `2250` → `37 h 30 min`, `2400` → `40 h`, `0` → `0 h`, `45` → `0 h 45 min`. | frontend test |
| AC-7 | Neveljaven `weekStart` 400, brez prijave 401, vodja 403 (obstoječe vedenje ostane). | backend test |

## Odločitve (potrdil uporabnik 2026-12-07)

- Seštevek izračuna **backend** (`totalMinutes` v odgovoru
  `GET /api/me/shifts`), da je pravilo na enem mestu in ga lahko uporabijo
  tudi drugi odjemalci.
- Prikaz v obliki `37 h 30 min` (ne decimalno).
