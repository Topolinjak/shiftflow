# Naloge 002 – Izračun načrtovanih delovnih ur

Izpeljano iz [plan.md](plan.md). Naloge izvajamo po vrsti; vsaka se zaključi
z zelenim lintom in testi dela, ki ga spreminja. `[P]` = lahko vzporedno s
prejšnjo nalogo.

## Backend (skill `nova-api-koncna-tocka`)

- [x] **T1 – Trajanje izmene**
  `backend/src/lib/shift-time.ts`: `getDurationMinutes(startTime, endTime)`.
  *Kriteriji: AC-2*
- [x] **T2 – Seštevek v odgovoru**
  `backend/src/routes/my-shifts.ts`: `totalMinutes` v odgovoru
  `GET /api/me/shifts`; filter, razvrščanje, validacija in pravice ostanejo.
  *Kriteriji: AC-2, AC-3, AC-4, AC-7* · *Odvisno od: T1*
- [x] **T3 – Integracijski testi**
  `backend/tests/my-shifts.test.ts`: obstoječa testa preverita
  `totalMinutes` (960, prazen teden 0); nov test različnih trajanj
  (teden 2030-05-06, 555 min); nov test potrjene menjave
  (teden 2030-05-13, 240 → 0 in 0 → 240).
  *Kriteriji: AC-2 – AC-5, AC-7* · *Odvisno od: T2*
- [x] **T4 – Preverjanje backenda**
  `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test` v `backend/`.

## Frontend (skill `nova-frontend-funkcionalnost`)

- [x] **T5 – Oblikovanje trajanja** [P]
  `frontend/src/lib/week.ts`: `formatDuration(minutes)`.
  *Kriteriji: AC-6*
- [x] **T6 – API klic**
  `frontend/src/api/my-shifts.ts`: tip `MyWeek`, `getMyShifts` vrne
  `shifts` in `totalMinutes`.
  *Kriteriji: AC-1* · *Odvisno od: T2 (oblika odgovora)*
- [x] **T7 – Prikaz na strani »Moje izmene«**
  `frontend/src/pages/MySchedulePage.tsx`: vrstica »Načrtovane ure: … ·
  Število izmen: …« pod naslovom tedna; ob napaki skrita.
  *Kriteriji: AC-1, AC-4* · *Odvisno od: T5, T6*
- [x] **T8 – Testi frontenda**
  `frontend/src/lib/week.test.ts` (primeri AC-6),
  `frontend/src/api/my-shifts.test.ts` (nov).
  *Kriteriji: AC-1, AC-4, AC-6* · *Odvisno od: T5, T6*
- [x] **T9 – Preverjanje frontenda**
  `npm.cmd run lint`, `npm.cmd test`, `npm.cmd run build` v `frontend/`.

## Dokumentacija

- [x] **T10 – README** [P]
  Tabela API: opis `GET /api/me/shifts` dopolnjen s `totalMinutes`.

## Zaključek

- [x] **T11 – Ročni pregled**
  Lokalni zagon, prijava kot zaposleni, teden z izmenami (seštevek se
  ujema s koledarjem), prazen teden (`0 h`). Izvede uporabnik.
- [x] **T12 – Pull request** (PR #12)
  Commit in push (uporabnik), PR v `Topolinjak/shiftflow:main` prek GitHub
  MCP z opisom: orodje in model, uporabljeni skilli, število posegov,
  dopolnitve AGENTS.md/skillov; CI zelen.
