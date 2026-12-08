import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ShiftFlowClient } from "./client.ts";
import { createServer } from "./server.ts";

const email = process.env.SHIFTFLOW_AGENT_EMAIL;
const password = process.env.SHIFTFLOW_AGENT_PASSWORD;

if (!email || !password) {
  // stdout je rezerviran za protokol MCP, zato napake pišemo na stderr.
  console.error(
    "Nastavite okoljski spremenljivki SHIFTFLOW_AGENT_EMAIL in SHIFTFLOW_AGENT_PASSWORD."
  );
  process.exit(1);
}

const client = new ShiftFlowClient({
  baseUrl: process.env.SHIFTFLOW_API_URL || "http://localhost:3000",
  email,
  password
});

await createServer(client).connect(new StdioServerTransport());
