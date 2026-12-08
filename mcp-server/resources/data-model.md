# ShiftFlow – podatkovni model in poslovna pravila

ShiftFlow upravlja tedenske urnike izmen. Agent je prijavljen kot vodja
izmen (`MANAGER`) in vidi vse zaposlene in izmene.

## Entitete

**User** – `id` (UUID), `firstName`, `lastName`, `email`, `role`
(`EMPLOYEE` ali `MANAGER`). Izmene se dodeljujejo samo uporabnikom z vlogo
`EMPLOYEE`.

**Shift** – `id` (UUID), `employeeId`, `date` (`YYYY-MM-DD`),
`startTime` in `endTime` (`HH:mm`), `status`:

- `DRAFT` – osnutek; zaposleni ga ne vidijo.
- `PUBLISHED` – objavljena izmena; vidna zaposlenemu v »Moje izmene«.

**SwapRequest** – zahteva za menjavo izmene med dvema zaposlenima
(`PENDING` → `ACCEPTED`/`REJECTED` → potrdi ali zavrne vodja → `APPROVED`).

**Unavailability** – čas, ko zaposleni ne more delati (`date`, `startTime`,
`endTime`).

## Pravila

1. **Teden** se vedno začne v ponedeljek (`weekStart`) in traja do vključno
   nedelje.
2. **Nova izmena** je vedno osnutek (`DRAFT`). Konec mora biti po začetku;
   izmen čez polnoč ni.
3. **Prekrivanje**: zaposleni ne sme imeti dveh izmen, ki se istega dne
   časovno prekrivata (backend vrne 409).
4. **Objava tedna** spremeni vse osnutke izbranega tedna v `PUBLISHED`
   naenkrat. Objava je dokončna – orodja za umik objave ali brisanje izmene
   ni, zato pred objavo preveri urnik z `get_week_schedule`.
5. **Delovne ure** (US-08) zaposleni vidi kot seštevek trajanj svojih
   objavljenih izmen v tednu.

## Priporočen potek za agenta

1. `list_employees` → ID-ji zaposlenih.
2. `get_week_schedule` → obstoječe izmene tedna (prepreči podvajanje).
3. `create_shift` za vsako novo izmeno.
4. `get_week_schedule` za preverjanje, nato `publish_week` samo, če to
   uporabnik izrecno zahteva.
