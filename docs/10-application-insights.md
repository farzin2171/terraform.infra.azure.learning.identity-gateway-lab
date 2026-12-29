# 10. Application Insights & Logging

How all four applications send requests, outgoing HTTP calls, exceptions and structured logs to **Azure Application Insights**, so you can trace a user's click from the CRM through the gateway and portal to policy-service in one place.

## Architecture

```
  crm-web          portal-web       identity-gateway      policy-service
 (Next.js)          (Next.js)            (.NET 10)           (.NET 10)
     │                  │                    │                   │
     │ @azure/monitor-  │ @azure/monitor-    │ Azure.Monitor.    │ Azure.Monitor.
     │ opentelemetry    │ opentelemetry      │ OpenTelemetry     │ OpenTelemetry
     └──────────────────┴─────────┬──────────┴───────────────────┘
                                  │ HTTPS (APPLICATIONINSIGHTS_CONNECTION_STRING)
                                  ▼
                   ┌──────────────────────────────┐
                   │     Application Insights     │  appi-idglab-dev
                   │  (Application Map, Search,   │
                   │   Live Metrics, Alerts)      │
                   └──────────────┬───────────────┘
                                  │ stores tables in
                                  ▼
                   ┌──────────────────────────────┐
                   │   Log Analytics Workspace    │  log-idglab-dev
                   │  (AppTraces, AppRequests,    │  30-day retention
                   │   AppDependencies, ...)      │
                   └──────────────────────────────┘
```

All four apps share **one** Application Insights resource so distributed tracing works out of the box: when the CRM calls `policy-service` or the portal calls `policy-service`, OpenTelemetry attaches a W3C `traceparent` header, giving the whole chain one `OperationId`. Each app sets `OTEL_SERVICE_NAME` (`crm-web`, `portal-web`, `identity-gateway`, `policy-service`), which becomes `AppRoleName` / `cloud_RoleName` in Application Insights.

## What Terraform creates

`src/terraform/monitoring.tf` adds two resources (bringing the total from 11 to **13**):

| Resource | Name | Purpose |
|---|---|---|
| `azurerm_log_analytics_workspace.main` | `log-<app>-<env>` | Stores the telemetry tables (`PerGB2018`, 30-day retention) |
| `azurerm_application_insights.main` | `appi-<app>-<env>` | Application Insights (`web`), backed by that workspace |

Terraform also adds two app settings to **all four** `azurerm_linux_web_app` resources:

| Setting | Value | Meaning |
|---|---|---|
| `APPLICATIONINSIGHTS_CONNECTION_STRING` | `azurerm_application_insights.main.connection_string` | Where to send telemetry |
| `OTEL_SERVICE_NAME` | `identity-gateway`, `policy-service`, `portal-web`, or `crm-web` | The app's name in Application Map and KQL queries |

## How each application sends telemetry

Telemetry is **enabled only when `APPLICATIONINSIGHTS_CONNECTION_STRING` is set**. Locally (guide 2 or Docker Compose in guide 9) the variable is empty, so nothing tries to reach Azure and logs simply print to your terminal.

### .NET 10 (`identity-gateway`, `policy-service`)

- Package: `Azure.Monitor.OpenTelemetry.AspNetCore`
- Wiring in `Program.cs`:
  ```csharp
  if (!string.IsNullOrWhiteSpace(builder.Configuration["APPLICATIONINSIGHTS_CONNECTION_STRING"]))
  {
      builder.Services.AddOpenTelemetry().UseAzureMonitor();
  }
  ```
- What it sends automatically:
  - Incoming HTTP requests (`AppRequests`)
  - Outgoing `HttpClient` calls, such as Entra ID discovery/token calls (`AppDependencies`)
  - Unhandled exceptions (`AppExceptions`)
  - Every `ILogger` message at `Information` and above (`AppTraces`), with structured properties preserved as `Properties`

### Next.js 16 / Node.js 24 (`portal-web`, `crm-web`)

- Packages: `@azure/monitor-opentelemetry` and `@opentelemetry/api-logs`
- Startup hook in `instrumentation.ts` (Next.js calls `register()` automatically on server start, both in `next dev` and in the `standalone` server):
  ```ts
  export async function register() {
    if (
      process.env.NEXT_RUNTIME === "nodejs" &&
      process.env.APPLICATIONINSIGHTS_CONNECTION_STRING
    ) {
      const { useAzureMonitor } = await import("@azure/monitor-opentelemetry");
      useAzureMonitor();
    }
  }
  ```
- `next.config.ts` lists both packages in `serverExternalPackages` so Next.js does not bundle their dynamic instrumentation hooks and still copies them into `.next/standalone/node_modules`.
- `lib/logger.ts` writes every log message to **both**:
  1. `console.info` / `console.warn` / `console.error` (so local terminals, `docker compose logs`, and `az webapp log tail` show them), and
  2. `@opentelemetry/api-logs` (which sends them to Application Insights `AppTraces` with structured attributes when `useAzureMonitor()` is active, and is a no-op otherwise).

## What is logged (and what is never logged)

| App | Events logged |
|---|---|
| `identity-gateway` | Skipping login page for `idp:entra`; local sign-in success and failed password; external Entra challenge, callback success, and callback failure/missing claims; sign-out |
| `policy-service` | `placerContenu` context created, missing `createdBy`, or member not found; `resolve-context` resolved, gone/expired (410), or wrong user (403); `member-funds/overview` served, handle gone (410), or owner mismatch (403) |
| `portal-web` | Sign-in started (silent / `idp` / `hasContextId`); silent `login_required`; sign-in succeeded or failed; sign-out; non-OK or failed calls to `policy-service` |
| `crm-web` | Entra sign-in started, succeeded, or failed; sign-out; `contextID` created for portal; errors opening the portal |

**Never logged:** the NEP (member number — see [Zero-NEP URL](06-zero-nep-url.md)), passwords, client secrets, access tokens, ID tokens, or `contextHandle` values.

## Viewing logs in Azure

After deploying (`terraform apply` + deploying all four apps in [Deploy to Azure](03-deploy-to-azure.md)):

1. Open the [Azure Portal](https://portal.azure.com) → resource group `idglab-dev-rg` → **Application Insights** (`appi-idglab-dev`).
2. **Application Map** (left menu): shows all four apps as separate nodes (`crm-web`, `portal-web`, `identity-gateway`, `policy-service`) and the calls between them.
3. **Transaction Search**: filter by Event type (**Trace**, **Request**, **Dependency**, **Exception**) and Cloud role name.
4. **Logs** (KQL queries — telemetry usually appears within 1–3 minutes):

### Recent logs across all four apps
```kusto
traces
| where timestamp > ago(1h)
| project timestamp, cloud_RoleName, severityLevel, message, customDimensions
| order by timestamp desc
| take 100
```

### Trace one CRM-to-portal click end to end
Find the `contextID` in `traces`, then filter by its `operation_Id` across requests, dependencies and traces:
```kusto
let opId = toscalar(
    traces
    | where timestamp > ago(1h)
    | where message contains "placerContenu: created context"
    | top 1 by timestamp desc
    | project operation_Id
);
union requests, dependencies, traces, exceptions
| where operation_Id == opId
| project timestamp, itemType, cloud_RoleName, name, resultCode, message
| order by timestamp asc
```

### Failed requests and warnings (401, 403, 410, 5xx)
```kusto
requests
| where timestamp > ago(1h) and toint(resultCode) >= 400
| project timestamp, cloud_RoleName, name, url, resultCode, duration
| order by timestamp desc
```

## Optional: test Application Insights from your local machine

If you already ran `terraform apply` and want a local app to send telemetry to Azure without deploying, set `APPLICATIONINSIGHTS_CONNECTION_STRING` and `OTEL_SERVICE_NAME` in that terminal before starting the app. Unset them when done.

## Cost

Log Analytics (`PerGB2018`) includes a free allowance and charges per GB ingested; for a learning lab with light traffic the cost is pennies or zero. `terraform destroy` deletes both the Application Insights resource and the Log Analytics workspace along with the rest of the resource group.

## Code map

| File | Purpose |
|---|---|
| `src/terraform/monitoring.tf` | Log Analytics workspace and Application Insights |
| `src/terraform/{identity-gateway,policy-service,portal-web,crm-web}.tf` | `APPLICATIONINSIGHTS_CONNECTION_STRING` and `OTEL_SERVICE_NAME` app settings |
| `src/terraform/outputs.tf` | `application_insights_name` and `log_analytics_workspace_name` |
| `src/apps/identity-gateway/Program.cs`, `Pages/Account/*.cshtml.cs` | OpenTelemetry setup and auth event logs |
| `src/services/policy-service/Program.cs` | OpenTelemetry setup and context/overview logs |
| `src/apps/portal-web/instrumentation.ts`, `lib/logger.ts`, `next.config.ts` | Next.js OpenTelemetry hook and structured logger |
| `src/apps/crm-web/instrumentation.ts`, `lib/logger.ts`, `next.config.ts` | Next.js OpenTelemetry hook and structured logger |

## Troubleshooting

| Problem | Likely cause |
|---|---|
| No data in Application Insights right after deploying | Wait 2–3 minutes for ingestion, and make a few requests to the CRM/portal first |
| All apps show under the same role name | `OTEL_SERVICE_NAME` is missing on the web app: run `terraform apply` |
| Next.js app logs appear in `az webapp log tail` but not in `traces` | The app was deployed before `@azure/monitor-opentelemetry` was added, or `instrumentation.ts` was not built into `.next/standalone`: rebuild (`npm run build`) and redeploy |
| Local dev throws no errors and sends nothing to Azure | Expected: `APPLICATIONINSIGHTS_CONNECTION_STRING` is not set locally |

## References

- [Azure Monitor OpenTelemetry for .NET](https://learn.microsoft.com/azure/azure-monitor/app/opentelemetry-enable?tabs=aspnetcore)
- [Azure Monitor OpenTelemetry for Node.js](https://learn.microsoft.com/azure/azure-monitor/app/opentelemetry-enable?tabs=nodejs)
- [Next.js `instrumentation.ts`](https://nextjs.org/docs/app/guides/instrumentation)
