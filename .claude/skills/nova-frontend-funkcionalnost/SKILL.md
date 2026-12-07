---
name: nova-frontend-funkcionalnost
description: Dodajanje nove funkcionalnosti v frontend ShiftFlow (React 19 + TypeScript + Vite) – API klic v src/api, stran ali komponenta, pot v App.tsx in Vitest testi. Uporabi, ko naloga zahteva novo stran, gumb, obrazec ali prikaz podatkov iz backenda, npr. "dodaj stran ...", "gumb za ...", "prikaži ... na frontendu".
---

# Nova frontend funkcionalnost

Postopek za spremembo v `frontend/src/`. Referenci: `src/api/unavailability.ts`
in `src/pages/UnavailabilityPage.tsx`.

## 0. Pred začetkom

1. Preberi zgodbo/spec in wireframe (`docs/06-wireframes.md`, `docs/wireframes/`).
2. Preveri, da backend endpoint obstaja (tabela API v `README.md` ali
   `backend/src/routes/`). Če ne obstaja, najprej uporabi skill
   `nova-api-koncna-tocka`.
3. Odloči: nova stran (`src/pages/XxxPage.tsx`) ali razširitev obstoječe
   strani/komponente (`src/components/`).

## 1. API klic – `src/api/<vir>.ts`

```ts
import { apiFetch } from "./client";
import { readResponse } from "./auth";

export async function getXxx(token: string, signal?: AbortSignal): Promise<Xxx[]> {
  const response = await apiFetch("/api/...", {
    headers: { Authorization: `Bearer ${token}` },
    signal
  });
  const result = await readResponse<{ xxx: Xxx[] }>(response);
  return result.xxx;
}
```

- **Vedno** `apiFetch` (nikoli neposredno `fetch` ali trdo kodiran URL) –
  v produkciji doda `VITE_API_URL`.
- Napake: `readResponse` vrže `ApiError(status, message)`.
- Parametre poti kodiraj z `encodeURIComponent`, query z `URLSearchParams`.
- Ne-JSON odgovor (npr. datoteka): `response.blob()`/`text()` po preverjanju
  `response.ok`; pri napaki pokliči `readResponse` za sporočilo.

### Pasti (iz izkušenj na projektu)

- **Prenos datoteke**: beri `response.blob()`, ne `text()` – `text()`
  odstrani BOM. Ime datoteke sestavi na frontendu: `Content-Disposition`
  med domenama Netlify ↔ Azure brez `Access-Control-Expose-Headers` ni
  berljiv. Prenos: `URL.createObjectURL` → začasni `<a download>` →
  `URL.revokeObjectURL`.
- **Nevidni znaki**: BOM in podobne znake v kodi piši kot `"\uFEFF"`, v
  testih kot `String.fromCharCode(0xfeff)`; dobesedni znak ESLint zavrne
  (`no-irregular-whitespace`).
- **Urejanje v več korakih**: hook po vsakem urejanju zažene ESLint, zato
  nov uvoz ali spremenljivka brez uporabe sproži »unused variable«. Najprej
  dodaj kodo, ki jo uporablja, nato uvoz – ali vse spremeni v enem
  urejanju (`Write`).

## 2. UI

- Žeton in seja: `const { token, signOut, expireSession } = useAuth();`
- `ApiError` s statusom 401 → `expireSession()` (glej `UnavailabilityPage`).
- Prikaži stanja: nalaganje, napaka (slovensko sporočilo iz `ApiError`),
  prazen rezultat, uspeh. Gumbe med zahtevo onemogoči.
- Nalaganje v `useEffect` z `AbortController` in čiščenjem.
- Uporabi obstoječe CSS razrede (`schedule-page`, `schedule-panel`,
  `button-link`, `secondary` …) iz `App.css`; novih knjižnic ne dodajaj.
- Besedila v slovenščini; dostopnost: `aria-label` na navigaciji, `label`
  pri vnosnih poljih.

## 3. Pot – `src/App.tsx`

Nova stran gre znotraj `ProtectedRoute` z ustrezno vlogo
(`allowedRoles={["EMPLOYEE"]}` ali `["MANAGER"]`). Dodaj povezavo z
`DashboardPage` ali navigacije sorodne strani.

## 4. Testi – Vitest

Okolje je `node` (brez DOM), vzorec `src/**/*.test.ts`. Zato:

- Logiko (pretvorbe, oblikovanje, imena datotek, gradnja URL-jev) izloči v
  čiste funkcije v `src/lib/` ali `src/api/` in jih testiraj.
- API klice testiraj z `vi.stubGlobal("fetch", fetchMock)` kot v
  `src/api/client.test.ts` / `auth.test.ts`: preveri pot, metodo,
  glavo `Authorization` in obravnavo napak (`ApiError`).
- `afterEach`: `vi.unstubAllGlobals()`, `vi.unstubAllEnvs()`, `mockReset()`.
- Imena `describe`/`it` v slovenščini.

## 5. Preverjanje (obvezno)

Iz `frontend/` (pot z velikim `C:\`, glej AGENTS.md):

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

Za ročni pregled zaženi backend (`npm.cmd run dev` v `backend/`) in frontend
ter preveri potek kot ustrezna vloga (testni uporabniki v `README.md`).
