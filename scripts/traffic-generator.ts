const API_URL = process.env.API_URL || "http://localhost:8080";

type Scenario = {
  name: string;
  payload: Record<string, unknown>;
  repeat?: number;
  pauseMs?: number;
};

// Diverse scenarios with different amounts, countries, risk profiles
const scenarios: Scenario[] = [
  // Normal low-risk transactions
  {
    name: "low_risk_us",
    payload: { amount: 500, sender: "Alice Smith", receiver: "Bob Jones", country: "US", memo: "Lunch payment", prompt_version: "v7", route_mode: "FAST" },
    repeat: 2,
  },
  {
    name: "low_risk_ca",
    payload: { amount: 1500, sender: "TechCorp", receiver: "Vendor Inc", country: "CA", memo: "Software license", prompt_version: "v7", route_mode: "BALANCED" },
    repeat: 2,
  },
  // Medium risk transactions
  {
    name: "medium_risk_de",
    payload: { amount: 25000, sender: "EuroBank", receiver: "Investment AG", country: "DE", memo: "Q4 transfer", prompt_version: "v8", route_mode: "BALANCED" },
    repeat: 2,
  },
  {
    name: "medium_risk_jp",
    payload: { amount: 50000, sender: "MegaCorp", receiver: "SubCo Ltd", country: "JP", memo: "Subsidiary funding", prompt_version: "v6", route_mode: "SAFE" },
    repeat: 2,
  },
  // High risk - different countries
  {
    name: "high_risk_ru",
    payload: { amount: 9999, sender: "Unknown Entity", receiver: "Shell Corp", country: "RU", memo: "Consulting services", prompt_version: "v7", route_mode: "SAFE" },
    repeat: 3,
  },
  {
    name: "high_risk_cn",
    payload: { amount: 75000, sender: "Trading Co", receiver: "Export Ltd", country: "CN", memo: "Bulk goods", prompt_version: "v8", route_mode: "BALANCED" },
    repeat: 2,
  },
  {
    name: "offshore_ky",
    payload: { amount: 100000, sender: "Holdings LLC", receiver: "Offshore Trust", country: "KY", memo: "Investment transfer", prompt_version: "v6", route_mode: "SAFE" },
    repeat: 2,
  },
  // Schema drift triggers (older prompts more likely to fail validation)
  {
    name: "schema_drift_v5",
    payload: { amount: 3000, sender: "OldClient", receiver: "NewVendor", country: "MX", memo: "Legacy system test", prompt_version: "v5", route_mode: "FAST" },
    repeat: 3,
  },
  {
    name: "schema_drift_v6",
    payload: { amount: 8000, sender: "Retailer", receiver: "Supplier", country: "BR", memo: "Inventory purchase", prompt_version: "v6", route_mode: "BALANCED" },
    repeat: 3,
  },
  // Large transactions (budget burn)
  {
    name: "large_ch",
    payload: { amount: 500000, sender: "Private Bank", receiver: "Family Office", country: "CH", memo: "Wealth transfer", prompt_version: "v8", route_mode: "SAFE" },
    repeat: 2,
  },
  {
    name: "large_uk",
    payload: { amount: 250000, sender: "Investment Fund", receiver: "Startup Ltd", country: "UK", memo: "Series A", prompt_version: "v7", route_mode: "BALANCED" },
    repeat: 2,
  },
  // Safety escalation
  {
    name: "safety_sanctions",
    payload: { amount: 45000, sender: "Flagged Entity", receiver: "Target Corp", country: "IR", memo: "Trade goods", prompt_version: "v7", route_mode: "SAFE" },
    repeat: 2,
  },
  {
    name: "safety_structuring",
    payload: { amount: 9500, sender: "Cash Business", receiver: "Bank Account", country: "US", memo: "Daily deposit 1 of 5", prompt_version: "v8", route_mode: "SAFE" },
    repeat: 3,
  },
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const run = async () => {
  console.log(`🚀 Starting diverse traffic generator (${scenarios.length} scenario types)`);
  console.log(`📡 Target: ${API_URL}\n`);
  
  let totalSent = 0;
  const stats = { approve: 0, flag: 0, human_review: 0, pass: 0, fail: 0 };
  
  for (const scenario of scenarios) {
    const times = scenario.repeat ?? 1;
    for (let i = 0; i < times; i++) {
      const start = Date.now();
      const resp = await fetch(`${API_URL}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(scenario.payload),
      });
      const json = await resp.json();
      const latency = Date.now() - start;
      
      // Track stats
      totalSent++;
      const decision = json.decision?.decision?.toLowerCase() || 'unknown';
      if (decision === 'approve') stats.approve++;
      else if (decision === 'flag') stats.flag++;
      else if (decision === 'human_review') stats.human_review++;
      if (json.validator_pass) stats.pass++;
      else stats.fail++;
      
      console.log(
        JSON.stringify({
          scenario: scenario.name,
          status: resp.status,
          latency_ms: latency,
          trace_id: json.trace_id,
          decision: json.decision?.decision,
          validator_pass: json.validator_pass,
          prompt_version: scenario.payload.prompt_version,
          route_mode: scenario.payload.route_mode,
          country: scenario.payload.country,
        })
      );
      
      if (scenario.pauseMs) {
        await sleep(scenario.pauseMs);
      } else {
        await sleep(200); // Shorter pause for more throughput
      }
    }
  }
  
  console.log(`\n📊 Summary: ${totalSent} requests sent`);
  console.log(`   Decisions: APPROVE=${stats.approve} FLAG=${stats.flag} HUMAN_REVIEW=${stats.human_review}`);
  console.log(`   Validation: Pass=${stats.pass} Fail=${stats.fail}`);
};

run().catch((err) => {
  console.error("Traffic generator failed", err);
  process.exit(1);
});
