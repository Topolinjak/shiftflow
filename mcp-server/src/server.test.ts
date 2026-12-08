import assert from "node:assert/strict";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ApiError, type ShiftFlowClient } from "./client.ts";
import { createServer } from "./server.ts";

type Request = { method: string; path: string; body?: unknown };

// Strežnik povežemo z MCP odjemalcem v pomnilniku; backend nadomesti lažni
// ShiftFlowClient, ki beleži zahteve.
async function connect(handler: (request: Request) => unknown) {
  const requests: Request[] = [];
  const fakeClient = {
    request: async (method: string, path: string, body?: unknown) => {
      requests.push({ method, path, body });
      return handler({ method, path, body });
    }
  } as unknown as ShiftFlowClient;

  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await createServer(fakeClient).connect(serverTransport);

  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(clientTransport);

  return { client, requests };
}

function text(result: Awaited<ReturnType<Client["callTool"]>>): string {
  const [first] = result.content as { type: string; text: string }[];
  return first.text;
}

test("Strežnik ponuja štiri orodja z opisi in shemami ter vir s podatkovnim modelom", async () => {
  const { client } = await connect(() => ({}));

  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name).sort(), [
    "create_shift",
    "get_week_schedule",
    "list_employees",
    "publish_week"
  ]);

  for (const tool of tools) {
    assert.ok(tool.description && tool.description.length > 20, tool.name);
    assert.equal(tool.inputSchema.type, "object");
  }

  const createShift = tools.find((tool) => tool.name === "create_shift");
  assert.deepEqual(createShift?.inputSchema.required?.sort(), [
    "date",
    "employeeId",
    "endTime",
    "startTime"
  ]);

  const { contents } = await client.readResource({ uri: "shiftflow://data-model" });
  assert.ok("text" in contents[0]);
  assert.match(contents[0].text, /PUBLISHED/);
});

test("Orodje get_week_schedule pokliče tedenski urnik z weekStart", async () => {
  const { client, requests } = await connect(() => ({ weekStart: "2030-02-04", shifts: [] }));

  const result = await client.callTool({
    name: "get_week_schedule",
    arguments: { weekStart: "2030-02-04" }
  });

  assert.equal(result.isError, undefined);
  assert.deepEqual(requests, [
    { method: "GET", path: "/api/shifts?weekStart=2030-02-04", body: undefined }
  ]);
  assert.deepEqual(JSON.parse(text(result)), { weekStart: "2030-02-04", shifts: [] });
});

test("Neveljaven vhod zavrne orodje brez klica backenda", async () => {
  const { client, requests } = await connect(() => ({}));

  const result = await client.callTool({
    name: "create_shift",
    arguments: {
      employeeId: "3f1c2a4e-8b7d-4c1e-9a2b-5d6e7f8a9b0c",
      date: "2030-02-05",
      startTime: "16:00",
      endTime: "08:00"
    }
  });

  assert.equal(result.isError, true);
  assert.match(text(result), /Konec izmene mora biti po začetku/);
  assert.equal(requests.length, 0);
});

test("Napako backenda orodje vrne agentu kot isError", async () => {
  const { client } = await connect(() => {
    throw new ApiError(409, "Zaposleni ima v izbranem času že dodeljeno izmeno.");
  });

  const result = await client.callTool({
    name: "create_shift",
    arguments: {
      employeeId: "3f1c2a4e-8b7d-4c1e-9a2b-5d6e7f8a9b0c",
      date: "2030-02-05",
      startTime: "08:00",
      endTime: "16:00"
    }
  });

  assert.equal(result.isError, true);
  assert.equal(text(result), "Zaposleni ima v izbranem času že dodeljeno izmeno.");
});
