import { logs, SeverityNumber } from "@opentelemetry/api-logs";

type Attributes = Record<string, string | number | boolean | undefined>;

// Writes to console (for local terminals, Docker logs and `az webapp log tail`)
// AND emits an OpenTelemetry log record for Application Insights (`traces`).
// When Application Insights is not configured, the OTel logger is a no-op.
function emit(
  level: "info" | "warn" | "error",
  severityNumber: SeverityNumber,
  message: string,
  attributes?: Attributes,
  error?: unknown,
) {
  const clean: Record<string, string | number | boolean> = {};
  if (attributes) {
    for (const [k, v] of Object.entries(attributes)) {
      if (v !== undefined) clean[k] = v;
    }
  }
  if (error !== undefined) {
    clean.error = error instanceof Error ? error.message : String(error);
  }

  const line = Object.keys(clean).length ? `${message} ${JSON.stringify(clean)}` : message;
  console[level](`[portal-web] ${line}`);

  logs.getLogger("portal-web").emit({
    severityNumber,
    severityText: level.toUpperCase(),
    body: message,
    attributes: clean,
  });
}

export const logger = {
  info: (message: string, attributes?: Attributes) =>
    emit("info", SeverityNumber.INFO, message, attributes),
  warn: (message: string, attributes?: Attributes) =>
    emit("warn", SeverityNumber.WARN, message, attributes),
  error: (message: string, error?: unknown, attributes?: Attributes) =>
    emit("error", SeverityNumber.ERROR, message, attributes, error),
};
