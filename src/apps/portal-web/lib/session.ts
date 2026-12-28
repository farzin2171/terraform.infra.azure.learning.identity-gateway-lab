import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import { settings } from "./settings";

// The session is an ENCRYPTED cookie. Only this server has the password, and
// httpOnly stops browser JavaScript from reading it at all.
function options(cookieName: string, ttlSeconds: number): SessionOptions {
  return {
    cookieName,
    password: settings.sessionPassword,
    ttl: ttlSeconds,
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: settings.appBaseUrl.startsWith("https://"),
    },
  };
}

export interface UserSession {
  name?: string;
  accessToken?: string; // sent to policy-service
  idToken?: string; // sent to the gateway when signing out
}

// One hour, the same as AccessTokenLifetime in the gateway's Config.cs.
export async function getUserSession() {
  return getIronSession<UserSession>(await cookies(), options("portal_session", 3600));
}

// Remembers one login attempt while the user is away at the gateway.
export interface LoginAttempt {
  codeVerifier?: string;
  state?: string;
  nonce?: string;
  nep?: string; // the member to open after login, when the CRM sent the user
  silent?: boolean; // the gateway was asked not to show a login page
}

export async function getLoginAttempt() {
  return getIronSession<LoginAttempt>(await cookies(), options("portal_login", 600));
}
