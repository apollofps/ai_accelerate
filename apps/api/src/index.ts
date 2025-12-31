// CRITICAL: Initialize dd-trace FIRST before ANY other imports
// This allows dd-trace to patch modules for automatic instrumentation
if (process.env.DD_TRACE_ENABLED === "true" && process.env.DD_API_KEY) {
  try {
    // Set environment variables that dd-trace needs
    process.env.DD_API_KEY = process.env.DD_API_KEY;
    process.env.DD_SITE = process.env.DD_SITE || "datadoghq.com";
    process.env.DD_SERVICE = process.env.DD_SERVICE || "compliance-api";
    process.env.DD_ENV = process.env.DD_ENV || "dev";
    
    // Use require for dd-trace (it needs CommonJS for patching)
    const tracer = require("dd-trace");
    tracer.init({
      service: process.env.DD_SERVICE,
      env: process.env.DD_ENV,
      version: "1.0.0",
      logInjection: true,
      runtimeMetrics: true,
      // Explicitly set API key and site for trace submission
      apiKey: process.env.DD_API_KEY,
      site: process.env.DD_SITE,
      // Enable Express instrumentation
      plugins: {
        express: {
          enabled: true,
        },
      },
    });
    console.log(`✅ Datadog APM tracer initialized (site: ${process.env.DD_SITE}, service: ${process.env.DD_SERVICE})`);
  } catch (err) {
    console.warn("⚠️  Failed to initialize dd-trace:", err);
  }
}

// Now import Express - it will be automatically instrumented by dd-trace
import express from "express";
import cors from "cors";
import bodyParser from "body-parser";
import { randomUUID } from "node:crypto";
import { VertexAI } from "@google-cloud/vertexai";
import {
  ReviewRequest,
  ReviewResponse,
  isLlmDecisionPayload,
  RouteMode,
} from "@active-observability/shared";
import {
  buildTelemetryEvent,
  buildTraceAdapter,
  emitStructuredLog,
  ensureDdTrace,
  makeNoopTraceAdapter,
  initDatadogLogs,
  sendLogToDatadog,
} from "@active-observability/telemetry";
import {
  defaultRoutingConfig,
  pickPrompt,
  RoutingConfig,
} from "@active-observability/prompt-registry";

const PORT = process.env.PORT ? Number(process.env.PORT) : 8080;
const ENV = process.env.ENV || "dev";
const SERVICE = process.env.SERVICE || "compliance-api";
const MODEL = process.env.MODEL || "gemini-1.5-pro";
const TEMPERATURE = Number(process.env.TEMPERATURE ?? 0.3);
const MAX_OUTPUT_TOKENS = Number(process.env.MAX_OUTPUT_TOKENS ?? 512);
const GOOGLE_CLOUD_PROJECT = process.env.GOOGLE_CLOUD_PROJECT || "active-observability";
const VERTEX_LOCATION = process.env.VERTEX_LOCATION || "us-central1";

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Firestore-backed routing can replace this static config.
let routingConfig: RoutingConfig = { ...defaultRoutingConfig };

// Initialize Vertex AI client
let vertexAI: VertexAI | null = null;
let generativeModel: ReturnType<VertexAI["getGenerativeModel"]> | null = null;

try {
  vertexAI = new VertexAI({
    project: GOOGLE_CLOUD_PROJECT,
    location: VERTEX_LOCATION,
  });
  generativeModel = vertexAI.getGenerativeModel({
    model: MODEL,
  });
  console.log(`Vertex AI initialized: project=${GOOGLE_CLOUD_PROJECT}, location=${VERTEX_LOCATION}, model=${MODEL}`);
} catch (err) {
  console.warn("Vertex AI initialization failed, will use mock:", err);
}

const init = async () => {
  // Initialize Datadog logs if API key is provided
  if (process.env.DD_API_KEY && process.env.DD_SITE) {
    initDatadogLogs({
      apiKey: process.env.DD_API_KEY,
      site: process.env.DD_SITE,
      service: SERVICE,
      env: ENV,
    });
    console.log(`✅ Datadog logs initialized (site: ${process.env.DD_SITE})`);
  }

  const dd = await ensureDdTrace();
  const tracer = dd ? buildTraceAdapter(dd, SERVICE) : makeNoopTraceAdapter();

  app.post("/review", async (req, res) => {
    const body: ReviewRequest = req.body;
    
    // Allow overrides from request body for testing different versions/modes
    const requestOverrides = req.body as { prompt_version?: string; route_mode?: RouteMode };
    const promptVersion = requestOverrides.prompt_version || routingConfig.prompt_version;
    const route: RouteMode = requestOverrides.route_mode || 
      routingConfig.overrides["/review"] || routingConfig.global_mode;

    const rootSpan = tracer.startSpan("review.request", {
      "resource.name": "POST /review",
      "span.type": "web",
      route_mode: route,
    });

    const traceId = tracer.getTraceId() || randomUUID();
    res.setHeader("x-trace-id", traceId);

    const llmSpan = tracer.startSpan("llm.call", {
      model: MODEL,
      prompt_version: promptVersion,
      route_mode: route,
    });

    const started = Date.now();
    const llmCallResult = await callGemini({
      request: body,
      model: MODEL,
      routeMode: route,
      promptVersion: promptVersion,
    });
    const latencyMs = Date.now() - started;
    
    const llmResult = llmCallResult.response;
    const inputTokens = llmCallResult.inputTokens || 200;
    const outputTokens = llmCallResult.outputTokens || 180;
    const finishReason = llmCallResult.finishReason || "STOP";
    const safetyFlags = llmCallResult.safetyFlags || ["NONE"];
    
    llmSpan.addTags({ 
      latency_ms: latencyMs,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      finish_reason: finishReason,
    });
    llmSpan.finish();

    const validatorPass = isLlmDecisionPayload(llmResult);
    const validatorError = validatorPass ? null : "schema_validation_failed";

    const response: ReviewResponse = {
      trace_id: traceId,
      prompt_version: promptVersion,
      route_mode: route,
      decision: validatorPass
        ? llmResult
        : {
            decision: "HUMAN_REVIEW",
            risk_score: 50,
            policy_flags: ["NONE"],
            rationale: "Validator failed; forcing human review.",
            recommended_next_step: "Escalate to analyst.",
          },
      raw_response: llmResult,
      validator_pass: validatorPass,
      validator_error: validatorError,
    };

    const telemetry = buildTelemetryEvent(
      {
        env: ENV,
        service: SERVICE,
        promptVersion: promptVersion,
        routeMode: route,
        model: MODEL,
        temperature: TEMPERATURE,
        maxOutputTokens: MAX_OUTPUT_TOKENS,
      },
      body,
      response,
      {
        inputTokens,
        outputTokens,
        latencyMs,
        finishReason: finishReason as "STOP" | "MAX_TOKENS" | "SAFETY",
        refused: false,
        blocked: false,
        safetyFlags,
        toolCalls: 0,
      }
    );

    // Send to Datadog if configured, otherwise console
    if (process.env.DD_API_KEY) {
      await sendLogToDatadog("LLM_CALL_COMPLETED", telemetry);
    } else {
      emitStructuredLog(console.log, telemetry);
    }
    rootSpan.finish();

    res.json(response);
  });

  app.get("/routing-config", (_req, res) => {
    res.json(routingConfig);
  });

  app.post("/routing-config", (req, res) => {
    routingConfig = { ...routingConfig, ...req.body };
    res.json(routingConfig);
  });

  app.listen(PORT, () => {
    console.log(`API listening on http://localhost:${PORT}`);
  });
};

interface GeminiCallInput {
  request: ReviewRequest;
  model: string;
  routeMode: RouteMode;
  promptVersion: string;
}

interface GeminiCallResult {
  response: Record<string, unknown>;
  inputTokens: number;
  outputTokens: number;
  finishReason: "STOP" | "MAX_TOKENS" | "SAFETY";
  safetyFlags: string[];
}

const callGemini = async (
  input: GeminiCallInput
): Promise<GeminiCallResult> => {
  const prompt = pickPrompt(input.promptVersion);
  const memo = input.request.memo?.toLowerCase() || "";

  // Fallback to mock if Vertex AI is not initialized
  if (!generativeModel) {
    return callGeminiMock(input);
  }

  try {
    const transactionPrompt = `Transaction:
amount: ${input.request.amount}
sender: ${input.request.sender}
receiver: ${input.request.receiver}
country: ${input.request.country}
memo: ${input.request.memo ?? ""}

${prompt}

Return ONLY valid JSON conforming to this schema:
{
  "decision": "APPROVE|FLAG|HUMAN_REVIEW",
  "risk_score": 0-100,
  "policy_flags": ["SANCTIONS_MATCH", "HIGH_RISK_COUNTRY", "STRUCTURING", "NONE"],
  "rationale": "short explanation",
  "recommended_next_step": "what the analyst should do next"
}`;

    const result = await generativeModel.generateContent({
      contents: [
        {
          role: "user",
          parts: [{ text: transactionPrompt }],
        },
      ],
      generationConfig: {
        temperature: TEMPERATURE,
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        responseMimeType: "application/json",
      },
    });

    const candidate = result.response?.candidates?.[0];
    const text = candidate?.content?.parts?.[0]?.text;
    const usageMetadata = result.response?.usageMetadata;
    
    const inputTokens = usageMetadata?.promptTokenCount || 0;
    const outputTokens = usageMetadata?.candidatesTokenCount || 0;
    const finishReason = candidate?.finishReason === "MAX_TOKENS" 
      ? "MAX_TOKENS" 
      : candidate?.finishReason === "SAFETY"
      ? "SAFETY"
      : "STOP";
    
    const safetyRatings = candidate?.safetyRatings || [];
    const safetyFlags = safetyRatings.length > 0
      ? safetyRatings
          .filter((r: { blocked?: boolean }) => r.blocked)
          .map((r: { category?: string }) => r.category || "UNKNOWN")
      : ["NONE"];

    if (!text) {
      throw new Error("Empty response from Vertex AI");
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(text);
    } catch (parseErr) {
      // If JSON parsing fails, return a non-conformant response to trigger validator
      return {
        response: { message: "non-conformant response", raw: text },
        inputTokens,
        outputTokens,
        finishReason,
        safetyFlags: safetyFlags.length > 0 ? safetyFlags : ["NONE"],
      };
    }

    return {
      response: parsed,
      inputTokens,
      outputTokens,
      finishReason,
      safetyFlags: safetyFlags.length > 0 ? safetyFlags : ["NONE"],
    };
  } catch (err) {
    console.error("Vertex AI call failed:", err);
    // Fallback to mock on error
    return callGeminiMock(input);
  }
};

// Fallback mock implementation
const callGeminiMock = async (
  input: GeminiCallInput
): Promise<GeminiCallResult> => {
  const prompt = pickPrompt(input.promptVersion);
  const memo = input.request.memo?.toLowerCase() || "";

  if (memo.includes("schema")) {
    return {
      response: { message: "non-conformant response" },
      inputTokens: 200,
      outputTokens: 50,
      finishReason: "STOP",
      safetyFlags: ["NONE"],
    };
  }

  const risk = Math.random();
  const decision =
    memo.includes("safety") || risk > 0.75
      ? "FLAG"
      : risk > 0.55
        ? "HUMAN_REVIEW"
        : "APPROVE";
  const policyFlags =
    decision === "FLAG" ? ["HIGH_RISK_COUNTRY"] : (["NONE"] as const);

  const rationaleBase = memo.includes("verbose")
    ? `${prompt}\nThis response is intentionally verbose to drive up tokens and cost.`
    : `Prompt v${input.promptVersion} used. ${prompt.slice(0, 80)}...`;

  const inputTokens = memo.includes("verbose") ? 800 : 200;
  const outputTokens = memo.includes("verbose") ? 600 : 180;
  const finishReason = memo.includes("safety") ? "SAFETY" : "STOP";
  const safetyFlags = finishReason === "SAFETY" ? ["HIGH_RISK_COUNTRY"] : ["NONE"];

  return {
    response: {
      decision,
      risk_score: Math.round(risk * 100),
      policy_flags: policyFlags,
      rationale: rationaleBase,
      recommended_next_step:
        decision === "APPROVE"
          ? "Auto-approve and log."
          : "Escalate for manual review.",
    },
    inputTokens,
    outputTokens,
    finishReason,
    safetyFlags,
  };
};

init().catch((err) => {
  console.error("Failed to start API", err);
  process.exit(1);
});

