import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import { settings } from "./settings";

// The session is an ENCRYPTED cookie that browser JavaScript cannot read.
// The names start with "crm_" because on localhost all ports share cookies:
// with the portal's names, the two apps would overwrite each other's session.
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
  accessToken?: string; // sent to policy-service to open a member in the portal
  idToken?: string; // sent to the gateway when signing out
}

export async function getUserSession() {
  return getIronSession<UserSession>(await cookies(), options("crm_session", 3600));
}

// Remembers one login attempt while the user is away at the gateway.
export interface LoginAttempt {
  codeVerifier?: string;
  state?: string;
  nonce?: string;
}

export async function getLoginAttempt() {
  return getIronSession<LoginAttempt>(await cookies(), options("crm_login", 600));
}
