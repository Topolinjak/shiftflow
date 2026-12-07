# Tehnični načrt 002 – Izračun načrtovanih delovnih ur

* Specifikacija: [spec.md](spec.md)
* Status: Potrjeno (pregledal uporabnik 2026-12-07)
* Datum: 2026-12-07
* Skilli: `nova-api-koncna-tocka` (backend – razširitev odgovora obstoječe
  končne točke, testi, README), `nova-frontend-funkcionalnost` (frontend)

## Povzetek pristopa

Obstoječi `GET /api/me/shifts?weekStart=…` že vrne natanko tiste izmene, ki
jih seštevamo (lastne, objavljene, v tednu). Backend jim doda polje
`totalMinutes`; frontend ga oblikuje in prikaže na strani »Moje izmene«.
Nove končne točke, sprememb Prisma sheme, migracij, novih odvisnosti in ADR-ja
**ni** (odločitev ne uvaja novega vzorca).

## Backend

### 1. `backend/src/lib/shift-time.ts` – nova funkcija

`getDurationMinutes(startTime: Date, endTime: Date): number` –
`(endTime − startTime) / 60000`. Ure so shranjene kot `TIME` na dnevu
1970-01-01 (UTC), validacija pa zagotavlja `endTime > startTime`, zato
izmen čez polnoč ni in rezultat je vedno pozitivno celo število minut.

### 2. `backend/src/routes/my-shifts.ts`

- Po obstoječi poizvedbi (filter, `select`, `orderBy` ostanejo nespremenjeni):
  `totalMinutes = shifts.reduce((sum, s) => sum + getDurationMinutes(s.startTime, s.endTime), 0)`.
- Odgovor: `{ weekStart, shifts, totalMinutes }` (AC-2, AC-4). Validacija,
  401/403/400 in `try/catch → next(error)` ostanejo, kot so (AC-7).

### 3. Testi – `backend/tests/my-shifts.test.ts` (dopolnitev)

Obstoječi podatki tedna 2030-02-04 imajo dve lastni objavljeni izmeni
08:00–16:00, osnutek, izmeno drugega zaposlenega in izmeni v sosednjih
tednih – ravno primeri za AC-3.

1. Obstoječi test »Zaposleni vidi samo lastne …« preveri še
   `totalMinutes === 960` (2 × 8 h; osnutek, tuja izmena in sosednja tedna
   niso šteti – AC-2, AC-3).
2. Obstoječi test »Teden brez izmen …« pričakuje
   `{ weekStart, shifts: [], totalMinutes: 0 }` (AC-4).
3. **Nov test** »Seštevek upošteva različna trajanja izmen«: v novem tednu
   **2030-05-06** (ni uporabljen v drugih testih) izmeni 06:30–14:00 in
   22:00–23:45 → `totalMinutes === 450 + 105 = 555` (preveri minute, ne
   samo cele ure).
4. **Nov test** »Po potrjeni menjavi se seštevek posodobi pri obeh«
   (AC-5): v tednu **2030-05-13** ima predlagatelj izmeno 08:00–12:00
   (240 min), prevzemnik nobene; zapis `SwapRequest` s statusom `ACCEPTED`
   ustvarimo neposredno v bazi (kot v `manager-swaps.test.ts`), vodja ga
   potrdi prek `PATCH /api/manager/swap-requests/:id/decision` (`APPROVE`). Nato
   predlagatelj dobi `totalMinutes: 0`, prevzemnik `240`. Zapis
   `SwapRequest` se v `after` pobriše pred izmenami.

## Frontend

### 4. API – `frontend/src/api/my-shifts.ts`

- Nov tip `MyWeek = { weekStart: string; shifts: MyShift[]; totalMinutes: number }`.
- `getMyShifts` vrne celoten `MyWeek` namesto samo `shifts` (edini klicatelj
  je `MySchedulePage`).

### 5. Čista logika – `frontend/src/lib/week.ts`

`formatDuration(minutes: number): string` (AC-6):
`0` → `0 h`, `45` → `0 h 45 min`, `2250` → `37 h 30 min`, `2400` → `40 h`.

### 6. UI – `frontend/src/pages/MySchedulePage.tsx`

- `WeekCalendar` shrani še `totalMinutes`.
- Pod naslovom tedna, ko so podatki naloženi, vrstica
  `<p>Načrtovane ure: <strong>37 h 30 min</strong> · Število izmen: 5</p>`
  (AC-1); pri praznem tednu `Načrtovane ure: 0 h · Število izmen: 0`
  (AC-4). Ob napaki nalaganja se vrstica ne prikaže.
- Po uspešni oddaji zahteve za menjavo se seštevek ne spremeni (izmena
  ostane predlagatelju do potrditve vodje).

### 7. Testi (Vitest, okolje `node`)

- `frontend/src/lib/week.test.ts`: primeri iz AC-6.
- `frontend/src/api/my-shifts.test.ts` (nov, vzorec iz `api/shifts.test.ts`):
  `getMyShifts` pokliče `/api/me/shifts?weekStart=…` z glavo
  `Authorization` in vrne `shifts` ter `totalMinutes`; ob 401 vrže
  `ApiError`.

## Dokumentacija

- `README.md`, tabela API: opis `GET /api/me/shifts` dopolnjen z
  »… in seštevek načrtovanih minut (`totalMinutes`)«.
- `docs/05-uporabniske-zgodbe.md` ostane nespremenjen (zgodba je že opisana).

## Preverjanje

- backend: `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test`
- frontend: `npm.cmd run lint`, `npm.cmd test`, `npm.cmd run build`
- ročno: prijava kot zaposleni iz seeda, teden z objavljenimi izmenami →
  seštevek se ujema z izmenami v koledarju; prazen teden → `0 h`
- CI na PR: `lint`, `build`, `test` zeleni

## Tveganja

- **Vzporedni testi v isti bazi** – nova testa uporabljata neuporabljena
  tedna 2030-05-06 in 2030-05-13 ter lastne testne uporabnike; seštevek je
  vedno samo za prijavljenega uporabnika, zato tuje izmene nanj ne vplivajo.
- **Združljivost** – obstoječa polja odgovora ostanejo; edini odjemalec je
  frontend v istem PR-ju.
