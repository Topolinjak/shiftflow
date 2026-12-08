# ShiftFlow MCP strežnik

MCP strežnik, prek katerega kodirni agent (npr. Claude Code) **uporablja**
aplikacijo ShiftFlow: pregleda zaposlene in tedenski urnik, ustvari izmene in
objavi teden. Strežnik teče lokalno (transport **stdio**) in kliče obstoječi
REST API backenda – lokalnega ali nameščenega na Azure.

- Uradni SDK: [`@modelcontextprotocol/sdk`](https://github.com/modelcontextprotocol/typescript-sdk) (TypeScript), validacija vhodov z `zod`.
- Brez build koraka: Node.js ≥ 23.6 TypeScript poganja neposredno
  (`node src/index.ts`).
- Agent se v backend prijavi z **ločenim računom** `agent@shiftflow.local`
  (vloga `MANAGER`) prek obstoječega `POST /api/auth/login`. Ob poteku
  žetona (1 h) se samodejno prijavi znova.

## Zagon

### 1. Račun agenta

V `backend/.env` nastavi geslo agenta (najmanj 12 znakov) in zaženi seed;
račun se ustvari samo, če je `SEED_AGENT_PASSWORD` nastavljen:

```powershell
# backend/.env:  SEED_AGENT_PASSWORD=<močno geslo>
cd backend
npm.cmd exec -- prisma db seed
```

Za produkcijski backend (Azure) mora račun obstajati v produkcijski bazi:
seed enkrat poženi z `DATABASE_URL` produkcijske baze.

### 2. Okoljske spremenljivke

Poverilnice niso v repozitoriju. Strežnik jih bere iz okolja:

| Spremenljivka | Obvezna | Privzeto | Pomen |
| --- | --- | --- | --- |
| `SHIFTFLOW_AGENT_PASSWORD` | da | – | geslo računa agenta |
| `SHIFTFLOW_AGENT_EMAIL` | ne | `agent@shiftflow.local` | e-pošta računa agenta |
| `SHIFTFLOW_API_URL` | ne | `http://localhost:3000` | URL backenda (brez `/api`) |

```powershell
[Environment]::SetEnvironmentVariable("SHIFTFLOW_AGENT_PASSWORD", "<geslo>", "User")
# neobvezno, za backend na Azure:
[Environment]::SetEnvironmentVariable("SHIFTFLOW_API_URL", "https://<app>.azurewebsites.net", "User")
```

Nato znova zaženi VS Code / terminal, da se spremenljivke naložijo.

### 3. Namestitev in povezava z agentom

```powershell
cd mcp-server
npm.cmd ci
```

Strežnik je registriran v korenskem `.mcp.json` kot `shiftflow`. Claude
Code ga ob zagonu v korenu repozitorija zažene sam (`node
mcp-server/src/index.ts`); ob prvem zagonu odobri strežnik in povezavo
preveri z `/mcp`. Backend mora teči (`npm.cmd run dev` v `backend/`) ali pa
`SHIFTFLOW_API_URL` kaže na Azure.

### Ročni zagon in preverjanje

```powershell
npm.cmd start                       # čaka na sporočila MCP na stdin
npx @modelcontextprotocol/inspector node src/index.ts   # grafični preizkus orodij
npm.cmd run typecheck
npm.cmd test                        # node:test, brez backenda
```

## Orodja

| Orodje | Vrsta | Argumenti | Backend klic | Opis |
| --- | --- | --- | --- | --- |
| `list_employees` | branje | – | `GET /api/shifts/employees` | Zaposleni (id, ime, priimek, e-pošta). |
| `get_week_schedule` | branje | `weekStart` | `GET /api/shifts?weekStart=` | Vse izmene tedna (osnutki in objavljene) z zaposlenim. |
| `create_shift` | pisanje | `employeeId`, `date`, `startTime`, `endTime` | `POST /api/shifts` | Ustvari osnutek izmene; prekrivanje → napaka 409. |
| `publish_week` | pisanje | `weekStart` | `POST /api/shifts/publish` | Objavi vse osnutke tedna; vrne `publishedCount`. |

**Validacija** (`src/schemas.ts`, ista pravila kot backend): `weekStart` je
veljaven ponedeljek `YYYY-MM-DD`, `date` veljaven datum, ure `HH:mm`,
`endTime` po `startTime`, `employeeId` UUID, dodatna polja niso dovoljena.
Neveljaven vhod se zavrne brez klica backenda. Napake backenda (400, 401,
403, 409 …) agent dobi kot rezultat z `isError` in sporočilom backenda.

Pisalni orodji imata MCP oznake (`readOnlyHint: false`, `publish_week` tudi
`destructiveHint: true`), zato odjemalec pred klicem lahko zahteva potrditev.

## Viri

| URI | Vsebina |
| --- | --- |
| `shiftflow://data-model` | Entitete (User, Shift, SwapRequest, Unavailability), statusi izmen, poslovna pravila (teden od ponedeljka, prekrivanje, objava) in priporočen potek dela z orodji. Vir: [`resources/data-model.md`](resources/data-model.md). |

## Primer uporabe z agentom

Poziv v Claude Code (backend teče, strežnik `shiftflow` je povezan):

> Za teden od 2030-06-03 razporedi Ano Novak v ponedeljek in sredo
> 08:00–16:00, Luko Kovača pa v torek 12:00–20:00. Nato pokaži urnik tedna.
> Tedna še ne objavi.

Dejanski potek (Claude Code, model Claude Opus 5.5, 2026-12-08, lokalni
backend, prijava z računom `agent@shiftflow.local`) – 7 klicev orodij:

| # | Klic orodja | Rezultat |
| --- | --- | --- |
| 1 | `list_employees` | Luka Kovac (`3a27c952-…`), Ana Novak (`a99753f0-…`) |
| 2 | `get_week_schedule { weekStart: "2030-06-03" }` | `shifts: []` – teden je prazen, ni podvajanja |
| 3 | `create_shift { employeeId: a99753f0-…, date: "2030-06-03", startTime: "08:00", endTime: "16:00" }` | osnutek `DRAFT`, Ana Novak |
| 4 | `create_shift { employeeId: a99753f0-…, date: "2030-06-05", startTime: "08:00", endTime: "16:00" }` | osnutek `DRAFT`, Ana Novak |
| 5 | `create_shift { employeeId: 3a27c952-…, date: "2030-06-04", startTime: "12:00", endTime: "20:00" }` | osnutek `DRAFT`, Luka Kovac |
| 6 | `create_shift { employeeId: a99753f0-…, date: "2030-06-03", startTime: "12:00", endTime: "18:00" }` | **napaka** (`isError`): »Zaposleni ima v izbranem času že dodeljeno izmeno.« – preizkus prekrivanja |
| 7 | `get_week_schedule { weekStart: "2030-06-03" }` | trije osnutki: pon. Ana 08–16, tor. Luka 12–20, sre. Ana 08–16 |

Agent je ID-je zaposlenih vzel iz prvega klica, pred pisanjem preveril
obstoječi urnik, ob napaki 409 izmene ni ponovil, `publish_week` pa ni
poklical, ker objava ni bila zahtevana.

## Struktura

```
mcp-server/
├── resources/data-model.md   # vsebina vira shiftflow://data-model
└── src/
    ├── index.ts              # vstopna točka: okolje → odjemalec → stdio
    ├── server.ts             # registracija orodij in vira
    ├── client.ts             # odjemalec API-ja (prijava, ponovna prijava, napake)
    ├── schemas.ts            # Zod sheme vhodov
    └── *.test.ts             # testi (node:test)
```
