// Test script to verify Datadog APM is working
require('dd-trace').init({
  service: 'compliance-api',
  env: 'dev',
  apiKey: process.env.DD_API_KEY,
  site: process.env.DD_SITE || 'us5.datadoghq.com',
  logInjection: true,
  runtimeMetrics: true,
});

const express = require('express');
const app = express();

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'compliance-api' });
});

app.post('/test', (req, res) => {
  const span = require('dd-trace').scope().active();
  const traceId = span ? span.context().toTraceId() : 'no-trace';
  
  res.json({ 
    message: 'Test endpoint',
    trace_id: traceId,
    timestamp: new Date().toISOString()
  });
});

const PORT = 8081;
app.listen(PORT, () => {
  console.log(`✅ Test server running on http://localhost:${PORT}`);
  console.log(`   Test: curl http://localhost:${PORT}/health`);
  console.log(`   Test: curl -X POST http://localhost:${PORT}/test -H "Content-Type: application/json" -d '{}'`);
});

