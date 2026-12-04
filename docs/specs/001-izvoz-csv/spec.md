# Specifikacija 001 – Izvoz urnika v CSV

* Uporabniška zgodba: [US-13 – Izvoz urnika v CSV](../../05-uporabniske-zgodbe.md#us-13--izvoz-urnika-v-csv)
* Status: Potrjeno
* Datum: 2026-12-04

## Uporabniška zgodba

Kot **vodja izmen** želim **izvoziti tedenski urnik v CSV**, da ga lahko
uporabim tudi zunaj aplikacije (npr. v Excelu, za obračun ur ali tisk).

## Obseg

**V obsegu**

- Izvoz enega tedna (ponedeljek–nedelja) objavljenih izmen v datoteko CSV.
- Gumb za izvoz na obstoječi strani vodje »Tedenski urnik« (`/manager`),
  ki uporabi že izbrani teden.
- Backend končna točka, ki vrne datoteko CSV.

**Izven obsega**

- Izvoz osnutkov, drugih obdobij (mesec, poljuben interval) ali drugih
  formatov (XLSX, PDF, iCal).
- Izvoz za zaposlene (lastni urnik).
- Uvoz urnika iz CSV.

## Funkcionalne zahteve

1. **Izbira tedna** – vodja izvozi teden, ki je trenutno izbran na strani
   »Tedenski urnik«. Teden se določi z njegovim ponedeljkom (`weekStart`).
2. **Vsebina** – vsaka vrstica predstavlja eno izmeno z naslednjimi stolpci
   (v tem vrstnem redu):

   | Stolpec | Vsebina | Primer |
   | --- | --- | --- |
   | `Datum` | datum izmene `YYYY-MM-DD` | `2030-02-04` |
   | `Začetek` | ura začetka `HH:mm` | `08:00` |
   | `Konec` | ura konca `HH:mm` | `16:00` |
   | `Zaposleni` | ime in priimek dodeljenega zaposlenega | `Ana Novak` |
   | `E-pošta` | e-pošta zaposlenega (enolična identifikacija) | `ana.novak@example.com` |

3. **Filter** – izvoz vključuje **samo objavljene** izmene (`PUBLISHED`) z
   datumom v izbranem tednu (od ponedeljka do vključno nedelje). Osnutki in
   izmene drugih tednov niso vključeni.
4. **Vrstni red** – vrstice so razvrščene po datumu, nato po uri začetka,
   nato po priimku in imenu zaposlenega.
5. **Prazen teden** – če v tednu ni objavljenih izmen, se izvozi datoteka
   samo z glavo, vmesnik pa vodjo opozori, da je izvoz prazen.
6. **Ime datoteke** – `shiftflow-urnik-<weekStart>.csv`,
   npr. `shiftflow-urnik-2030-02-04.csv`.
7. **Dostop** – izvoz je na voljo samo prijavljenemu uporabniku z vlogo
   vodja (`MANAGER`). Zaposleni in neprijavljeni uporabniki ga ne morejo
   uporabiti.

## Nefunkcionalne zahteve

- **Združljivost z Excelom (slovenske nastavitve)**: ločilo je podpičje
  (`;`), kodiranje UTF-8 z oznako BOM, da se šumniki pravilno prikažejo,
  konec vrstice `CRLF`.
- **Pravilen CSV (RFC 4180)**: vrednosti, ki vsebujejo ločilo, narekovaj ali
  prelom vrstice, so v dvojnih narekovajih; narekovaji so podvojeni.
- **Varnost (CSV injection)**: vrednost, ki se začne z `=`, `+`, `-`, `@`,
  tabulatorjem ali `\r`, dobi predpono `'`, da je Excel ne izvede kot formulo.
- **Zasebnost**: CSV vsebuje samo zgoraj naštete stolpce (brez ID-jev,
  vlog ali drugih osebnih podatkov).
- Napake backenda ostanejo v obliki JSON `{ message }` kot pri ostalih
  končnih točkah.

## Sprejemni kriteriji

| # | Kriterij | Kje se preveri |
| --- | --- | --- |
| AC-1 | Vodja lahko na strani »Tedenski urnik« za izbrani teden prenese datoteko CSV. | ročno, frontend |
| AC-2 | CSV ima glavo `Datum;Začetek;Konec;Zaposleni;E-pošta` in za vsako izmeno eno vrstico s pravilnimi vrednostmi. | backend test |
| AC-3 | CSV vsebuje samo objavljene izmene izbranega tedna; osnutki in izmene sosednjih tednov niso vključeni. | backend test |
| AC-4 | Vrstice so razvrščene po datumu, uri začetka in zaposlenem. | backend test |
| AC-5 | Teden brez objavljenih izmen vrne CSV samo z glavo; vmesnik prikaže obvestilo. | backend test, ročno |
| AC-6 | Neveljaven ali manjkajoč `weekStart` (ni datum ali ni ponedeljek) je zavrnjen z 400. | backend test |
| AC-7 | Brez prijave 401, z vlogo zaposlenega 403. | backend test |
| AC-8 | Odgovor ima `Content-Type: text/csv; charset=utf-8` in `Content-Disposition: attachment` z imenom `shiftflow-urnik-<weekStart>.csv`. | backend test |
| AC-9 | Šumniki so pravilno kodirani (UTF-8 z BOM); vrednosti z `;` ali `"` so pravilno navedene; vrednosti, ki se začnejo z `=`, `+`, `-`, `@`, dobijo predpono `'`. | backend in frontend testi |
| AC-10 | Ob napaki (npr. potekla prijava) vmesnik prikaže sporočilo; potekla prijava vodi na ponovno prijavo. | frontend test, ročno |

## Odločitve (potrdil uporabnik 2026-12-04)

- Stolpec `E-pošta` je vključen, ker ime in priimek nista nujno enolična.
- Ločilo je podpičje (`;`), da se datoteka v Excelu s slovenskimi
  nastavitvami odpre pravilno razdeljena v stolpce.
