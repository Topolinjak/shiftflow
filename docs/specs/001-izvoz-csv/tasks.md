# Naloge 001 – Izvoz urnika v CSV

Izpeljano iz [plan.md](plan.md). Naloge izvajamo po vrsti; vsaka se zaključi
z zelenim lintom in testi dela, ki ga spreminja. `[P]` = lahko vzporedno s
prejšnjo nalogo.

## Backend (skill `nova-api-koncna-tocka`)

- [x] **T1 – CSV pomožni modul**
  `backend/src/lib/csv.ts`: `escapeCsvValue`, `toCsv` (`;`, `CRLF`, BOM,
  navajanje, zaščita pred CSV injection).
  *Kriteriji: AC-9*
- [x] **T2 – Enotski testi CSV modula**
  `backend/tests/csv.test.ts`.
  *Kriteriji: AC-9* · *Odvisno od: T1*
- [x] **T3 – Končna točka `GET /api/shifts/export`**
  V `backend/src/routes/shifts.ts`: validacija `weekQuerySchema`, poizvedba
  objavljenih izmen tedna, razvrščanje, glave `Content-Type` in
  `Content-Disposition`, telo iz `toCsv`.
  *Kriteriji: AC-2 – AC-8* · *Odvisno od: T1*
- [x] **T4 – Integracijski testi končne točke**
  `backend/tests/shifts-export.test.ts` (teden 2033-03-07, prazen teden
  2033-06-06): 401/403, 400, glave, vsebina + BOM, filter objavljenih in
  meje tedna, vrstni red, prazen teden, CSV injection.
  *Kriteriji: AC-2 – AC-9* · *Odvisno od: T3*
- [x] **T5 – Preverjanje backenda**
  `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test` v `backend/`.

## Frontend (skill `nova-frontend-funkcionalnost`)

- [x] **T6 – Čista logika izvoza** [P]
  `frontend/src/lib/csv-export.ts`: `buildExportFileName`,
  `countCsvDataRows`.
  *Kriteriji: AC-1, AC-5*
- [x] **T7 – API klic**
  `exportWeeklyShiftsCsv(token, weekStart)` v `frontend/src/api/shifts.ts`
  (`apiFetch`, `blob()`, napake prek `readResponse`).
  *Kriteriji: AC-1, AC-10*
- [x] **T8 – Testi frontenda**
  `frontend/src/lib/csv-export.test.ts`, `frontend/src/api/shifts.test.ts`.
  *Kriteriji: AC-1, AC-5, AC-10* · *Odvisno od: T6, T7*
- [x] **T9 – Gumb »Izvozi CSV« na `ManagerPage`**
  Prenos prek `URL.createObjectURL`, stanje »Izvažanje …«, obvestilo o
  številu izmen ali praznem izvozu, obravnava 401 in drugih napak.
  *Kriteriji: AC-1, AC-5, AC-10* · *Odvisno od: T6, T7*
- [x] **T10 – Preverjanje frontenda**
  `npm.cmd run lint`, `npm.cmd test`, `npm.cmd run build` v `frontend/`.

## Dokumentacija (skill `nov-adr`)

- [x] **T11 – ADR 0010 Format izvoza CSV** [P]
  `docs/adr/0010-format-izvoza-csv.md` + vrstica v `docs/adr/README.md`.
- [x] **T12 – README**
  Vrstica v tabeli API in opis v razdelku Uporaba.

## Zaključek

- [x] **T13 – Ročni pregled**
  Lokalni zagon, prijava kot vodja, objava in izvoz tedna, odpiranje CSV v
  Excelu (stolpci, šumniki), prazen teden. Izvede uporabnik.
- [x] **T14 – Pull request** (PR #10)
  Commit in push (uporabnik), PR v `Topolinjak/shiftflow:main` prek GitHub
  MCP z opisom: orodje in model, uporabljeni skilli, število posegov,
  dopolnitve AGENTS.md/skillov; CI zelen.
