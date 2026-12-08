import assert from "node:assert/strict";
import { test } from "node:test";
import { createShiftSchema, weekSchema } from "./schemas.ts";

const employeeId = "3f1c2a4e-8b7d-4c1e-9a2b-5d6e7f8a9b0c";

test("Teden sprejme samo veljaven ponedeljek", () => {
  assert.equal(weekSchema.safeParse({ weekStart: "2030-02-04" }).success, true);

  for (const weekStart of ["2030-02-05", "2030-02-30", "4.2.2030", ""]) {
    assert.equal(weekSchema.safeParse({ weekStart }).success, false, weekStart);
  }
});

test("Teden zavrne dodatna polja", () => {
  assert.equal(
    weekSchema.safeParse({ weekStart: "2030-02-04", extra: 1 }).success,
    false
  );
});

test("Izmena sprejme veljavne podatke", () => {
  const result = createShiftSchema.safeParse({
    employeeId,
    date: "2030-02-05",
    startTime: "08:00",
    endTime: "16:00"
  });

  assert.equal(result.success, true);
});

test("Izmena zavrne konec pred začetkom, napačno uro in neveljaven ID", () => {
  const valid = {
    employeeId,
    date: "2030-02-05",
    startTime: "08:00",
    endTime: "16:00"
  };

  for (const input of [
    { ...valid, endTime: "08:00" },
    { ...valid, startTime: "22:00", endTime: "06:00" },
    { ...valid, startTime: "8:00" },
    { ...valid, endTime: "24:00" },
    { ...valid, employeeId: "ana" },
    { ...valid, date: "2030-13-01" }
  ]) {
    assert.equal(
      createShiftSchema.safeParse(input).success,
      false,
      JSON.stringify(input)
    );
  }
});
