import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createApp } from "../src/app.js";
import { config } from "../src/config.js";
import { prisma } from "../src/lib/prisma.js";
import {
  Role,
  ShiftStatus,
  SwapStatus
} from "../src/generated/prisma/enums.js";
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
const swapRequestIds: string[] = [];

const weekStart = "2030-02-04";
const emptyWeek = "2030-03-04";
const durationsWeek = "2030-05-06";
const swapWeek = "2030-05-13";

let employeeId: string;
let otherEmployeeId: string;
let employeeToken: string;
let otherEmployeeToken: string;
let managerToken: string;

let mondayId: string;
let sundayId: string;
let draftId: string;
let otherShiftId: string;

function issueToken(userId: string): string {
  return jwt.sign({}, config.JWT_SECRET, {
    algorithm: "HS256",
    subject: userId,
    expiresIn: "1h",
    issuer: "shiftflow-api",
    audience: "shiftflow-web"
  });
}

async function createShift(
  employeeId: string,
  date: string,
  status: ShiftStatus,
  startTime = "08:00",
  endTime = "16:00"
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
  return shift.id;
}

function getWeek(token: string, week: string) {
  return request(app)
    .get("/api/me/shifts")
    .query({ weekStart: week })
    .set("Authorization", `Bearer ${token}`)
    .expect(200);
}

before(async () => {
  const suffix = randomUUID();
  const passwordHash = await bcrypt.hash(randomUUID(), 4);

  async function createUser(name: string, role: Role) {
    const user = await prisma.user.create({
      data: {
        firstName: name,
        lastName: "Test",
        email: `${name}-${suffix}@example.com`,
        passwordHash,
        role
      }
    });

    userIds.push(user.id);
    return user;
  }

  const employee = await createUser("employee", Role.EMPLOYEE);
  const other = await createUser("other", Role.EMPLOYEE);
  const manager = await createUser("manager", Role.MANAGER);

  employeeId = employee.id;
  otherEmployeeId = other.id;
  employeeToken = issueToken(employee.id);
  otherEmployeeToken = issueToken(other.id);
  managerToken = issueToken(manager.id);

  mondayId = await createShift(
    employee.id,
    weekStart,
    ShiftStatus.PUBLISHED
  );

  sundayId = await createShift(
    employee.id,
    "2030-02-10",
    ShiftStatus.PUBLISHED
  );

  draftId = await createShift(
    employee.id,
    "2030-02-05",
    ShiftStatus.DRAFT
  );

  otherShiftId = await createShift(
    other.id,
    weekStart,
    ShiftStatus.PUBLISHED
  );

  await createShift(
    employee.id,
    "2030-02-03",
    ShiftStatus.PUBLISHED
  );

  await createShift(
    employee.id,
    "2030-02-11",
    ShiftStatus.PUBLISHED
  );
});

test("Osebni urnik zahteva prijavo in vlogo zaposlenega", async () => {
  await request(app)
    .get("/api/me/shifts")
    .query({ weekStart })
    .expect(401);

  await request(app)
    .get("/api/me/shifts")
    .query({ weekStart })
    .set("Authorization", `Bearer ${managerToken}`)
    .expect(403);
});

test("Zaposleni vidi samo lastne objavljene izmene izbranega tedna", async () => {
  const response = await request(app)
    .get("/api/me/shifts")
    .query({ weekStart })
    .set("Authorization", `Bearer ${employeeToken}`)
    .expect(200);

  assert.equal(response.body.weekStart, weekStart);

  assert.deepEqual(response.body.shifts, [
    {
      id: mondayId,
      date: weekStart,
      startTime: "08:00",
      endTime: "16:00"
    },
    {
      id: sundayId,
      date: "2030-02-10",
      startTime: "08:00",
      endTime: "16:00"
    }
  ]);

  const ids = response.body.shifts.map(
    (shift: { id: string }) => shift.id
  );

  assert.equal(ids.includes(draftId), false);
  assert.equal(ids.includes(otherShiftId), false);

  // Dve lastni objavljeni izmeni po 8 h; osnutek, tuja izmena in sosednja
  // tedna niso šteti.
  assert.equal(response.body.totalMinutes, 960);

  const otherResponse = await request(app)
    .get("/api/me/shifts")
    .query({ weekStart })
    .set("Authorization", `Bearer ${otherEmployeeToken}`)
    .expect(200);

  assert.deepEqual(
    otherResponse.body.shifts.map((shift: { id: string }) => shift.id),
    [otherShiftId]
  );
});

test("Teden brez izmen vrne prazen seznam", async () => {
  const response = await request(app)
    .get("/api/me/shifts")
    .query({ weekStart: emptyWeek })
    .set("Authorization", `Bearer ${employeeToken}`)
    .expect(200);

  assert.deepEqual(response.body, {
    weekStart: emptyWeek,
    shifts: [],
    totalMinutes: 0
  });
});

test("Seštevek upošteva različna trajanja izmen v minutah", async () => {
  await createShift(
    employeeId,
    durationsWeek,
    ShiftStatus.PUBLISHED,
    "06:30",
    "14:00"
  );

  await createShift(
    employeeId,
    "2030-05-08",
    ShiftStatus.PUBLISHED,
    "22:00",
    "23:45"
  );

  const response = await getWeek(employeeToken, durationsWeek);

  assert.equal(response.body.shifts.length, 2);
  assert.equal(response.body.totalMinutes, 450 + 105);
});

test("Po potrjeni menjavi se seštevek posodobi pri obeh zaposlenih", async () => {
  const shiftId = await createShift(
    employeeId,
    swapWeek,
    ShiftStatus.PUBLISHED,
    "08:00",
    "12:00"
  );

  assert.equal((await getWeek(employeeToken, swapWeek)).body.totalMinutes, 240);
  assert.equal(
    (await getWeek(otherEmployeeToken, swapWeek)).body.totalMinutes,
    0
  );

  const swapRequest = await prisma.swapRequest.create({
    data: {
      shiftId,
      requesterId: employeeId,
      recipientId: otherEmployeeId,
      status: SwapStatus.ACCEPTED
    }
  });

  swapRequestIds.push(swapRequest.id);

  await request(app)
    .patch(`/api/manager/swap-requests/${swapRequest.id}/decision`)
    .set("Authorization", `Bearer ${managerToken}`)
    .send({ decision: "APPROVE" })
    .expect(200);

  assert.equal((await getWeek(employeeToken, swapWeek)).body.totalMinutes, 0);
  assert.equal(
    (await getWeek(otherEmployeeToken, swapWeek)).body.totalMinutes,
    240
  );
});

test("Manjkajoč ali neveljaven začetek tedna je zavrnjen", async () => {
  for (const query of [
    {},
    { weekStart: "invalid" },
    { weekStart: "2030-02-30" },
    { weekStart: "2030-02-05" }
  ]) {
    await request(app)
      .get("/api/me/shifts")
      .query(query)
      .set("Authorization", `Bearer ${employeeToken}`)
      .expect(400);
  }
});

test("Identitete zaposlenega ni mogoče določiti s parametrom", async () => {
  await request(app)
    .get("/api/me/shifts")
    .query({
      weekStart,
      employeeId: userIds[1]
    })
    .set("Authorization", `Bearer ${employeeToken}`)
    .expect(400);
});

after(async () => {
  try {
    await prisma.swapRequest.deleteMany({
      where: { id: { in: swapRequestIds } }
    });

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