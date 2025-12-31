// Datadog HTTP Log Forwarder
// Sends structured logs directly to Datadog via HTTP API

interface DatadogLogConfig {
  apiKey: string;
  site: string;
  service: string;
  env: string;
}

let logConfig: DatadogLogConfig | null = null;

export const initDatadogLogs = (config: DatadogLogConfig): void => {
  logConfig = config;
};

export const sendLogToDatadog = async (
  message: string,
  meta: Record<string, unknown>
): Promise<void> => {
  if (!logConfig) {
    // Fallback to console if not configured
    console.log("⚠️  Datadog logs not configured, using console:", message, meta);
    return;
  }
  
  console.log(`📤 Sending log to Datadog: ${message} (trace_id: ${meta.trace_id})`);

  // Build log entry with ALL telemetry fields as top-level attributes for faceting
  const logEntry = {
    // Required Datadog fields
    ddsource: "nodejs",
    ddtags: `env:${logConfig.env},service:${logConfig.service}`,
    hostname: process.env.HOSTNAME || "localhost",
    service: logConfig.service,
    status: meta.validator_pass === false ? "error" : "info",
    
    // Human-readable message
    message: `${message}: decision=${meta.decision || "N/A"}, validator_pass=${meta.validator_pass}, tokens=${meta.total_tokens}, latency=${meta.latency_ms}ms`,
    
    // ALL telemetry fields as top-level attributes for Datadog faceting
    event_type: meta.event_type || message,
    env: logConfig.env,
    trace_id: meta.trace_id,
    prompt_version: meta.prompt_version,
    route_mode: meta.route_mode,
    model: meta.model,
    temperature: meta.temperature,
    max_output_tokens: meta.max_output_tokens,
    input_tokens: meta.input_tokens,
    output_tokens: meta.output_tokens,
    total_tokens: meta.total_tokens,
    latency_ms: meta.latency_ms,
    finish_reason: meta.finish_reason,
    validator_pass: meta.validator_pass,
    validator_error: meta.validator_error,
    safety_flags: meta.safety_flags,
    refused: meta.refused,
    blocked: meta.blocked,
  };

  try {
    // Datadog logs API format - send as array of log entries
    const url = `https://http-intake.logs.${logConfig.site}/api/v2/logs`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "DD-API-KEY": logConfig.apiKey,
      },
      body: JSON.stringify([logEntry]), // Datadog expects an array
    });

    const responseText = await response.text();
    
    if (!response.ok) {
      console.error(`❌ Failed to send log to Datadog: ${response.status} ${response.statusText}`);
      console.error(`   Response: ${responseText}`);
      console.error(`   URL: ${url}`);
      // Fallback to console
      console.log("📝 Log (console fallback):", message, meta);
    } else {
      console.log(`✅ Log sent to Datadog successfully (trace_id: ${meta.trace_id})`);
    }
  } catch (err) {
    console.error("❌ Error sending log to Datadog:", err);
    // Fallback to console
    console.log("📝 Log (console fallback):", message, meta);
  }
};

