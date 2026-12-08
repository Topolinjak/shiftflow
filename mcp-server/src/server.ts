import { readFile } from "node:fs/promises";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { ShiftFlowClient } from "./client.ts";
import { createShiftSchema, weekSchema } from "./schemas.ts";

const dataModelUrl = new URL("../resources/data-model.md", import.meta.url);

// Napake (validacija, 4xx/5xx backenda, omrežje) vrnemo agentu kot berljivo
// sporočilo z isError, da lahko popravi vhod in poskusi znova.
async function run(action: () => Promise<unknown>): Promise<CallToolResult> {
  try {
    const result = await action();
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { content: [{ type: "text", text: message }], isError: true };
  }
}

export function createServer(client: ShiftFlowClient): McpServer {
  const server = new McpServer({ name: "shiftflow", version: "1.0.0" });

  server.registerTool(
    "list_employees",
    {
      title: "Seznam zaposlenih",
      description:
        "Vrne vse zaposlene (vloga EMPLOYEE) z id, imenom, priimkom in e-pošto. " +
        "ID uporabi v create_shift.",
      annotations: { readOnlyHint: true }
    },
    () => run(() => client.request("GET", "/api/shifts/employees"))
  );

  server.registerTool(
    "get_week_schedule",
    {
      title: "Tedenski urnik",
      description:
        "Vrne vse izmene izbranega tedna (ponedeljek–nedelja), osnutke (DRAFT) " +
        "in objavljene (PUBLISHED), z dodeljenim zaposlenim.",
      inputSchema: weekSchema,
      annotations: { readOnlyHint: true }
    },
    ({ weekStart }) =>
      run(() =>
        client.request("GET", `/api/shifts?${new URLSearchParams({ weekStart })}`)
      )
  );

  server.registerTool(
    "create_shift",
    {
      title: "Ustvari izmeno",
      description:
        "Ustvari osnutek izmene (DRAFT) za zaposlenega. Zavrne izmeno, ki se " +
        "prekriva z drugo izmeno istega zaposlenega (409). Zaposleni je ne vidi, " +
        "dokler teden ni objavljen.",
      inputSchema: createShiftSchema,
      annotations: { readOnlyHint: false, destructiveHint: false }
    },
    (input) => run(() => client.request("POST", "/api/shifts", input))
  );

  server.registerTool(
    "publish_week",
    {
      title: "Objavi teden",
      description:
        "Objavi vse osnutke izmen izbranega tedna (DRAFT → PUBLISHED), da jih " +
        "zaposleni vidijo. Objava je dokončna; uporabi jo samo, če uporabnik " +
        "to izrecno zahteva. Vrne število objavljenih izmen.",
      inputSchema: weekSchema,
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true }
    },
    (input) => run(() => client.request("POST", "/api/shifts/publish", input))
  );

  server.registerResource(
    "data-model",
    "shiftflow://data-model",
    {
      title: "Podatkovni model ShiftFlow",
      description:
        "Entitete, statusi izmen, poslovna pravila in priporočen potek dela z orodji.",
      mimeType: "text/markdown"
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "text/markdown",
          text: await readFile(dataModelUrl, "utf8")
        }
      ]
    })
  );

  return server;
}
