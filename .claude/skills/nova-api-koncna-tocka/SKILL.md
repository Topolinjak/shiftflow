---
name: nova-api-koncna-tocka
description: Dodajanje nove REST API končne točke v backend ShiftFlow (Express 5 + Zod + Prisma) skupaj z integracijskimi testi in posodobitvijo README. Uporabi, ko naloga zahteva nov endpoint ali novo HTTP metodo na obstoječi poti v backend/src/routes, npr. "dodaj GET /api/...", "backend naj vrne ...", "izvoz/uvoz prek API-ja".
---

# Nova API končna točka

Postopek za nov endpoint v `backend/`. Sledi obstoječim vzorcem; kot referenco
odpri `src/routes/unavailability.ts`, `src/validation/unavailability.ts` in
`tests/unavailability.test.ts`.

## 0. Pred začetkom

1. Preberi uporabniško zgodbo v `docs/05-uporabniske-zgodbe.md` (ali `spec.md`
   v `docs/specs/NNN-*/`) in izpiši sprejemne kriterije, ki jih endpoint pokrije.
2. Preveri `docs/03-podatkovni-model.md` in `prisma/schema.prisma`. Če endpoint
   zahteva spremembo sheme ali migracijo, **se ustavi in vprašaj uporabnika**
   (glej AGENTS.md – zaščitene datoteke).
3. Določi: metodo + pot, vlogo (`Role.EMPLOYEE` / `Role.MANAGER`), vhod
   (body/query/params), odgovor in statusne kode.

## 1. Validacija – `src/validation/<vir>.ts`

- Zod shema za vsak vhod; objekte zaključi z `.strict()`.
- Datum: `z.string().refine(isValidDate, …)` iz `lib/shift-time.ts`;
  ura: regex `^([01]\d|2[0-3]):[0-5]\d$`; ID: `z.string().uuid()`.
- Sporočila napak so v slovenščini.

## 2. Router – `src/routes/<vir>.ts`

```ts
const router = Router();
router.use(requireAuth, requireRole(Role.EMPLOYEE)); // ali na posamezni poti

router.get("/", async (req, res, next) => {
  const result = schema.safeParse(req.query);
  if (!result.success) {
    res.status(400).json({
      message: "Neveljavni podatki …",
      errors: result.error.flatten().fieldErrors
    });
    return;
  }
  const user = res.locals.user;
  if (!user) { res.status(401).json({ message: "Potrebna je prijava." }); return; }
  try {
    // Prisma: izberi samo potrebna polja (select), lastnina prek user.id
    res.json({ … });
  } catch (error) {
    next(error);
  }
});
export default router;
```

Pravila:
- Uvozi z `.js` končnico (CommonJS + TS), Prisma tipi iz `../generated/prisma/...`.
- Odgovor serializiraj (`formatDate`, `formatTime`), nikoli ne vračaj
  `passwordHash` ali celotnih Prisma objektov.
- Statusi: 200/201/204, 400 (+`errors`), 401, 403, 404, 409 z `{ message }`.
- Tuji zapisi: filtriraj po `user.id` v `where` (ne razkrij obstoja → 404).
- Več povezanih zapisov → `prisma.$transaction`.
- Ne-JSON odgovor (npr. CSV): nastavi `Content-Type` in po potrebi
  `Content-Disposition: attachment; filename="..."`, napake pa še vedno JSON.

### Pasti (iz izkušenj na projektu)

- **Nevidni znaki v izvorni kodi**: posebnih znakov (BOM `U+FEFF`, ničelna
  širina, nedeljivi presledek) ne piši dobesedno – ESLint
  (`no-irregular-whitespace`) jih zavrne v regexih in template literalih,
  v navadnih nizih pa ostanejo neopazni. V kodi uporabi ubežni zapis
  `"\uFEFF"`, v testih pa `String.fromCharCode(0xfeff)`. Če hook javi
  »Irregular whitespace«, znak zamenjaj z ubežnim zapisom (ne s `sed`, ki
  `\u` razume kot ukaz za veliko črko).
- **`res.attachment(ime)`** v Express 5 ime brez posebnih znakov zapiše
  **brez** narekovajev (`attachment; filename=x.csv`); v testu preverjaj z
  regexom, ki dopušča obe obliki.
- **Urejanje v več korakih**: hook po vsakem urejanju zažene ESLint, zato
  nov uvoz ali spremenljivka brez uporabe sproži »unused variable«. Najprej
  dodaj kodo, ki jo uporablja, nato uvoz – ali vse spremeni v enem
  urejanju (`Write`).

## 3. Registracija – `src/app.ts`

Dodaj `app.use("/api/<pot>", router)` **pred** 404 handler. Pazi na vrstni red,
kadar se poti prekrivajo (npr. `/api/me` in `/api/me/...`).

## 4. Testi – `tests/<vir>.test.ts`

Integracijski testi z `node:test`, `node:assert/strict` in `supertest`
nad `createApp(config.FRONTEND_URL)`; baza je `shiftflow_api_test`.

- Na vrhu assert, da `DATABASE_URL` kaže na `/shiftflow_api_test`.
- `before`: ustvari lastne uporabnike z `randomUUID()` v e-pošti, žetone
  izdaj z `jwt.sign({}, config.JWT_SECRET, { algorithm: "HS256", subject,
  expiresIn: "1h", issuer: "shiftflow-api", audience: "shiftflow-web" })`.
- Ustvarjene ID-je zbiraj v tabele; `after` jih pobriše (`deleteMany` po ID)
  in v `finally` pokliče `prisma.$disconnect()`. Ne briši tujih podatkov.
- Datume v testih postavi v prihodnost, da ne trčijo s seedom. Testne
  datoteke tečejo **vzporedno nad isto bazo**: pred izbiro tedna preveri
  zasedene datume (`grep -o "20[0-9][0-9]-[0-9][0-9]-[0-9][0-9]" tests/*.ts`)
  in izberi neuporabljen teden; pri seznamih preverjaj samo zapise svojih
  testnih uporabnikov (filtriraj po njihovi e-pošti/ID).
- Imena testov v slovenščini, npr. `"Zaposleni izvozi samo lastne izmene"`.

Minimalni nabor primerov:
1. brez žetona → 401, napačna vloga → 403
2. uspešen primer (status, oblika odgovora, glave)
3. neveljaven vhod → 400
4. izolacija: uporabnik ne vidi/ne spremeni tujih podatkov
5. robni primeri iz sprejemnih kriterijev (prazen rezultat, meje intervalov, 409)

## 5. Dokumentacija

Dodaj vrstico v tabelo **API** v `README.md` (metoda in pot, dostop, namen)
ter opis vhoda pod tabelo, če je nov.

## 6. Preverjanje (obvezno)

Iz `backend/` (baza mora teči – `docker compose ps` → healthy):

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
```

Vse mora biti zeleno, preden nalogo označiš kot končano.
