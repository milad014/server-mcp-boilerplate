function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function parseUrl(name: string, value: string): URL {
  const url = new URL(value);
  if (url.protocol !== "https:" && process.env.NODE_ENV === "production") {
    throw new Error(`${name} must use HTTPS in production`);
  }
  return url;
}

const mcpServerUrl = parseUrl("MCP_SERVER_URL", required("MCP_SERVER_URL"));
if (!mcpServerUrl.pathname || mcpServerUrl.pathname === "/") {
  throw new Error("MCP_SERVER_URL must include the MCP endpoint path, normally /mcp");
}
if (mcpServerUrl.search || mcpServerUrl.hash) {
  throw new Error("MCP_SERVER_URL must not contain a query string or fragment");
}

export const config = {
  host: process.env.HOST?.trim() || "0.0.0.0",
  port: Number.parseInt(process.env.PORT || "3000", 10),
  mcpServerUrl,
  oauthIssuer: parseUrl("OAUTH_ISSUER", required("OAUTH_ISSUER")).toString().replace(/\/$/, ""),
  oauthJwksUrl: parseUrl("OAUTH_JWKS_URL", required("OAUTH_JWKS_URL")),
  oauthAudience: required("OAUTH_AUDIENCE"),
  requiredScopes: (process.env.OAUTH_REQUIRED_SCOPES || "mcp:read").split(/[ ,]+/).map((s) => s.trim()).filter(Boolean),
  allowedHosts: (process.env.ALLOWED_HOSTS || mcpServerUrl.hostname).split(",").map((s) => s.trim()).filter(Boolean),
};

if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) throw new Error("PORT must be a valid TCP port");
if (config.requiredScopes.length === 0) throw new Error("At least one required OAuth scope is needed");
