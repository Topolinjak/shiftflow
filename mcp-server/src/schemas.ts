import { z } from "zod";

// Ista pravila kot backend (backend/src/validation/shifts.ts), da agent
// dobi jasno napako že pred klicem API-ja.
function isValidDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    /^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

const date = z
  .string()
  .refine(isValidDate, "Datum mora biti veljaven in v obliki YYYY-MM-DD.")
  .describe("Datum v obliki YYYY-MM-DD.");

const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Ura mora biti v obliki HH:mm.")
  .describe("Ura v obliki HH:mm (24-urni zapis).");

const weekStart = date
  .refine(
    (value) => new Date(`${value}T00:00:00.000Z`).getUTCDay() === 1,
    "Začetek tedna mora biti ponedeljek."
  )
  .describe("Ponedeljek izbranega tedna v obliki YYYY-MM-DD.");

export const weekSchema = z.object({ weekStart }).strict();

export const createShiftSchema = z
  .object({
    employeeId: z
      .uuid("employeeId mora biti UUID zaposlenega.")
      .describe("ID zaposlenega iz orodja list_employees."),
    date,
    startTime: time,
    endTime: time
  })
  .strict()
  .refine((value) => value.endTime > value.startTime, {
    message: "Konec izmene mora biti po začetku (izmene čez polnoč niso podprte).",
    path: ["endTime"]
  });
