# 6. Zero-NEP URL

How the CRM opens a member in the portal without the NEP (member number) ever appearing in a web address.

It follows sections 2 and 3 of the [FTQ specification](https://equisoft.atlassian.net/wiki/spaces/INSURANCEELEMENTS/pages/954925149/Spec+FTQ+Single-Tenant+Agent+Portal+Middleware+Architecture+SSO+Zero-NEP+URL+VIP+Authorization), made smaller: memory instead of Redis, and policy-service instead of two separate services.

## The problem

In step 2 the CRM linked to `/accounts?nep=527390186`. An address is a bad place for personal data:

- It stays in the browser history, bookmarks and server logs.
- People copy it into emails and chats.
- Anyone who is signed in can change the number and see another member.

## The idea: two keys

| | `contextID` | `contextHandle` |
|---|---|---|
| Purpose | Carry the member from the CRM to the portal | Remember the member in one browser tab |
| Seen in a URL? | Yes, once | Never. It travels in the `X-Member-Context` header |
| Works | **Once**, within 5 minutes | Until 30 minutes without use |
| Works for | The user who clicked in the CRM | That user, in that login session |
| Looks like | A random GUID | 64 random characters |
| Kept in the browser | Nowhere | `sessionStorage` of the tab |

Both are random. Neither contains the NEP, so nobody can work it out from them. Only policy-service knows which NEP belongs to which key.

## The flow

```
Browser               crm-web            portal-web                    policy-service
   │ POST /open-member   │                   │                               │
   │ (NEP in the body)   │                   │                               │
   │────────────────────>│  POST /placerContenu  { nep, createdBy }          │
   │                     │──────────────────────────────────────────────────>│ remember
   │                     │  { contextID }                                    │ contextID -> NEP
   │  go to /home?contextID=<GUID>           │                               │
   │<────────────────────│<──────────────────────────────────────────────────│
   │                                         │                               │
   │  /home?contextID=<GUID>                 │                               │
   │────────────────────────────────────────>│                               │
   │  not signed in? SSO, then back here     │                               │
   │<───────────────────────────────────────>│                               │
   │                                         │                               │
   │  POST /api/sso/resolve-context          │  POST /api/v1/sso/            │ delete contextID,
   │  { contextId }                          │       resolve-context         │ check the user,
   │────────────────────────────────────────>│──────────────────────────────>│ remember
   │  { contextHandle }                      │                               │ handle -> NEP
   │<────────────────────────────────────────│<──────────────────────────────│
   │  keep the handle in this tab,           │                               │
   │  go to /accounts                        │                               │
   │                                         │                               │
   │  GET /api/member-funds/overview         │  GET /api/v1/member-funds/    │ check the user,
   │  X-Member-Context: <handle>             │      overview                 │ find the NEP
   │────────────────────────────────────────>│──────────────────────────────>│
   │  the member                             │                               │
   │<────────────────────────────────────────│<──────────────────────────────│
```

1. **Click.** The NEP in the CRM is a form button, not a link, so it is sent in the request body.
2. **Create.** The CRM's server gets a token for itself from the gateway. It sends the NEP and the user's Entra object ID (`createdBy`) to policy-service, which stores both and returns a `contextID`.
3. **Redirect.** The CRM sends the browser to the portal with only the `contextID`.
4. **Sign in.** If the portal has no session, it keeps the `contextID` in its encrypted login cookie, signs the user in through the gateway, and returns to `/home`.
5. **Resolve.** The page posts the `contextID`. policy-service **deletes it**, checks that the same user created it, and returns a `contextHandle`.
6. **Clean up.** The page keeps the handle in the tab and replaces the address with `/accounts`. The `contextID` leaves the history too.
7. **Read.** Every request for the member sends the handle in a header. policy-service checks its owner each time.

The portal's server sits in the middle in steps 5 and 7 because it holds the access token. See [why the browser never gets the tokens](01-architecture.md#why-the-browser-never-gets-the-tokens).

## The endpoints of policy-service

| Endpoint | Called by | Scope | Send | Returns |
|---|---|---|---|---|
| `POST /placerContenu` | CRM | `context.create` | `{ "nep": "527390186", "createdBy": "<object ID>" }` | `{ "contextID": "<GUID>" }` |
| `POST /api/v1/sso/resolve-context` | Portal | `policy.read` | `{ "contextId": "<GUID>" }` | `{ "contextHandle": "<handle>" }` |
| `GET /api/v1/member-funds/overview` | Portal | `policy.read` | Header `X-Member-Context: <handle>` | The member with all accounts |

| Status | Meaning |
|---|---|
| 400 | The CRM did not send `createdBy` |
| 401 | No valid access token |
| 403 | The token does not have the scope, or the key belongs to another user or login session |
| 404 | No member has this NEP |
| 410 | The key is used, expired or unknown |

**The two scopes keep the applications apart.** The CRM can open a member but not read one. The portal can read an opened member but cannot choose a NEP.

**Two old endpoints are gone:** `GET /api/members/{nep}` and `GET /api/members`. With them, anyone with a portal token could still read any member by number, and hiding the NEP in the URL would protect nothing. The portal's list of test members used them, so it is gone too: always start from the CRM.

## Where the keys are kept

In the specification, a separate **Informative Token** service creates the `contextID`, and a middleware reads it over HTTP with `GET /recupererContenu?estSupprimeCache=true`. Here, policy-service plays both parts. It therefore reads its own memory with a normal method call, and there is **no** `/recupererContenu` endpoint: nobody else needs it, and an unused endpoint that returns NEPs would only be a risk.

Both parts are in `src/services/policy-service/MemberContexts.cs`:

| Class | Plays the part of | Remembers |
|---|---|---|
| `InformativeTokenStore` | Informative Token service: `Put` = `placerContenu`, `Take` = `recupererContenu` | `contextID` → NEP, creator |
| `MemberContextStore` | The middleware's Redis | `contextHandle` → NEP, owner, login session |

Both use .NET's `IMemoryCache`. `Take` reads and deletes under a lock, so when several requests arrive together, only one gets the NEP.

### What memory instead of Redis means

| Situation | Result |
|---|---|
| policy-service restarts or is deployed again | All keys are lost. The user opens the member from the CRM again |
| Two instances of policy-service | **Does not work:** each has its own memory. `main.tf` sets `worker_count = 1` |

To move to Redis later, change only these two classes. `Take` must stay one single step; Redis has the `GETDEL` command for this.

## What happens when somebody shares a link

In this example "alice" and "bob" are two people with Microsoft accounts, not the gateway's two test users.

| Shared with bob | What bob sees | Why |
|---|---|---|
| `/accounts` | "No member is open" | His tab has no handle |
| The CRM's link, after alice opened it | "This link has expired or was already used" (410) | It works once |
| The CRM's link, before alice opened it | "This member was opened by another user" (403) | It was created by alice |
| Alice's `contextHandle`, copied from her browser | 403 | It belongs to alice |

In the third case the link is also used up, so alice must click again in the CRM. That is on purpose: a link that reached the wrong person should stop working.

The specification leaves the third case open ("confirm with FTQ"), because their service does not yet record who created the token. Here the CRM's server names the user in `createdBy`, and only that user can open the link ([why we may trust it](08-crm-direct-entra-sso.md#who-may-say-what)).

The handle is also tied to the login session (`sid`). After signing out and in again, alice must open the member from the CRM again.

## Try it

Start the four applications ([run locally](02-run-locally.md)) and use a private window.

1. Sign in to the CRM with your Microsoft account and click a NEP. The address is only `/accounts`.
2. Open the browser's developer tools (F12), **Network** tab, and refresh. Select `overview`: the handle is in the request headers.
3. Copy the address into a new tab: "No member is open".
4. Go back to the CRM and click another NEP in a second tab. Each tab keeps its own member.

To see bob being refused:

1. Stop the portal (terminal 3), so that it cannot use the link.
2. In the CRM, click a NEP. The browser cannot open the page, but the address bar shows `/home?contextID=...`. Copy it.
3. Start the portal again. Within 5 minutes, open the address in **another browser**, without `&idp=entra` at the end, and sign in as `bob` / `bob`.

## Code map

| File | Part |
|---|---|
| `crm-web/app/saver-list.tsx` | The NEP as a form button |
| `crm-web/app/open-member/route.ts` | Calls `/placerContenu` and redirects |
| `policy-service/MemberContexts.cs` | Both stores |
| `policy-service/Program.cs` | The three endpoints and the user checks |
| `portal-web/app/home/` | Receives the `contextID` and swaps it |
| `portal-web/app/api/` | Adds the access token and calls policy-service |
| `portal-web/lib/member-context.ts` | The handle in `sessionStorage`, and the error messages |
| `portal-web/app/accounts/member-details.tsx` | Loads and shows the member |
| `identity-gateway/Config.cs` | The scope `context.create` |

## Compared with the specification

| Specification | This lab |
|---|---|
| Separate Informative Token service and FTQ middleware | Both inside policy-service |
| Redis, 30 minutes sliding | Memory, 30 minutes sliding |
| The middleware signs in to the token service with a system user (`/authentifier`, ADFS) | Not needed: same service |
| The browser calls the middleware with its own token | The portal's server holds the token and passes the call on |
| The page is `/member-funds` | The page is `/accounts` |
| One endpoint for each tab | One `overview` endpoint with everything |
| VIP check in `resolve-context` | **Not yet:** any user of the CRM can open a VIP member. This is step 6 |

## Good to know

- **The NEP is still on the screen**, in the CRM and in the portal, and in the data the page loads. The goal is only to keep it out of addresses.
- **Loading `/home` does not use up the link.** Only the POST that follows does. Email scanners and link previews, which only load pages, cannot break a link.
- The `contextID` can appear in the portal's server log. By then it is normally used up, and it works only for its creator.
- The 5 minutes include signing in. Someone who takes longer sees "expired" and clicks again in the CRM.
