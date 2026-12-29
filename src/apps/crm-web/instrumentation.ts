// Runs once when the Next.js server starts (docs/10-application-insights.md).
// Sends requests, outgoing fetch calls, exceptions and logs to Application
// Insights when APPLICATIONINSIGHTS_CONNECTION_STRING is set; otherwise a no-op.
export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.APPLICATIONINSIGHTS_CONNECTION_STRING
  ) {
    const { useAzureMonitor } = await import("@azure/monitor-opentelemetry");
    useAzureMonitor();
  }
}
