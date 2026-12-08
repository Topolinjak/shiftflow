# AGENTS.md – ShiftFlow

Navodila za kodirne agente. ShiftFlow je spletna aplikacija za tedenske urnike
izmen, nerazpoložljivost in menjave izmen (vlogi `EMPLOYEE`, `MANAGER`).
Jezik uporabniškega vmesnika, sporočil o napakah, testov in dokumentacije je
**slovenščina**; imena v kodi (spremenljivke, funkcije, tipi) so angleška.

## Struktura

- `frontend/` – React 19 + TypeScript + Vite. `src/api/` klici API-ja
  (vedno prek `apiFetch()` iz `src/api/client.ts`), `src/pages/` strani,
  `src/components/` komponente, `src/auth/` prijava in `ProtectedRoute`,
  `src/lib/` čista logika. Poti so v `src/App.tsx`.
- `backend/` – Node.js + Express 5 + TypeScript (CommonJS, uvozi s `.js`).
  `src/routes/` routerji, `src/validation/` Zod sheme, `src/lib/` pomožna
  logika, `src/services/` transakcijska logika, `src/middleware/auth.ts`
  JWT + vloge. Routerje registriramo v `src/app.ts`.
- `backend/prisma/` – `schema.prisma`, `migrations/`, `seed.ts`.
  Generiran klient je v `backend/src/generated/prisma/` (ni v Gitu).
- `backend/tests/` – integracijski API testi (node:test + supertest, prava baza).
- `docs/` – dokumentacija (glej spodaj), `docs/specs/NNN-<ime>/` specifikacije.
- `.github/workflows/ci-cd.yml` – CI/CD (lint, build, test, deploy).
- `.claude/` – nastavitve agenta, skilli, hooki; `mcp-server/` – lasten MCP strežnik.

## Dokumentacija – kdaj jo preberi

| Datoteka | Preberi, ko … |
| --- | --- |
| `docs/05-uporabniske-zgodbe.md` | implementiraš ali spreminjaš funkcionalnost (US-xx, sprejemni kriteriji) |
| `docs/03-podatkovni-model.md` | se dotikaš entitet ali Prisma sheme |
| `docs/04-arhitektura-in-tehnoloski-sklad.md` | dodajaš novo plast, knjižnico ali vzorec |
| `docs/adr/` | sprejemaš arhitekturno odločitev (preveri, da je ne kršiš; nova → nov ADR) |
| `docs/06-wireframes.md`, `docs/wireframes/` | gradiš ali spreminjaš UI |
| `docs/08-pregled-projekta.md` | potrebuješ stanje MVP in znane težave |
| `docs/specs/NNN-*/` | delaš na funkcionalnosti po specifikacijskem toku |
| `README.md` | potrebuješ opis API-ja ali lokalnega zagona |

## Ukazi

Ukazi so za PowerShell (Windows: `npm.cmd`); na Linux/macOS uporabi `npm`.

```powershell
# Enkratna priprava (iz korena)
Copy-Item .env.example .env; Copy-Item backend/.env.example backend/.env   # nato izpolni vrednosti
docker compose up -d          # PostgreSQL; počakaj na (healthy): docker compose ps
docker compose exec database psql -U shiftflow -d postgres -c "CREATE DATABASE shiftflow_api_test;"

# Backend
cd backend
npm.cmd ci
npm.cmd exec -- prisma generate
npm.cmd exec -- prisma migrate deploy
npm.cmd exec -- prisma db seed
npm.cmd run dev               # http://localhost:3000, /api/health
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test                  # potrebuje bazo shiftflow_api_test (Docker)

# Frontend
cd frontend
npm.cmd ci
npm.cmd run dev               # http://localhost:5173 (proxy /api → :3000)
npm.cmd run lint
npm.cmd test                  # Vitest
npm.cmd run build             # tsc -b + vite build

cd mcp-server; npm.cmd ci; npm.cmd run typecheck; npm.cmd test   # MCP, brez builda
```

Vitest javi "failed to find the current suite", če pot začne z malim `c:\`
(terminal VS Code) – poženi iz poti z velikim `C:\`.
Če backend testi javijo `P1001: Can't reach database server`, baza ne teče:
`docker compose up -d` in počakaj na `(healthy)` (`docker compose ps`).

## Pravilo pred oddajo spremembe

Preden rečeš, da je naloga končana, ali predlagaš commit, **poženi lint in
teste za vsak del, ki si ga spremenil**:

- backend: `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test`
- frontend: `npm.cmd run lint`, `npm.cmd test`, `npm.cmd run build`
- mcp-server: `npm.cmd run typecheck`, `npm.cmd test`

Če kaj pade, popravi in ponovi. Ne izklapljaj pravil ESLint, ne dodajaj
`// eslint-disable` in ne briši ali preskakuj testov, da bi bili zeleni.
CI (`lint`, `build`, `test`) je obvezen za merge v `main`.

## Konvencije

- TypeScript strict; brez `any`, raje `unknown` + zoženje tipov.
- Nevidnih znakov (BOM, nedeljivi presledek, ničelna širina) ne piši
  dobesedno: v kodi ubežni zapis `"\uFEFF"`, v testih
  `String.fromCharCode(0xfeff)`. Dobesedni znak je pri pregledu neviden in
  ga ESLint (`no-irregular-whitespace`) zavrne.
- Datoteke: `kebab-case.ts` (backend, `frontend/src/api`, `lib`);
  React komponente in strani `PascalCase.tsx` (`XxxPage.tsx`).
- Backend endpoint: Zod shema v `src/validation/<vir>.ts` (`.strict()`),
  router v `src/routes/<vir>.ts`, `requireAuth` + `requireRole`,
  napake kot `{ message: "…" }` (400 z `errors`, 401, 403, 404, 409),
  `try/catch` → `next(error)`. Datumi `YYYY-MM-DD`, ure `HH:mm`
  (`lib/shift-time.ts`). Več zapisov hkrati → transakcija.
- Frontend: klic API-ja v `src/api/<vir>.ts` (`apiFetch` + `readResponse`),
  žeton iz `useAuth()`, nova stran v `App.tsx` za `ProtectedRoute`.
- Testi: backend `backend/tests/<vir>.test.ts`, frontend `src/**/*.test.ts`
  (okolje `node`, brez DOM – čisto logiko izloči v `src/lib/` ali `src/api/`).
  Imena testov v slovenščini opisujejo pričakovano vedenje.
- Commiti: Conventional Commits v slovenščini (`feat: …`, `fix: …`,
  `docs: …`, `ci: …`, `chore: …`). Vsaka sprememba v svoji veji + PR v
  `Topolinjak/shiftflow:main` (nikoli v upstream `matejadju/shiftflow`).

## Nova funkcionalnost – specifikacijski tok

`docs/specs/NNN-<ime>/`: `spec.md` (zahteve, sprejemni kriteriji AC-n) →
`plan.md` (tehnični načrt; **počakaj na potrditev uporabnika**) →
`tasks.md` (naloge z AC in odvisnostmi; sproti jih odkljukaj) →
implementacija s skilli → PR (orodje, model, uporabljeni skilli, posegi).

## Skilli (`.claude/skills/`)

- `nova-api-koncna-tocka` – nov REST endpoint (validacija, router, testi, README).
- `nova-frontend-funkcionalnost` – nov API klic, stran/komponenta in test na frontendu.
- `nov-adr` – zapis arhitekturne odločitve v `docs/adr/`.

## Brez izrecne potrditve uporabnika NE spreminjaj

- `backend/prisma/migrations/**` (obstoječih migracij nikoli ne urejaj) in
  `backend/prisma/schema.prisma`
- `.github/workflows/**`
- `.env`, `.env.*`, `compose.yaml`, `backend/prisma.config.ts`
- `.claude/settings.json`, `.mcp.json`, ta datoteka (`AGENTS.md`)
- `package.json` odvisnosti (dodajanje/nadgradnja paketov) in `package-lock.json`
- sprejetih ADR-jev v `docs/adr/` (spremembo zapiši kot nov ADR)

Ne izvajaj `git commit`, `git push` ali odpiranja PR-jev, razen če uporabnik
to izrecno zahteva.

## Varnostne omejitve (`.claude/settings.json`)

- **deny branje/urejanje**: `.env` datoteke (razen `*.example`), `*.pem`,
  `*.key`, `*.p12`, `*.pfx`, `*.PublishSettings`.
- **deny ukazi**: `rm -rf`, `git push --force`/`-f`, `git reset --hard`,
  `git clean -f`, `docker compose down -v` (zbriše bazo), `prisma migrate reset`.
- **ask (potrditev)**: urejanje datotek iz seznama zgoraj, `git push`,
  `git commit`, `prisma migrate dev`, `npm install <paket>`.
- **Hook** `.claude/hooks/lint-changed.mjs`: po vsakem Edit/Write izvorne
  datoteke v `frontend/` ali `backend/` zažene `eslint --fix` samo na tej
  datoteki; preostale napake vrne agentu, ki jih mora popraviti.
- **MCP** (`.mcp.json`): `github` (žeton iz `GITHUB_PAT`) in `shiftflow`
  (`mcp-server/`, geslo iz `SHIFTFLOW_AGENT_PASSWORD`; `publish_week` samo na
  izrecno zahtevo). Skrivnosti nikoli ne zapisuj v repozitorij ali v izhod.
