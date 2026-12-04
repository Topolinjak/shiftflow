# Izvoz urnika v CSV na backendu, prilagojen Excelu

* Status: Sprejeto
* Datum: 2026-12-04
* Nadomešča: –

## Kontekst in problem

Uporabniška zgodba US-13 zahteva, da vodja izmen izvozi objavljeni tedenski
urnik v CSV in ga uporablja zunaj aplikacije. Uporabniki datoteko praviloma
odprejo v Excelu s slovenskimi regionalnimi nastavitvami, imena zaposlenih
vsebujejo šumnike, vsebina pa izvira iz uporabniških podatkov (ime, priimek).

Odločiti moramo, kje se CSV sestavi in v kakšnem formatu, da se v Excelu
odpre pravilno, je varen in ga je mogoče avtomatizirano preveriti.

## Obravnavane možnosti

* **CSV na backendu (`GET /api/shifts/export`), ločilo `;`, UTF-8 z BOM, CRLF:**
  en vir resnice za format in filter objavljenih izmen; integracijski testi
  na pravi bazi; Excel s slovensko nastavitvijo datoteko takoj razdeli v
  stolpce in pravilno prikaže šumnike. Pomanjkljivost: odstop od RFC 4180
  (ki predvideva vejico) in od vzorca »API vrača samo JSON«.
* **CSV na frontendu iz obstoječega `GET /api/shifts`:** brez nove končne
  točke. Pomanjkljivosti: obstoječi odgovor vsebuje tudi osnutke, filter in
  format bi bila logika v brskalniku, ki jo je težje testirati; drug
  odjemalec bi moral logiko ponoviti.
* **Ločilo `,` (RFC 4180) brez BOM:** mednarodni standard. Pomanjkljivost: v
  Excelu s slovensko nastavitvijo (decimalna vejica) se vse izpiše v en
  stolpec, šumniki pa se brez BOM prikažejo napačno.
* **XLSX namesto CSV:** natančen nadzor nad celicami. Pomanjkljivosti: nova
  odvisnost, večja kompleksnost, zgodba izrecno zahteva CSV.

## Odločitev in utemeljitev

Izbrana možnost: **CSV na backendu z ločilom `;`, UTF-8 z BOM in CRLF**.

Format in pravila (samo objavljene izmene, meje tedna, vrstni red) so na
enem mestu na backendu, kjer jih preverjajo integracijski testi, tako kot pri
ostalih poslovnih pravilih (ADR 0001). Ločilo `;` in BOM sta izbrana zaradi
ciljne uporabe v Excelu s slovenskimi nastavitvami, kar je za uporabnike
pomembnejše od striktnega RFC 4180. Navajanje vrednosti (narekovaji) sicer
sledi RFC 4180.

Ker vrednosti izvirajo iz uporabniških podatkov, vrednost, ki se začne z
`=`, `+`, `-`, `@`, tabulatorjem ali `\r`, dobi predpono `'` (zaščita pred
CSV injection). Napake končne točke ostanejo v obliki JSON `{ message }`.

## Posledice

### Pozitivne

* Datoteka se v slovenskem Excelu odpre brez uvoznega čarovnika, s šumniki.
* Logika izvoza je testirana (enotski testi `lib/csv.ts`, integracijski
  testi končne točke).
* Formul iz uporabniških podatkov Excel ne izvede.

### Negativne

* Orodja, ki pričakujejo vejico, morajo ločilo nastaviti ročno.
* Vrednosti, ki se zakonito začnejo z `-` ali `+`, so v CSV zapisane s
  predpono `'`.
* Frontend mora odgovor brati kot `Blob` (ne `text()`), da ohrani BOM, in
  ime datoteke sestaviti sam, ker `Content-Disposition` med domenama brez
  dodatne nastavitve CORS ni berljiv.

## Povezave

* [US-13 – Izvoz urnika v CSV](../05-uporabniske-zgodbe.md#us-13--izvoz-urnika-v-csv)
* [Specifikacija 001](../specs/001-izvoz-csv/spec.md), [načrt](../specs/001-izvoz-csv/plan.md)
* [ADR 0001 – Trislojna spletna arhitektura](0001-trislojna-spletna-arhitektura.md)
* [RFC 4180 – Common Format for CSV Files](https://www.rfc-editor.org/rfc/rfc4180)
* [OWASP – CSV Injection](https://owasp.org/www-community/attacks/CSV_Injection)
