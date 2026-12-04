import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createApp } from "../src/app.js";
import { config } from "../src/config.js";
import { prisma } from "../src/lib/prisma.js";
import { Role, ShiftStatus } from "../src/generated/prisma/enums.js";
import {
  toDatabaseDate,
  toDatabaseTime
} from "../src/lib/shift-time.js";

assert.equal(
  new URL(config.DATABASE_URL).pathname,
  "/shiftflow_api_test",
  "Teste zaženite samo na bazi shiftflow_api_test."
);

const app = createApp(config.FRONTEND_URL);
const userIds: string[] = [];
const shiftIds: string[] = [];

// Tedna, ki ju ne uporablja noben drug test (glej plan.md).
const weekStart = "2033-03-07";
const emptyWeekStart = "2033-06-06";
const header = "Datum;Začetek;Konec;Zaposleni;E-pošta";

let managerToken: string;
let employeeToken: string;
let avsecEmail: string;
let bizjakEmail: string;
let sustarEmail: string;
let formulaEmail: string;

function issueToken(userId: string): string {
  return jwt.sign({}, config.JWT_SECRET, {
    algorithm: "HS256",
    subject: userId,
    expiresIn: "1h",
    issuer: "shiftflow-api",
    audience: "shiftflow-web"
  });
}

function exportWeek(week: string, token = managerToken) {
  return request(app)
    .get("/api/shifts/export")
    .query({ weekStart: week })
    .set("Authorization", `Bearer ${token}`);
}

// Vrne podatkovne vrstice (brez glave), ki pripadajo testnim uporabnikom
// te datoteke – drugi testi lahko sočasno ustvarjajo izmene v isti bazi.
function ownRows(csv: string): string[] {
  const ownEmails = [avsecEmail, bizjakEmail, sustarEmail, formulaEmail];

  return csv
    .replace(/^\uFEFF/, "")
    .split("\r\n")
    .slice(1)
    .filter((line) =>
      ownEmails.some((email) => line.endsWith(`;${email}`))
    );
}

before(async () => {
  const suffix = randomUUID();
  const passwordHash = await bcrypt.hash(randomUUID(), 4);

  async function createUser(
    firstName: string,
    lastName: string,
    role: Role
  ) {
    const user = await prisma.user.create({
      data: {
        firstName,
        lastName,
        email: `export-${userIds.length}-${suffix}@example.com`,
        passwordHash,
        role
      }
    });

    userIds.push(user.id);
    return user;
  }

  const avsec = await createUser("Luka", "Avsec", Role.EMPLOYEE);
  const bizjak = await createUser("Ana", "Bizjak", Role.EMPLOYEE);
  const sustar = await createUser("Žiga", "Šuštar", Role.EMPLOYEE);
  const formula = await createUser("=Zlobni", "Test", Role.EMPLOYEE);
  const manager = await createUser("Maja", "Vodja", Role.MANAGER);

  avsecEmail = avsec.email;
  bizjakEmail = bizjak.email;
  sustarEmail = sustar.email;
  formulaEmail = formula.email;
  managerToken = issueToken(manager.id);
  employeeToken = issueToken(avsec.id);

  async function createShift(
    employeeId: string,
    date: string,
    startTime: string,
    endTime: string,
    status: ShiftStatus
  ) {
    const shift = await prisma.shift.create({
      data: {
        employeeId,
        date: toDatabaseDate(date),
        startTime: toDatabaseTime(startTime),
        endTime: toDatabaseTime(endTime),
        status
      }
    });

    shiftIds.push(shift.id);
  }

  // Vključene (objavljene, v tednu 2033-03-07 – 2033-03-13).
  await createShift(bizjak.id, "2033-03-07", "08:00", "16:00", ShiftStatus.PUBLISHED);
  await createShift(avsec.id, "2033-03-07", "08:00", "16:00", ShiftStatus.PUBLISHED);
  await createShift(sustar.id, "2033-03-07", "06:00", "14:00", ShiftStatus.PUBLISHED);
  await createShift(formula.id, "2033-03-09", "09:00", "17:00", ShiftStatus.PUBLISHED);
  await createShift(avsec.id, "2033-03-13", "10:00", "18:00", ShiftStatus.PUBLISHED);

  // Izključene: osnutek ter izmene sosednjih tednov.
  await createShift(avsec.id, "2033-03-08", "08:00", "16:00", ShiftStatus.DRAFT);
  await createShift(avsec.id, "2033-03-06", "08:00", "16:00", ShiftStatus.PUBLISHED);
  await createShift(avsec.id, "2033-03-14", "08:00", "16:00", ShiftStatus.PUBLISHED);
});

test("Izvoz CSV zahteva prijavo in vlogo vodje", async () => {
  const withoutToken = await request(app)
    .get("/api/shifts/export")
    .query({ weekStart });

  assert.equal(withoutToken.status, 401);

  const asEmployee = await exportWeek(weekStart, employeeToken);

  assert.equal(asEmployee.status, 403);
});

test("Manjkajoč ali neveljaven weekStart je zavrnjen z 400", async () => {
  const missing = await request(app)
    .get("/api/shifts/export")
    .set("Authorization", `Bearer ${managerToken}`);

  assert.equal(missing.status, 400);
  assert.ok(missing.body.message);

  for (const invalid of ["2033-02-30", "07.03.2033", "2033-03-08"]) {
    const response = await exportWeek(invalid);

    assert.equal(response.status, 400, `weekStart=${invalid}`);
    assert.ok(response.body.errors.weekStart);
  }
});

test("Odgovor je datoteka CSV z imenom glede na teden", async () => {
  const response = await exportWeek(weekStart);

  assert.equal(response.status, 200);
  assert.equal(
    response.headers["content-type"],
    "text/csv; charset=utf-8"
  );
  // Express ime brez posebnih znakov zapiše brez narekovajev (RFC 6266).
  assert.match(
    response.headers["content-disposition"],
    /^attachment; filename="?shiftflow-urnik-2033-03-07\.csv"?$/
  );
});

test("CSV ima BOM, glavo in vrstice s pravilnimi vrednostmi", async () => {
  const response = await exportWeek(weekStart);

  assert.ok(response.text.startsWith(`\uFEFF${header}\r\n`));
  assert.ok(response.text.endsWith("\r\n"));
  assert.ok(
    ownRows(response.text).includes(
      `2033-03-07;06:00;14:00;Žiga Šuštar;${sustarEmail}`
    )
  );
});

test("Izvoz vključuje samo objavljene izmene izbranega tedna v pravilnem vrstnem redu", async () => {
  const response = await exportWeek(weekStart);

  assert.deepEqual(ownRows(response.text), [
    `2033-03-07;06:00;14:00;Žiga Šuštar;${sustarEmail}`,
    `2033-03-07;08:00;16:00;Luka Avsec;${avsecEmail}`,
    `2033-03-07;08:00;16:00;Ana Bizjak;${bizjakEmail}`,
    `2033-03-09;09:00;17:00;'=Zlobni Test;${formulaEmail}`,
    `2033-03-13;10:00;18:00;Luka Avsec;${avsecEmail}`
  ]);
});

test("Teden brez objavljenih izmen vrne samo glavo", async () => {
  const response = await exportWeek(emptyWeekStart);

  assert.equal(response.status, 200);
  assert.equal(response.text, `\uFEFF${header}\r\n`);
});

after(async () => {
  try {
    await prisma.shift.deleteMany({
      where: { id: { in: shiftIds } }
    });

    await prisma.user.deleteMany({
      where: { id: { in: userIds } }
    });
  } finally {
    await prisma.$disconnect();
  }
});
