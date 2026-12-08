import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiError, ShiftFlowClient } from "./client.ts";

type Call = { url: string; init: RequestInit };

// Lažni fetch: vrača pripravljene odgovore po vrsti in beleži klice.
function fakeFetch(responses: Response[]) {
  const calls: Call[] = [];

  const fn = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const response = responses.shift();
    assert.ok(response, "Nepričakovan klic fetch.");
    return response;
  }) as typeof fetch;

  return { fn, calls };
}

const credentials = {
  baseUrl: "http://api.test/",
  email: "agent@shiftflow.local",
  password: "skrivno-geslo-123"
};

test("Odjemalec se prijavi in pošlje žeton v glavi Authorization", async () => {
  const { fn, calls } = fakeFetch([
    Response.json({ token: "t1" }),
    Response.json({ employees: [] })
  ]);

  const client = new ShiftFlowClient(credentials, fn);
  const result = await client.request("GET", "/api/shifts/employees");

  assert.deepEqual(result, { employees: [] });
  assert.equal(calls[0].url, "http://api.test/api/auth/login");
  assert.deepEqual(JSON.parse(String(calls[0].init.body)), {
    email: credentials.email,
    password: credentials.password
  });
  assert.equal(calls[1].url, "http://api.test/api/shifts/employees");
  assert.deepEqual(calls[1].init.headers, { Authorization: "Bearer t1" });
});

test("Ob poteku žetona (401) se odjemalec enkrat ponovno prijavi", async () => {
  const { fn, calls } = fakeFetch([
    Response.json({ token: "t1" }),
    Response.json({ ok: 1 }),
    Response.json({ message: "Seja je potekla." }, { status: 401 }),
    Response.json({ token: "t2" }),
    Response.json({ ok: 2 })
  ]);

  const client = new ShiftFlowClient(credentials, fn);
  await client.request("GET", "/a");
  const result = await client.request("POST", "/b", { x: 1 });

  assert.deepEqual(result, { ok: 2 });
  assert.equal(calls.length, 5);
  assert.equal(calls[3].url, "http://api.test/api/auth/login");
  assert.deepEqual(calls[4].init.headers, {
    Authorization: "Bearer t2",
    "Content-Type": "application/json"
  });
});

test("Napaka backenda vrne sporočilo in podrobnosti validacije", async () => {
  const { fn } = fakeFetch([
    Response.json({ token: "t1" }),
    Response.json(
      {
        message: "Zaposleni ima v izbranem času že dodeljeno izmeno."
      },
      { status: 409 }
    ),
    Response.json(
      { message: "Neveljavni podatki izmene.", errors: { date: ["napaka"] } },
      { status: 400 }
    )
  ]);

  const client = new ShiftFlowClient(credentials, fn);

  await assert.rejects(client.request("POST", "/api/shifts", {}), {
    name: "Error",
    status: 409,
    message: "Zaposleni ima v izbranem času že dodeljeno izmeno."
  });

  await assert.rejects(client.request("POST", "/api/shifts", {}), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 400);
    assert.match(error.message, /Neveljavni podatki izmene\. Podrobnosti: .*date/);
    return true;
  });
});

test("Napačne poverilnice agenta vrnejo jasno napako prijave", async () => {
  const { fn, calls } = fakeFetch([
    Response.json(
      { message: "Napačen e-poštni naslov ali geslo." },
      { status: 401 }
    )
  ]);

  const client = new ShiftFlowClient(credentials, fn);

  await assert.rejects(client.request("GET", "/a"), {
    status: 401,
    message: "Prijava agenta ni uspela: Napačen e-poštni naslov ali geslo."
  });
  assert.equal(calls.length, 1);
});
