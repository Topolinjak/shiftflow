# Tehnični načrt 001 – Izvoz urnika v CSV

* Specifikacija: [spec.md](spec.md)
* Status: Potrjeno (pregledal uporabnik 2026-12-04)
* Datum: 2026-12-04
* Skilli: `nova-api-koncna-tocka` (backend), `nova-frontend-funkcionalnost`
  (frontend), `nov-adr` (odločitev o formatu)

## Povzetek pristopa

CSV sestavi **backend** in ga vrne kot datoteko; frontend ga samo prenese.
Tako je format na enem mestu, ga lahko testiramo z integracijskimi testi na
pravi bazi in bi ga lahko uporabil tudi drug odjemalec. Sprememb Prisma sheme,
migracij in novih odvisnosti **ni**.

## Backend

### 1. Pomožni modul `backend/src/lib/csv.ts` (nov)

Čiste funkcije brez odvisnosti:

- `escapeCsvValue(value: string): string`
  - zaščita pred CSV injection: če se vrednost začne z `=`, `+`, `-`, `@`,
    `\t` ali `\r`, dobi predpono `'`;
  - če vrednost vsebuje `;`, `"`, `\r` ali `\n`, jo obda z `"` in podvoji
    notranje `"`.
- `toCsv(header: string[], rows: string[][]): string`
  - združi celice z `;`, vrstice s `\r\n`, na začetek doda BOM `\uFEFF`,
    zaključi z `\r\n`.

### 2. Končna točka `GET /api/shifts/export?weekStart=YYYY-MM-DD`

V obstoječem routerju `backend/src/routes/shifts.ts`, ki že zahteva
`requireAuth` + `requireRole(Role.MANAGER)` (AC-7).

- Validacija: obstoječa `weekQuerySchema` (veljaven ponedeljek, `.strict()`)
  → 400 z `{ message, errors }` (AC-6).
- Poizvedba: `prisma.shift.findMany` z
  `status: ShiftStatus.PUBLISHED`, `date` v `[weekStart, getWeekEnd(weekStart))`
  (AC-3); `select` samo `date`, `startTime`, `endTime` in
  `employee { firstName, lastName, email }`; `orderBy` `date`, `startTime`,
  `employee.lastName`, `employee.firstName`, `id` (AC-4).
- Vrstice: `[formatDate, formatTime(start), formatTime(end),
  "Ime Priimek", email]`; glava `Datum;Začetek;Konec;Zaposleni;E-pošta` (AC-2).
- Odgovor (AC-8): `Content-Type: text/csv; charset=utf-8`,
  `res.attachment("shiftflow-urnik-<weekStart>.csv")`, telo iz `toCsv`.
  Prazen teden → samo glava (AC-5).
- Napake: `try/catch` → `next(error)` (JSON kot drugod).
- Pot `/export` je registrirana pred morebitnimi parametriziranimi potmi.

### 3. Testi

- `backend/tests/csv.test.ts` (nov, enotski): navajanje `;`, `"`, prelomov,
  CSV injection (`=`, `+`, `-`, `@`), šumniki ostanejo nespremenjeni, BOM in
  `CRLF` v `toCsv` (AC-9).
- `backend/tests/shifts-export.test.ts` (nov, integracijski – vzorec iz
  `tests/unavailability.test.ts`, lastni uporabniki in izmene v tednu
  2033-03-07, pospravljanje v `after`):
  1. brez žetona 401, zaposleni 403 (AC-7)
  2. manjkajoč / neveljaven / ne-ponedeljek `weekStart` → 400 (AC-6)
  3. glave odgovora in ime datoteke (AC-8)
  4. glava + vrstice z ustreznimi vrednostmi in BOM (AC-2, AC-9)
  5. osnutki in izmene sosednjih tednov (nedelja prej, ponedeljek po) niso
     vključeni; nedelja izbranega tedna je vključena (AC-3)
  6. vrstni red po datumu, uri in priimku (AC-4)
  7. prazen teden → samo glava (AC-5)
  8. zaposleni z imenom, ki se začne z `=`, je zaščiten s `'` (AC-9)

  Ker druge testne datoteke lahko v isti bazi ustvarjajo izmene, testi
  preverjajo samo vrstice z e-pošto lastnih testnih uporabnikov
  (`randomUUID` v e-pošti), razen pri praznem tednu, ki uporabi teden
  2033-06-06. Obstoječi testi uporabljajo 2030, 2031, januar 2032 in
  januar 2033, zato se tedna ne prekrivata z njimi.

### 4. Dokumentacija

- Vrstica v tabeli **API** v `README.md`:
  `GET /api/shifts/export?weekStart=2030-02-04` | Vodja | Izvoz objavljenega
  tedna v CSV.
- Kratek opis v razdelku **Uporaba** (gumb »Izvozi CSV«).

## Frontend

### 5. API klic v `frontend/src/api/shifts.ts`

`exportWeeklyShiftsCsv(token, weekStart): Promise<Blob>`:
`apiFetch("/api/shifts/export?" + URLSearchParams)` z glavo
`Authorization`; ob `!response.ok` pokliče `readResponse` (vrže `ApiError`
s sporočilom backenda), sicer vrne `response.blob()` – blob ohrani BOM
(`response.text()` bi ga odstranil).

### 6. Čista logika `frontend/src/lib/csv-export.ts` (nov)

- `buildExportFileName(weekStart)` → `shiftflow-urnik-<weekStart>.csv`
  (frontend imena ne bere iz `Content-Disposition`, ker ta glava med
  domenama Netlify ↔ Azure brez `Access-Control-Expose-Headers` ni vidna).
- `countCsvDataRows(text)` → število vrstic brez glave (za obvestilo o
  praznem izvozu, AC-5).

### 7. UI na `frontend/src/pages/ManagerPage.tsx`

- Gumb **»Izvozi CSV«** v vrstici `publish-bar` ob gumbu »Objavi urnik«.
- Ob kliku: `exportWeeklyShiftsCsv` → `URL.createObjectURL(blob)` →
  začasna povezava `<a download>` → klik → `URL.revokeObjectURL` (AC-1).
- Med izvozom je gumb onemogočen (»Izvažanje …«).
- Po izvozu: obvestilo `role="status"` – »Izvoženih izmen: N.« ali
  »V izbranem tednu ni objavljenih izmen; izvožena je samo glava.« (AC-5).
- Napaka: `ApiError` 401 → `onUnauthorized()`; sicer sporočilo v obstoječem
  `error-message` (AC-10).

### 8. Testi (Vitest, okolje `node`)

- `frontend/src/lib/csv-export.test.ts`: ime datoteke; štetje vrstic
  (samo glava, več vrstic, z/brez končnega `CRLF`, z BOM).
- `frontend/src/api/shifts.test.ts` (nov): `exportWeeklyShiftsCsv` pokliče
  pravo pot z `weekStart` in glavo `Authorization`, vrne blob; ob 403/401
  vrže `ApiError` s sporočilom backenda (AC-10).

## ADR

`docs/adr/0010-format-izvoza-csv.md` (skill `nov-adr`): CSV na backendu,
ločilo `;`, UTF-8 z BOM, `CRLF`, zaščita pred CSV injection; obravnavane
možnosti: generiranje na frontendu, ločilo `,`, XLSX.

## Preverjanje

- backend: `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test`
- frontend: `npm.cmd run lint`, `npm.cmd test`, `npm.cmd run build`
- ročno: prijava kot `maja.vodja@example.com`, objava tedna, izvoz,
  odpiranje v Excelu (šumniki, stolpci)
- CI na PR: `lint`, `build`, `test` zeleni

## Tveganja

- **Vzporedni testi v isti bazi** – rešeno s filtriranjem po lastnih
  uporabnikih (glej 3).
- **Časovni pasovi** – datumi in ure so shranjeni kot `DATE`/`TIME` in se
  oblikujejo v UTC kot v obstoječih končnih točkah; ni pretvorbe.
- **CORS** – frontend ne potrebuje dodatnih izpostavljenih glav (ime datoteke
  sestavi sam), zato `app.ts` ostane nespremenjen.
