import { createMcpExpressApp, getOAuthProtectedResourceMetadataUrl, requireBearerAuth } from "@modelcontextprotocol/express";
import { toNodeHandler } from "@modelcontextprotocol/node";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { config } from "./config.js";
import { tokenVerifier } from "./auth.js";
import { registerTools } from "./tools/register-tools.js";

const resourceMetadataUrl = getOAuthProtectedResourceMetadataUrl(config.mcpServerUrl);
const auth = requireBearerAuth({
  verifier: tokenVerifier,
  requiredScopes: config.requiredScopes,
  resourceMetadataUrl,
  expectedResource: new URL(config.oauthAudience),
});

const app = createMcpExpressApp({ host: config.host, allowedHosts: config.allowedHosts });
app.disable("x-powered-by");

app.get("/health", (_req, res) => res.status(200).json({ status: "ok", service: "server-mcp-boilerplate" }));

app.get(resourceMetadataUrl.pathname, (_req, res) => {
  res.status(200).json({
    resource: config.mcpServerUrl.toString(),
    authorization_servers: [config.oauthIssuer],
    bearer_methods_supported: ["header"],
    scopes_supported: config.requiredScopes,
  });
});

const nodeHandler = toNodeHandler(createMcpHandler(() => {
  const server = new McpServer({ name: "server-mcp-boilerplate", version: "1.0.0" });
  registerTools(server);
  return server;
}));

app.all("/mcp", auth, (req, res) => {
  void nodeHandler(req, res, req.body);
});

app.listen(config.port, config.host, () => {
  console.log(`MCP listening on ${config.host}:${config.port}`);
  console.log(`Public endpoint: ${config.mcpServerUrl.toString()}`);
  console.log(`OAuth issuer: ${config.oauthIssuer}`);
  console.log(`Protected resource metadata: ${resourceMetadataUrl.toString()}`);
});
