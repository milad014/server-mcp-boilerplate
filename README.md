# Server MCP Boilerplate

A production-minded starter for deploying a remote MCP server on your own VPS.

- **Transport:** MCP Streamable HTTP
- **Runtime:** Node.js 22 + TypeScript
- **Authentication:** OAuth 2.1-compatible bearer access tokens validated against an external OAuth 2.0 / OIDC authorization server (Keycloak, Authentik, Auth0, Entra ID, etc.)
- **Deployment:** Docker Compose
- **Security:** HTTPS at the reverse proxy, JWT issuer/audience/expiry validation, scope checks, non-root container, no arbitrary shell execution.

> **OAuth architecture:** This is an MCP *resource server*. It does not issue OAuth tokens or collect passwords. Your identity provider is the authorization server and handles login, consent, PKCE, token issuance and refresh. This MCP server publishes RFC 9728 Protected Resource Metadata and validates access tokens. Do not build your own OAuth authorization server unless you have a strong reason and security expertise.

## Quick start

```bash
git clone https://github.com/milad014/server-mcp-boilerplate.git
cd server-mcp-boilerplate
cp env.example .env
```

Edit `.env`:

```dotenv
MCP_SERVER_URL=https://mcp.example.com/mcp
OAUTH_ISSUER=https://auth.example.com/realms/servers
OAUTH_JWKS_URL=https://auth.example.com/realms/servers/protocol/openid-connect/certs
OAUTH_AUDIENCE=https://mcp.example.com/mcp
OAUTH_REQUIRED_SCOPES=mcp:read
```

Start:

```bash
docker compose up -d --build
docker compose logs -f mcp
```

Put Caddy, Traefik or Nginx in front of port 3000 and terminate TLS there. The compose file binds the app to 127.0.0.1 only; do not expose plain HTTP publicly. Preserve the original Host header.

Check:

```bash
curl https://mcp.example.com/health
curl https://mcp.example.com/.well-known/oauth-protected-resource/mcp
```

An unauthenticated MCP request receives a 401 Bearer challenge with a `resource_metadata` URL. An MCP client that supports OAuth discovery follows that metadata, discovers the authorization server, completes Authorization Code + PKCE, and retries with an access token.

## OAuth provider setup

In your OAuth/OIDC provider:

1. Create an OAuth client. Enable Authorization Code and **PKCE S256**. Keep state/nonce validation enabled.
2. Set `OAUTH_ISSUER` to the exact issuer from the provider's discovery document.
3. Set `OAUTH_JWKS_URL` to its HTTPS JWKS endpoint.
4. Configure the MCP resource/audience to exactly match `MCP_SERVER_URL` including `/mcp`, and ensure access tokens contain that value in `aud`.
5. Issue `mcp:read` to clients that should access read-only tools.
6. For write tools, use a separate scope such as `mcp:write` and enforce it on those tools.

Provider notes:
- **Keycloak:** issuer is usually `https://<host>/realms/<realm>`; JWKS is `<issuer>/protocol/openid-connect/certs`. Configure an audience mapper so access tokens contain the MCP resource URL in `aud`.
- **Authentik:** configure an OAuth2/OpenID Provider; ensure issuer, audience and scope claims match.
- **Auth0 / Entra ID:** use the issuer and signing-key endpoint from discovery; configure a custom API/resource audience.

The server fails closed if issuer, JWKS signature, audience, expiry or required scopes do not validate. Provider configuration varies; verify its access-token claims before connecting an MCP client.

## Connect an MCP client

Remote MCP URL: `https://mcp.example.com/mcp`. Choose OAuth in the client. The client must support MCP Protected Resource Metadata discovery and Authorization Code with PKCE. Configure its redirect URI/client registration in your identity provider.

## Included tools

- `server_health` — read-only runtime and memory summary.
- `disk_usage` — read-only disk usage for the container filesystem.

These are deliberately read-only examples. Do not expose unrestricted shell, Docker socket, SSH private keys, or host filesystem access to an LLM. Add narrowly-scoped tools with validated inputs and authorization scopes.

## Configuration

| Variable | Required | Description |
|---|---:|---|
| `MCP_SERVER_URL` | Yes | Exact public MCP endpoint, e.g. `https://mcp.example.com/mcp` |
| `OAUTH_ISSUER` | Yes | Exact issuer URL from the identity provider |
| `OAUTH_JWKS_URL` | Yes | HTTPS JWKS endpoint |
| `OAUTH_AUDIENCE` | Yes | Expected `aud`; normally the exact MCP resource URL |
| `OAUTH_REQUIRED_SCOPES` | No | Space/comma-separated scopes; defaults to `mcp:read` |
| `PORT` | No | Internal HTTP port; defaults to `3000` |
| `HOST` | No | Bind address; defaults to `0.0.0.0` |
| `ALLOWED_HOSTS` | No | Comma-separated accepted Host names; defaults to MCP hostname |
| `NODE_ENV` | No | Runtime mode |

## Add tools

Register tools in `src/tools/register-tools.ts`. Validate inputs with Zod, avoid shell interpolation, keep tools narrow, and require stronger scopes for state-changing operations.

```ts
server.registerTool("example_read", {
  description: "A read-only example tool",
  inputSchema: z.object({ name: z.string().min(1).max(80) }),
}, async ({ name }) => ({
  content: [{ type: "text", text: `Received: ${name}` }],
}));
```

## Local development

```bash
npm install
cp env.example .env
npm run dev
npm run typecheck
npm run build
npm start
```

Use a real HTTPS URL and a test identity provider for end-to-end OAuth. Never weaken JWT validation to make tests pass.

## Operational notes

- Keep `.env` out of Git. Rotate provider secrets and keys using your provider's procedures.
- Terminate TLS at a maintained reverse proxy and restrict inbound firewall access to it.
- Run a dedicated unprivileged container per MCP server.
- Never commit live access tokens or private keys.
- Add rate limiting at the reverse proxy and monitor authentication failures.
- This template does not mount the Docker socket and does not provide generic remote command execution.

## License

MIT
