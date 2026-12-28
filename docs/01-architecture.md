# 1. Architecture

## The main idea

Only **one** application, the identity gateway, ever sees a password. It gives out signed **tokens**, and the others check those tokens. You can add more applications without writing another login page.

## The four applications

### identity-gateway
.NET 10 with [Duende IdentityServer](https://docs.duendesoftware.com/identityserver/), the same product as the DIT Identity Gateway.

| File | Purpose |
|---|---|
| `Program.cs` | Starts IdentityServer; sets where keys are stored |
| `Config.cs` | Which clients may log users in, and which permissions (scopes) exist |
| `HardcodedUsers.cs` | The users `alice` and `bob` |
| `GatewayProfileService.cs` | Emits `name` and requested claims for both local and external OIDC users |
| `Pages/Account/Login.cshtml(.cs)` | The login page (local form, plus "Sign in with Microsoft" when Entra ID is configured) |
| `Pages/Account/ExternalLogin.cshtml(.cs)` | Federated OIDC challenge and callback ([guide](07-external-oidc-entra-id.md)) |
| `Pages/Account/Logout.cshtml(.cs)` | Sign out |
| `Pages/Error.cshtml(.cs)` | Shown when a client sends an invalid request |

It knows two **clients**, each with its own secret and return address:

| Client | Application | Scopes |
|---|---|---|
| `portal-web` | Portal | `openid`, `profile`, `policy.read` |
| `crm-web` | CRM | `openid`, `profile`, `context.create`. It may open a member in the portal, but not read one |

### policy-service
A small .NET 10 API.

| File | Purpose |
|---|---|
| `Program.cs` | Token checks and endpoints |
| `Members.cs` | The shape of a member, and the code that finds one by NEP |
| `MemberContexts.cs` | Remembers, in memory, which member a user opened ([design](06-zero-nep-url.md)) |
| `Data/members.json` | **Static data**: 100 invented members ([list](05-test-members.md)) |
| `tools/generate-members.mjs` | Creates that file |

| Endpoint | Needs | Returns |
|---|---|---|
| `GET /health` | Nothing | Status |
| `GET /api/policies` | A token with scope `policy.read` | Sample policies, and who asked |
| `POST /placerContenu` | A token with scope `context.create` | A one-time `contextID` for a NEP |
| `POST /api/v1/sso/resolve-context` | A token with scope `policy.read` | A `contextHandle` for a `contextID` |
| `GET /api/v1/member-funds/overview` | A token with scope `policy.read`, and the header `X-Member-Context` | One member with all accounts |

No endpoint lets the portal ask for a NEP. It can read only a member that the same user opened from the CRM.

### portal-web
Next.js. It has a page in the browser **and** a server part that keeps the tokens.

| File | Purpose |
|---|---|
| `app/page.tsx` | The landing page. Tries a silent login first; signed-in users go on to `/accounts` |
| `app/portal-shell/` | Header, side menu and footer around every page |
| `app/home/` | Where the CRM sends the user: swaps the `contextID` for a handle |
| `app/accounts/member-details.tsx` | Loads and shows the member this browser tab opened |
| `app/accounts/tabs.tsx` | The six tabs of an account |
| `app/api/`, `lib/policy-service.ts` | Add the access token and call policy-service for the browser |
| `lib/member-context.ts` | Keeps the handle in the browser tab |
| `lib/members.ts` | The types of a member |
| `public/icons/` | Icons exported from Figma |
| `app/auth/login/route.ts` | Starts the login, and remembers the `contextID` if there is one |
| `app/auth/callback/route.ts` | Finishes the login, and goes back to `/home` if there was a `contextID` |
| `app/auth/logout/route.ts` | Signs out of the portal and the gateway |
| `lib/oidc.ts`, `lib/session.ts`, `lib/settings.ts` | Gateway connection, encrypted cookie, settings |

### crm-web
Next.js. "Orchid CRM" stands in for a customer's own CRM, so it looks nothing like the portal.

| File | Purpose |
|---|---|
| `app/page.tsx` | The sign-in card, or the list of savers |
| `app/saver-list.tsx` | Search by NEP or name. Each NEP is a button that opens the portal |
| `app/open-member/route.ts` | Swaps the NEP for a `contextID` and sends the user to the portal |
| `data/savers.json` | **Static data**: the same 100 NEPs as policy-service, written by the same generator |
| `app/auth/`, `lib/` | Login code, copied from the portal on purpose: a real CRM would be a separate product |

Cases, Calls and Reports in the side menu are only for show.

## Login, step by step

This is the OpenID Connect **authorization code flow with PKCE**. The CRM signs in the same way, with other scopes.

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
   │  load the member    │  Authorization: Bearer <access token>          │
   │────────────────────>│───────────────────────────────────────────────>│
   │                     │                         │  public keys         │
   │                     │                         │<─────────────────────│
   │  the member         │  member                 │                      │
   │<────────────────────│<───────────────────────────────────────────────│
```

1. The portal creates three random values (`state`, `nonce` and a PKCE verifier) and sends the browser to the gateway.
2. The gateway checks that the client and return address are registered in `Config.cs`, then shows the login page.
3. After a correct password, the browser returns to the portal with a **one-time code**, not a token.
4. The portal's server swaps the code for tokens, proving its identity with the client secret.
5. The tokens go into an encrypted cookie that browser JavaScript cannot read.
6. When you open a member, the portal's server adds the access token and calls policy-service.
7. policy-service checks the token and answers.

## Single sign-on: from the CRM to the portal

The user is signed in to the CRM, has never opened the portal, and clicks a NEP. The CRM first swaps the NEP for a one-time `contextID` ([the full design](06-zero-nep-url.md)), then:

```
Browser                          portal-web                identity-gateway
   │  /home?contextID=<GUID>         │                            │
   │────────────────────────────────>│  no portal session         │
   │  go to /auth/login?contextID=.. │                            │
   │<────────────────────────────────│                            │
   │  /auth/login?contextID=...      │                            │
   │────────────────────────────────>│  keep the contextID in the │
   │  go to the gateway              │  encrypted login cookie    │
   │<────────────────────────────────│                            │
   │  /connect/authorize + the gateway's own login cookie         │
   │─────────────────────────────────────────────────────────────>│
   │  "I know you": one-time code, NO login page                  │
   │<─────────────────────────────────────────────────────────────│
   │  /auth/callback                 │  code -> tokens            │
   │────────────────────────────────>│───────────────────────────>│
   │  go to /home?contextID=<GUID>   │                            │
   │<────────────────────────────────│                            │
```
**Why there is no password:** when alice signed in to the CRM, she did it on the gateway's page, and the gateway put its own cookie in her browser. The portal sends the browser to that same gateway, which recognises the cookie. The CRM and the portal never share a cookie, token or secret with each other.

| Portal session | Gateway session | What the user sees |
|---|---|---|
| Yes | Any | The member, at once |
| No | Yes | The member, after a few quick redirects. **This is SSO** |
| No | No | The login page once, then the same member |

Good to know:

- The CRM sends only a `contextID`, never proof of who the user is. The portal always asks the gateway.
- The login remembers only the `contextID`, not a full return address. A forged link therefore cannot send the user to another website after login.
- **Signing out** ends the session of that application and of the gateway. The other application keeps its own session, for up to an hour.

### Silent login: opening the portal directly

The user is signed in to the CRM and opens the portal's own address. The portal cannot see the CRM's session, so it asks the gateway quietly, with the standard OpenID Connect option **`prompt=none`**: "sign this user in if you know them, but never show a page".

| Gateway session | Gateway's answer | What the user sees |
|---|---|---|
| Yes | A one-time code | The Accounts page, already signed in. It asks to open a member from the CRM |
| No | `error=login_required` | The landing page with the sign-in button |

1. `app/page.tsx` finds no portal session and goes to `/auth/login?silent=1`.
2. `app/auth/login/route.ts` adds `prompt=none` and sends the browser to the gateway.
3. `app/auth/callback/route.ts` signs the user in, or goes to `/?signin=required`. That mark tells the landing page not to try again; without it, the browser would loop forever.

A click on a NEP does not use `prompt=none`: if the gateway session is gone, the user should get the login page, not the landing page.

**When silent login cannot work:** it depends on the *gateway* session, not on the CRM's. If the user signs out of the portal, the gateway session ends too. The CRM may still look signed in, but the next visit to the portal needs the password.

## Compared with the FTQ specification

The lab follows the main flow of the [FTQ single-tenant specification](https://equisoft.atlassian.net/wiki/spaces/INSURANCEELEMENTS/pages/954925149/Spec+FTQ+Single-Tenant+Agent+Portal+Middleware+Architecture+SSO+Zero-NEP+URL+VIP+Authorization). The zero-NEP part is compared in [its own guide](06-zero-nep-url.md#compared-with-the-specification). Still left for later:

| Specification | This lab |
|---|---|
| VIP members need the `ftq.memberfunds.vip` permission, otherwise 403 | No VIP check |
| The gateway hands the login to Entra ID (SAML) | Optional Entra ID login via OIDC ([guide](07-external-oidc-entra-id.md)), plus two hardcoded local users |
| Live data from OIPA | A static file |
## From static data to OIPA

For every member, the portal calls `GET /api/v1/member-funds/overview`. Today policy-service answers from `Data/members.json`. Later only `MemberStore` in `Members.cs` changes: it will call OIPA and fill in the same records, so the portal stays as it is.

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

- Two hardcoded users, in code.
- No refresh tokens: after one hour the user signs in again.
- The CRM's list is a static file.
- Open members are kept in memory, so policy-service must run as one instance.
- One instance of each application.
- Any CRM user can open any member, including VIP members. Before real data is used, policy-service must check which members a user may see.

## References

- [Authorization code flow with PKCE](https://docs.duendesoftware.com/identityserver/tokens/requesting/)
- [Protecting an API with JWT](https://learn.microsoft.com/aspnet/core/security/authentication/configure-jwt-bearer-authentication)
- [OAuth 2.0 for browser-based apps](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-browser-based-apps)
- [openid-client](https://github.com/panva/openid-client) and [iron-session](https://github.com/vvo/iron-session), the two auth libraries of the portal and the CRM
