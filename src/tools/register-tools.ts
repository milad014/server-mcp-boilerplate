import os from "node:os";
import { statfs } from "node:fs/promises";
import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

export function registerTools(server: McpServer): void {
  server.registerTool("server_health", {
    description: "Return read-only health information about this MCP container runtime.",
    inputSchema: z.object({}),
  }, async () => ({
    content: [{ type: "text", text: JSON.stringify({
      hostname: os.hostname(), platform: os.platform(),
      uptimeSeconds: Math.floor(os.uptime()), loadAverage: os.loadavg(),
      totalMemoryBytes: os.totalmem(), freeMemoryBytes: os.freemem(),
      nodeVersion: process.version,
    }, null, 2) }],
  }));

  server.registerTool("disk_usage", {
    description: "Return read-only disk usage for the filesystem containing the MCP process.",
    inputSchema: z.object({}),
  }, async () => {
    const stats = await statfs("/");
    const totalBytes = Number(stats.blocks) * Number(stats.bsize);
    const availableBytes = Number(stats.bavail) * Number(stats.bsize);
    const usedBytes = totalBytes - availableBytes;
    return {
      content: [{ type: "text", text: JSON.stringify({
        totalBytes, usedBytes, availableBytes,
        usedPercent: totalBytes > 0 ? Math.round((usedBytes / totalBytes) * 10000) / 100 : 0,
      }, null, 2) }],
    };
  });
}
