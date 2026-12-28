import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import type { OAuthTokenVerifier } from "@modelcontextprotocol/express";
import { OAuthError, OAuthErrorCode, type AuthInfo } from "@modelcontextprotocol/server";
import { config } from "./config.js";

const jwks = createRemoteJWKSet(config.oauthJwksUrl);

function getScopes(payload: JWTPayload): string[] {
  const raw = payload.scope ?? payload.scp ?? payload.scopes;
  if (Array.isArray(raw)) return raw.filter((v): v is string => typeof v === "string");
  if (typeof raw === "string") return raw.split(/[ ,]+/).filter(Boolean);
  return [];
}

export const tokenVerifier: OAuthTokenVerifier = {
  async verifyAccessToken(token: string): Promise<AuthInfo> {
    try {
      const { payload } = await jwtVerify(token, jwks, {
        issuer: config.oauthIssuer,
        audience: config.oauthAudience,
        algorithms: ["RS256", "RS384", "RS512", "ES256", "ES384", "ES512"],
      });
      if (typeof payload.exp !== "number") throw new Error("JWT exp claim is required");

      const aud = Array.isArray(payload.aud) ? payload.aud : typeof payload.aud === "string" ? [payload.aud] : [];
      const resource = aud.includes(config.oauthAudience) ? new URL(config.oauthAudience) : undefined;

      return {
        token,
        clientId: (typeof payload.client_id === "string" && payload.client_id) ||
          (typeof payload.azp === "string" && payload.azp) ||
          (typeof payload.sub === "string" && payload.sub) || "unknown-client",
        scopes: getScopes(payload),
        expiresAt: payload.exp,
        resource,
      };
    } catch {
      throw new OAuthError(OAuthErrorCode.InvalidToken, "Access token is invalid or expired");
    }
  },
};
