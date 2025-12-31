"use client";

import { FormEvent, useMemo, useState } from "react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

interface Decision {
  decision: string;
  risk_score: number;
  policy_flags: string[];
  rationale: string;
  recommended_next_step: string;
}

interface ReviewResponse {
  trace_id: string;
  prompt_version: string;
  route_mode: string;
  decision: Decision;
  validator_pass: boolean;
  validator_error: string | null;
}

export default function Page() {
  const [form, setForm] = useState({
    amount: "2500",
    sender: "Alice",
    receiver: "Bob",
    country: "US",
    memo: "Invoice 42",
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ReviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const riskLabel = useMemo(() => {
    if (!result) return "";
    if (result.decision.risk_score > 70) return "High";
    if (result.decision.risk_score > 40) return "Medium";
    return "Low";
  }, [result]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(`${API_URL}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(form.amount),
          sender: form.sender,
          receiver: form.receiver,
          country: form.country,
          memo: form.memo,
        }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as ReviewResponse;
      setResult(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main>
      <h1>Compliance Copilot</h1>
      <p>
        Vertex/Gemini-powered review with Datadog APM+RUM signals. Submit a
        transaction, see decision, and correlate via trace_id.
      </p>
      <div className="grid">
        <div className="card">
          <h3>Submit transaction</h3>
          <form onSubmit={submit}>
            {["amount", "sender", "receiver", "country", "memo"].map((key) => (
              <div className="field" key={key}>
                <label htmlFor={key}>{key}</label>
                <input
                  id={key}
                  value={(form as any)[key]}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  required={key !== "memo"}
                />
              </div>
            ))}
            <button type="submit" disabled={loading}>
              {loading ? "Calling LLM..." : "Review"}
            </button>
          </form>
          {error && <p style={{ color: "#ff8383" }}>{error}</p>}
        </div>
        <div className="card">
          <h3>Decision & telemetry</h3>
          {!result && <p>Awaiting submission.</p>}
          {result && (
            <div>
              <div className="pill">Decision: {result.decision.decision}</div>
              <div className="pill">Risk: {riskLabel}</div>
              <div className="pill">Prompt: {result.prompt_version}</div>
              <div className="pill">Route: {result.route_mode}</div>
              <p>{result.decision.rationale}</p>
              <p>
                Next: <strong>{result.decision.recommended_next_step}</strong>
              </p>
              <p>
                Trace ID: <code>{result.trace_id}</code>
              </p>
              <p>
                Validator: {result.validator_pass ? "pass" : "fail"}{" "}
                {result.validator_error && `(${result.validator_error})`}
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

