# 1. Architecture

## The main idea

Only **one** application, the identity gateway, ever sees a password. It gives out signed **tokens**, and the others check those tokens. You can add more applications without writing another login page.

## The three applications

### identity-gateway
.NET 10 with [Duende IdentityServer](https://docs.duendesoftware.com/identityserver/), the same product as the DIT Identity Gateway.

| File | Purpose |
|---|---|
| `Program.cs` | Starts IdentityServer; sets where keys are stored |
| `Config.cs` | Which clients may log users in, and which permissions (scopes) exist |
| `HardcodedUsers.cs` | The user `alice` |
| `Pages/Account/Login.cshtml(.cs)` | The login page |
| `Pages/Account/Logout.cshtml(.cs)` | Sign out |
| `Pages/Error.cshtml(.cs)` | Shown when a client sends an invalid request |

### policy-service
A small .NET 10 API.

| File | Purpose |
|---|---|
| `Program.cs` | Token checks and endpoints |
| `Members.cs` | The shape of a member, and the code that finds one by NEP |
| `Data/members.json` | **Static data**: 100 invented members ([list](05-test-members.md)) |
| `tools/generate-members.mjs` | Creates that file |

| Endpoint | Needs | Returns |
|---|---|---|
| `GET /health` | Nothing | Status |
| `GET /api/policies` | A token with scope `policy.read` | Sample policies, and who asked |
| `GET /api/members/{nep}` | A token with scope `policy.read` | One member with all accounts, or 404 |
| `GET /api/members` | A token with scope `policy.read` | The list of test members. For testing only |

### portal-web
Next.js. It has a page in the browser **and** a server part that keeps the tokens.

| File | Purpose |
|---|---|
| `app/page.tsx` | The landing page; signed-in users go on to `/accounts` |
| `app/portal-shell/` | Header, side menu and footer around every page |
| `app/accounts/page.tsx` | Search by NEP; gets the member from policy-service |
| `app/accounts/tabs.tsx` | The six tabs of an account |
| `lib/members.ts` | Calls policy-service, and the types of its answers |
| `app/policies/` | The **Load policies** page: live data from policy-service |
| `public/icons/` | Icons exported from Figma |
| `app/auth/login/route.ts` | Starts the login |
| `app/auth/callback/route.ts` | Finishes the login |
| `app/auth/logout/route.ts` | Signs out of the portal and the gateway |
| `app/api/policies/route.ts` | Adds the token and calls policy-service |
| `lib/oidc.ts`, `lib/session.ts`, `lib/settings.ts` | Gateway connection, encrypted cookie, settings |

## Login, step by step

This is the OpenID Connect **authorization code flow with PKCE**.

```
Browser              portal-web             identity-gateway        policy-service
   │  /auth/login        │                         │                      │
   │────────────────────>│                         │                      │
   │  go to the gateway  │                         │                      │
   │<────────────────────│                         │                      │
   │  /connect/authorize, then alice / alice       │                      │
   │──────────────────────────────────────────────>│                      │
   │  go back to the portal with a one-time code   │                      │
   │<──────────────────────────────────────────────│                      │
   │  /auth/callback     │                         │                      │
   │────────────────────>│  code + client secret   │                      │
   │                     │────────────────────────>│                      │
   │                     │  ID token, access token │                      │
   │                     │<────────────────────────│                      │
   │  encrypted cookie   │                         │                      │
   │<────────────────────│                         │                      │
   │                     │                         │                      │
   │  /api/policies      │  Authorization: Bearer <access token>          │
   │────────────────────>│───────────────────────────────────────────────>│
   │                     │                         │  public keys         │
   │                     │                         │<─────────────────────│
   │  policies           │  policies               │                      │
   │<────────────────────│<───────────────────────────────────────────────│
```

1. The portal creates three random values (`state`, `nonce` and a PKCE verifier) and sends the browser to the gateway.
2. The gateway checks that the client and return address are registered in `Config.cs`, then shows the login page.
3. After a correct password, the browser returns to the portal with a **one-time code**, not a token.
4. The portal's server swaps the code for tokens, proving its identity with the client secret.
5. The tokens go into an encrypted cookie that browser JavaScript cannot read.
6. When you select **Load policies**, the portal's server adds the access token and calls policy-service.
7. policy-service checks the token and answers.

## From static data to OIPA

`/accounts?nep=527390186` makes the portal's server call `GET /api/members/527390186` with the access token. Today policy-service answers from `Data/members.json`. Later only `MemberStore` in `Members.cs` changes: it will call OIPA and fill in the same records, so the portal stays as it is.

The likely source of each part, judged by the endpoint names in the OIPA REST connector collection. The collection has no example answers, so confirm this against real ones:

| Data | OIPA endpoint |
|---|---|
| Accounts, value, units | `GET /compte/{nep}`, `GET /client/{nep}/positions` |
| Indicators (tags) | `GET /client/{nep}/indicateurs` |
| PBA | `GET /client/{nep}/planachats`, `GET /client/{nep}/comptesbancaires` |
| Tax receipts | `GET /client/{nep}/feuilletsfiscaux` |
| Freezes | `GET /client/{nep}/gels` |
| REEP / RAP | `GET /client/{nep}/programmesgouvernementaux` |
| Redemption | `GET /client/{nep}/actionsadmissibles` |
| Transactions; name, membership date, VIP | No obvious endpoint: to be clarified |

## The two tokens

| | ID token | Access token |
|---|---|---|
| Says | Who logged in | What the caller may do |
| Read by | portal-web | policy-service |
| Used for | Showing the name; signing out | Calling the API |

## What policy-service checks

| Check | Question | If it fails |
|---|---|---|
| Signature | Did our gateway sign this? | 401 |
| Issuer (`iss`) | Is it from our gateway? | 401 |
| Audience (`aud`) | Was it made for `policy-service`? | 401 |
| Expiry (`exp`) | Is it still valid? (1 hour) | 401 |
| Scope (`scope`) | Does it contain `policy.read`? | 403 |

**401** means "I don't know who you are". **403** means "I know you, but you may not do this".

## Why the browser never gets the tokens

If browser JavaScript could read a token, any malicious script on the page could steal it. Here the browser holds only an encrypted, `httpOnly` cookie. This is called the **Backend for Frontend (BFF)** pattern. Because the browser only talks to the portal, policy-service also needs no CORS settings.

## Kept simple on purpose

- One hardcoded user, in code.
- No refresh tokens: after one hour the user signs in again.
- Every signed-in user sees the same sample policies.
- One instance of each application.
- Any signed-in user can open any member. Before real data is used, policy-service must check which members a user may see.

## References

- [Authorization code flow with PKCE](https://docs.duendesoftware.com/identityserver/tokens/requesting/)
- [Protecting an API with JWT](https://learn.microsoft.com/aspnet/core/security/authentication/configure-jwt-bearer-authentication)
- [OAuth 2.0 for browser-based apps](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-browser-based-apps)
- [openid-client](https://github.com/panva/openid-client) and [iron-session](https://github.com/vvo/iron-session), the portal's two auth libraries
