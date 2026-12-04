---
name: nov-adr
description: Pisanje novega zapisa arhitekturne odločitve (ADR, format MADR, slovensko) v docs/adr/. Uporabi, ko se sprejme ali spremeni tehnična odločitev – nova knjižnica, vzorec, format podatkov, način gostovanja, zamenjava obstoječe odločitve – ali ko uporabnik reče "zapiši ADR", "dokumentiraj odločitev".
---

# Nov ADR

## Postopek

1. Preberi `docs/adr/README.md` in obstoječe ADR-je, ki se dotikajo teme.
   Če nova odločitev nasprotuje sprejetemu ADR-ju, je to **nadomestitev**:
   starega ne prepisuj, v novem izpolni polje `Nadomešča`, v starem pa samo
   spremeni `Status` v `Nadomeščeno z [NNNN](…)` – po potrditvi uporabnika.
2. Določi naslednjo številko: najvišja obstoječa `NNNN` + 1 (štirimestno).
3. Ime datoteke: `docs/adr/NNNN-kratek-opis-v-kebab-case.md` (slovensko,
   brez šumnikov v imenu datoteke).
4. Kopiraj strukturo iz `docs/adr/adr-template.md` in izpolni vse razdelke:
   - **Status**: `Predlagano`, dokler uporabnik ne potrdi; nato `Sprejeto`.
   - **Datum**: današnji datum `LLLL-MM-DD`.
   - **Kontekst in problem**: konkretne zahteve ShiftFlow (US-xx, omejitve).
   - **Obravnavane možnosti**: vsaj dve realni možnosti s prednostmi in
     pomanjkljivostmi.
   - **Odločitev in utemeljitev**: izbira in zakaj ne druge.
   - **Posledice**: pozitivne in negativne (kompromisi, dolg).
   - **Povezave**: uporabniške zgodbe, specifikacija, povezani ADR-ji, viri.
5. Dodaj vrstico v seznam v `docs/adr/README.md` (naslov + povezava).
6. Če ADR vpliva na navodila agentu (nov ukaz, nova konvencija), predlagaj
   uporabniku tudi posodobitev `AGENTS.md`.

## Slog

- Slovenščina, kratki odstavki in alineje, brez marketinškega jezika.
- En ADR = ena odločitev.
- Ne izmišljuj si meritev ali virov; če podatek manjka, ga označi kot predpostavko.
