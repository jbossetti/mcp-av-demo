import { createMcpExpressApp } from "@modelcontextprotocol/sdk/server/express.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import cors from "cors";
import type { Request, Response } from "express";
import path from "node:path";
import { createServer } from "./server.js";

const DIST_DIR = import.meta.filename.endsWith(".ts")
  ? path.join(import.meta.dirname, "dist")
  : import.meta.dirname;

async function startHttpServer(createServerInstance: () => McpServer) {
  const port = Number.parseInt(process.env.PORT ?? "3001", 10);
  const app = createMcpExpressApp({ host: "0.0.0.0" });

  app.use(
    cors({
      origin: "*",
      methods: ["GET", "POST", "DELETE", "OPTIONS"],
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "Mcp-Session-Id",
        "MCP-Protocol-Version"
      ],
      exposedHeaders: ["Mcp-Session-Id"]
    })
  );

  app.get("/", (_req: Request, res: Response) => {
    res.json({
      name: "Avalian MCP Apps",
      status: "ok",
      mcpEndpoint: "/mcp",
      tools: ["solicitar-reintegro", "buscar-prestadores"],
      preview: ["/preview/reintegro", "/preview/prestadores"],
      demoMode: true
    });
  });

  app.get("/preview/reintegro", (_req: Request, res: Response) => {
    res.sendFile(path.join(DIST_DIR, "reintegro.html"));
  });

  app.get("/preview/prestadores", (_req: Request, res: Response) => {
    res.sendFile(path.join(DIST_DIR, "prestadores.html"));
  });

  app.all("/mcp", async (req: Request, res: Response) => {
    const server = createServerInstance();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined
    });

    res.on("close", () => {
      transport.close().catch(() => undefined);
      server.close().catch(() => undefined);
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (error) {
      console.error("MCP request failed:", error);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: "2.0",
          error: { code: -32603, message: "Internal server error" },
          id: null
        });
      }
    }
  });

  const httpServer = app.listen(port, "0.0.0.0", () => {
    console.log(`Avalian MCP server: http://localhost:${port}/mcp`);
    console.log(`Vista previa reintegro:   http://localhost:${port}/preview/reintegro`);
    console.log(`Vista previa prestadores: http://localhost:${port}/preview/prestadores`);
  });

  const shutdown = () => {
    httpServer.close(() => process.exit(0));
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

async function main() {
  if (process.argv.includes("--stdio")) {
    await createServer().connect(new StdioServerTransport());
    return;
  }

  await startHttpServer(createServer);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
