# ShiftFlow

[![CI/CD](https://github.com/Topolinjak/shiftflow/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/Topolinjak/shiftflow/actions/workflows/ci-cd.yml)

Spletna aplikacija za organizacijo delovnih izmen v manjših podjetjih.

**Nameščena aplikacija:** https://shiftflow-gt.netlify.app
(API: https://shiftflow-api-gt-bwekgcbqfea7aeet.centralindia-01.azurewebsites.net/api/health)

## Funkcionalnosti

- Prijava z JWT, preverjanje vlog, zaščitene strani in odjava.
- Priprava, dodeljevanje in objava tedenskega urnika za vodjo.
- Koledarski pregled lastnih objavljenih izmen zaposlenega.
- API za dodajanje, pregled in brisanje lastne nerazpoložljivosti.
- Obrazec, pregled in brisanje lastne nerazpoložljivosti.
- Preprečevanje podvojenih in prekrivajočih obdobij nerazpoložljivosti.
- API za oddajo zahtev za menjavo, izbor sodelavca in pregled lastnih zahtev.
- Predlog menjave iz osebnega koledarja z izbiro sodelavca in prikazom odprte zahteve.
- API za sprejem ali zavrnitev zahteve s strani izbranega prevzemnika.
- Pregled prejetih zahtev ter sprejem ali zavrnitev predloga menjave.
- API za odločitev vodje o sprejeti menjavi s preverjanjem konfliktov in transakcijsko posodobitvijo urnika.
- Pregled sprejetih zahtev ter potrditev ali zavrnitev menjave v vmesniku vodje.

## Tehnologije

React, TypeScript, Vite, Express, PostgreSQL, Prisma, JWT, bcrypt in Zod.

- `frontend/` – uporabniški vmesnik.
- `backend/` – REST API, poslovna logika in migracije.
- `docs/` – projektna dokumentacija.

## Lokalni zagon

Potrebujemo Node.js 24, npm, Git in zagnan Docker Desktop.
Spodnji ukazi so za Windows PowerShell.

### 1. Konfiguracija

Ob prvi pripravi iz glavne mape kopiramo predlogi:

```powershell
Copy-Item .env.example .env
Copy-Item backend/.env.example backend/.env
```

V glavni `.env` nastavimo:

```dotenv
POSTGRES_PASSWORD=YOUR_DATABASE_PASSWORD
```

V `backend/.env` nastavimo:

```dotenv
PORT=3000
FRONTEND_URL=http://localhost:5173
DATABASE_URL=postgresql://shiftflow:YOUR_DATABASE_PASSWORD@localhost:5432/shiftflow?schema=public
SEED_PASSWORD=YOUR_LOCAL_TEST_PASSWORD
JWT_SECRET=YOUR_GENERATED_SECRET
```

Geslo v `DATABASE_URL` mora ustrezati geslu PostgreSQL.
Posebne znake v povezovalnem URL-ju URL-kodiramo.
`SEED_PASSWORD` mora imeti najmanj 12 znakov.

Naključen ključ za `JWT_SECRET` ustvarimo z ukazom:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Datotek `.env` in skrivnosti ne vključujemo v Git.
Obstoječih konfiguracij ob ponovnem zagonu ne prepisujemo.

### 2. Baza in backend

Iz glavne mape:

```powershell
docker compose up -d
docker compose ps
```

Ko baza doseže stanje `healthy`, nadaljujemo:

```powershell
cd backend
npm.cmd ci
npm.cmd exec -- prisma generate
npm.cmd exec -- prisma migrate deploy
npm.cmd exec -- prisma db seed
npm.cmd run dev
```

API deluje na `http://localhost:3000`.
Endpoint `/api/health` preverja dosegljivost API-ja.

Migracije in seed pripravijo tudi prazno bazo.
Generirani Prisma klient ni v Git, zato ga ustvarimo z `prisma generate`.

### 3. Frontend

V drugem terminalu iz glavne mape:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Aplikacijo odpremo na `http://localhost:5173`.

## Uporaba

| Testni uporabnik | Vloga |
| --- | --- |
| maja.vodja@example.com | Vodja |
| ana.novak@example.com | Zaposleni |
| luka.kovac@example.com | Zaposleni |

Novi uporabniki dobijo geslo iz `SEED_PASSWORD`, shranjeno z bcrypt.
Ponovljen seed ne podvoji uporabnikov in ne spremeni obstoječih gesel.

Osvežitev iste kartice ohrani prijavo. Po odjavi ali poteku žetona
je potrebna ponovna prijava.

Vodja izbere »Pregled za vodjo«, določi teden, doda osnutke izmen
in jih objavi. Konec izmene mora biti po začetku.
Z gumbom »Izvozi CSV« prenese objavljene izmene izbranega tedna
v datoteko CSV, ki jo odpre v Excelu.

Zaposleni izbere »Moje izmene«. Koledar prikazuje samo njegove
objavljene izmene ter omogoča preklapljanje med tedni.
Nad koledarjem je seštevek načrtovanih ur izbranega tedna
(npr. »Načrtovane ure: 37 h 30 min · Število izmen: 5«).
Za prazen teden se prikaže obvestilo.

Zaposleni prek »Moja nerazpoložljivost« vnese datum in časovni interval,
pregleda svoje vnose ter jih odstrani s potrditvijo.
Konec mora biti po začetku. Prekrivajoči vnosi istega zaposlenega
so zavrnjeni z odgovorom 409; stični intervali so dovoljeni.
Zaščita velja tudi ob sočasnih zahtevah.

Zaposleni v koledarju izbere »Predlagaj menjavo«, določi sodelavca
in pošlje zahtevo. Pri izmeni se prikaže status »V čakanju«.
Dokler je zahteva odprta, nova oddaja za isto izmeno ni na voljo.
Oddaja zahteve še ne spremeni urnika.

Zaposleni prek »Prejete zahteve« pregleda predloge sodelavcev.
Na čakajočo zahtevo odgovori z »Sprejmi« ali »Zavrni«.
Sprejeta zahteva čaka na vodjo; odgovor še ne spremeni urnika.

Vodja prek »Potrditev menjav« pregleda sprejete zahteve.
Potrditev preveri konflikte in posodobi dodelitev izmene.
Ob konfliktu se prikaže razlog, zavrnitev pa ohrani obstoječi urnik.
Po uspešni odločitvi zahteva izgine s seznama za odločanje.

## API

Zaščitene poti zahtevajo glavo `Authorization: Bearer <žeton>`.

| Metoda in pot | Dostop | Namen |
| --- | --- | --- |
| `GET /api/health` | Javno | Dosegljivost API-ja |
| `POST /api/auth/login` | Javno | Prijava |
| `GET /api/auth/me` | Prijavljen uporabnik | Podatki uporabnika |
| `GET /api/shifts/employees` | Vodja | Seznam zaposlenih |
| `POST /api/shifts` | Vodja | Ustvarjanje osnutka |
| `GET /api/shifts?weekStart=2030-02-04` | Vodja | Tedenski urnik |
| `POST /api/shifts/publish` | Vodja | Objava tedna |
| `GET /api/shifts/export?weekStart=2030-02-04` | Vodja | Izvoz objavljenih izmen tedna v CSV |
| `GET /api/me/shifts?weekStart=2030-02-04` | Zaposleni | Lastne objavljene izmene tedna in seštevek načrtovanih minut (`totalMinutes`) |
| `GET /api/me/unavailability` | Zaposleni | Lastna nerazpoložljivost |
| `POST /api/me/unavailability` | Zaposleni | Dodajanje nerazpoložljivosti |
| `DELETE /api/me/unavailability/:id` | Zaposleni | Brisanje lastnega vnosa |
| `GET /api/swap-requests/recipients` | Zaposleni | Izbor sodelavca |
| `POST /api/swap-requests` | Zaposleni | Oddaja zahteve za menjavo |
| `GET /api/swap-requests` | Zaposleni | Poslane in prejete zahteve |
| `PATCH /api/swap-requests/:id/respond` | Izbrani prevzemnik | Sprejem ali zavrnitev zahteve |

Datumi imajo obliko `YYYY-MM-DD`, ure pa `HH:mm`.
`weekStart` mora biti ponedeljek.

- Prijava sprejme `email` in `password`.
- Ustvarjanje izmene sprejme `employeeId`, `date`, `startTime` in `endTime`.
- Objava sprejme `weekStart`.
- Izvoz CSV sprejme `weekStart` in vrne datoteko `shiftflow-urnik-<weekStart>.csv`
  s stolpci `Datum;Začetek;Konec;Zaposleni;E-pošta` (UTF-8 z BOM, ločilo `;`).
  Vključene so samo objavljene izmene tedna; prazen teden vrne samo glavo.
- Nerazpoložljivost sprejme `date`, `startTime` in `endTime`.
- Osebne poti določijo zaposlenega iz prijave.
- Oddaja zahteve sprejme `shiftId` in `recipientId`. Zaposleni lahko predlaga samo svojo objavljeno izmeno drugemu zaposlenemu.
- Nova zahteva dobi status `PENDING`; urnik ostane nespremenjen.
- Za isto izmeno je dovoljena največ ena odprta zahteva (`PENDING` ali `ACCEPTED`), sicer API vrne 409.
- Zahtevo vidita samo predlagatelj in prevzemnik.
- Odgovor na zahtevo sprejme `decision` z vrednostjo `ACCEPT` ali `REJECT`.
- Odgovori lahko samo izbrani prevzemnik in samo na zahtevo v stanju
- `PENDING`. Sprejem nastavi `ACCEPTED`, zavrnitev pa `REJECTED`.
- Urnik v obeh primerih ostane nespremenjen; sprejeta zahteva čaka na vodjo.
- Ponoven ali sočasen drugi odgovor je zavrnjen z odgovorom 409.
- Odločitev vodje sprejme `decision`: `APPROVE` ali `REJECT`.
- Odločanje je dovoljeno samo za status `ACCEPTED`.
- Pred potrditvijo sistem preveri lastništvo in objavljenost izmene, vlogo prevzemnika, prekrivanje z njegovimi izmenami in nerazpoložljivost.
Konflikt vrne 409 z razlogom, brez spremembe zahteve ali urnika.
Uspešna potrditev v eni transakciji spremeni zaposlenega na izmeni in status zahteve v `APPROVED`. Zavrnitev nastavi `REJECTED`, urnik pa ostane nespremenjen.

## Preverjanje

Iz glavne mape:

```powershell
npm.cmd --prefix backend run typecheck
npm.cmd --prefix backend run build
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run lint
```

Za API teste enkrat ustvarimo ločeno bazo:

```powershell
docker compose exec database psql -U shiftflow -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE shiftflow_api_test;"
```

Če baza že obstaja, tega koraka ne ponavljamo. Teste zaženemo:

```powershell
npm.cmd --prefix backend run test
```

Skripta uporabi konfiguracijo iz `backend/.env`, pripravi migracije
in seed v `shiftflow_api_test` ter izvede teste.
Razvojne baze `shiftflow` ne spreminja.
HTTP strežnika ni treba posebej zagnati.

## Zaustavitev

Frontend in backend ustavimo s `Ctrl+C`.
Iz glavne mape ustavimo bazo:

```powershell
docker compose down
```

Podatki ostanejo v Docker volume-u. Sprememba gesla v `.env`
ne spremeni gesla že inicializirane baze.

## CI/CD

Pipeline je opisan v [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml)
in se zažene ob vsakem pull requestu ter ob pushu na `main`.

| Faza | Kaj naredi |
| --- | --- |
| `lint` | ESLint za frontend in backend; pade ob vsaki napaki. |
| `build` | Zgradi frontend (Vite, URL API-ja iz `VITE_API_URL`) in backend (`tsc`) z npm predpomnilnikom ter naloži artefakta `frontend-dist` in `backend-package`. |
| `test` | Vitest za frontend in integracijski testi `node:test` za backend na PostgreSQL servisnem kontejnerju; poročili o pokritosti sta artefakta. |
| `deploy` | Samo ob pushu na `main` po uspešnih `lint`, `build` in `test`: prenese artefakte (brez ponovne gradnje), izvede `prisma migrate deploy`, namesti backend na Azure App Service in frontend na Netlify ter preveri `/api/health`. |

Produkcijska baza PostgreSQL teče na Neon. Skrivnosti (povezava do baze,
publish profile, Netlify žeton) so shranjene v GitHub okolju `production`.
Veja `main` je zaščitena: združitev zahteva PR z uspešnimi preverjanji
`lint`, `build` in `test`.

## Razvojni proces

Za vsako nalogo uporabljamo ločeno vejo in GitHub Issue.
Spremembe vključujemo v `main` prek PR z opisom, preverjanjem
in povezavo `Closes #<številka>`.

Napredek spremljamo v GitHub Projects: To Do → Doing → Done.

## Agentno programiranje

Projekt je pripravljen za delo s kodirnim agentom **Claude Code**
(model Claude Opus 5.5). Agent v repozitoriju najde navodila, kontekst,
ponovljive postopke, povratne informacije (lint, testi) in dostop do GitHuba.

### Zagon

1. Namestimo Claude Code (CLI `npm install -g @anthropic-ai/claude-code`
   ali razširitev za VS Code) in se prijavimo.
2. Za GitHub MCP ustvarimo fine-grained Personal Access Token (samo
   repozitorij `Topolinjak/shiftflow`; Contents: read, Pull requests in
   Issues: read & write, Actions: read) in ga shranimo v okoljsko
   spremenljivko, nikoli v repozitorij:

   ```powershell
   [Environment]::SetEnvironmentVariable("GITHUB_PAT", "<žeton>", "User")
   ```

3. Pripravimo lokalno okolje po razdelku [Lokalni zagon](#lokalni-zagon)
   (Docker baza je potrebna za backend teste).
4. V korenu repozitorija zaženemo `claude` (ali odpremo mapo v VS Code),
   ob prvem zagonu odobrimo MCP strežnik `github` iz `.mcp.json` in
   povezavo preverimo z ukazom `/mcp`.

Funkcionalnosti razvijamo po specifikacijskem toku v `docs/specs/NNN-<ime>/`:
`spec.md` (zahteve in sprejemni kriteriji) → `plan.md` (tehnični načrt, ki ga
pregleda človek) → `tasks.md` (naloge) → implementacija s testi → PR.

### Datoteke za agenta

| Datoteka | Namen |
| --- | --- |
| `AGENTS.md` | Glavna navodila: ukazi, struktura, dokumentacija, konvencije, pravilo lint + testi, zaščitene datoteke, varnostne omejitve. |
| `CLAUDE.md` | Za Claude Code; vsebuje samo `@AGENTS.md`. |
| `.claude/settings.json` | Dovoljenja (`allow`/`ask`/`deny`): prepoved branja `.env` in ključev, nevarnih ukazov (`rm -rf`, `git push --force` …), potrditev za migracije, workflowe in odvisnosti; registracija hooka. |
| `.claude/hooks/lint-changed.mjs` | Hook po Edit/Write: `eslint --fix` na spremenjeni datoteki v `frontend/` ali `backend/`, preostale napake vrne agentu. |
| `.claude/skills/nova-api-koncna-tocka/` | Skill: nov REST endpoint z validacijo, testi in dokumentacijo. |
| `.claude/skills/nova-frontend-funkcionalnost/` | Skill: nov API klic, stran/komponenta in Vitest testi. |
| `.claude/skills/nov-adr/` | Skill: nov ADR v `docs/adr/` po predlogi MADR. |
| `.mcp.json` | MCP strežnika: GitHub (žeton iz `GITHUB_PAT`) in `shiftflow` (lasten, poverilnice iz `SHIFTFLOW_AGENT_*`). |
| `mcp-server/` | Lasten MCP strežnik, prek katerega agent uporablja aplikacijo (orodja `list_employees`, `get_week_schedule`, `create_shift`, `publish_week`, vir `shiftflow://data-model`); glej [mcp-server/README.md](mcp-server/README.md). |
| `docs/specs/` | Specifikacije funkcionalnosti (spec, plan, tasks). |
| `docs/`, `docs/adr/` | Obstoječa dokumentacija in arhitekturne odločitve, na katere kaže `AGENTS.md`. |

## Dokumentacija

- [Zasnova rešitve](docs/01-zasnova-resitve.md)
- [Funkcionalnosti in obseg](docs/02-funkcionalnosti-in-obseg.md)
- [Podatkovni model](docs/03-podatkovni-model.md)
- [Arhitektura in tehnologije](docs/04-arhitektura-in-tehnoloski-sklad.md)
- [Uporabniške zgodbe](docs/05-uporabniske-zgodbe.md)
- [Wireframe-i](docs/06-wireframes.md)
- [Arhitekturne odločitve](docs/adr/README.md)
- [Preverjanje MVP](docs/07-preverjanje-mvp.md)
- [Pregled prevzetega projekta](docs/08-pregled-projekta.md)