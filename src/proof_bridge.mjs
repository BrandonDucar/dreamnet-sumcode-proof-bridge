import crypto from 'node:crypto';

const SENSITIVE_KEYS = ['api_key', 'token', 'secret', 'password', 'authorization', 'credential'];

function stableStringify(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
  const keys = Object.keys(value).sort();
  return "{" + keys.map(k => JSON.stringify(k) + ":" + stableStringify(value[k])).join(",") + "}";
}
function sanitize(obj) {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitize);
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.some(sk => k.toLowerCase().includes(sk))) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = sanitize(v);
    }
  }
  return out;
}

export function generateProofReceipt(rawSnapshot, options = {}) {
  if (!rawSnapshot || typeof rawSnapshot !== 'object') {
    throw new Error('Invalid snapshot: must be an object');
  }
  if (!Array.isArray(rawSnapshot.mcp_tools)) {
    throw new Error('Invalid snapshot: mcp_tools array is required');
  }

  const tools = rawSnapshot.mcp_tools;
  let totalTools = tools.length;
  let passedTools = 0;
  let untestedWriteTools = 0;
  const warnings = [];

  for (const tool of tools) {
    if (typeof tool.latency_ms !== 'number' || tool.latency_ms < 0) {
      throw new Error(`Invalid latency for tool ${tool.name}: must be non-negative number`);
    }
    if (tool.last_test_status === 'pass') {
      passedTools++;
    }
    if (tool.mode === 'write' && tool.last_test_status === 'untested') {
      untestedWriteTools++;
      warnings.push({
        code: 'UNTESTED_WRITE_TOOL_WARNING',
        message: `Write tool '${tool.name}' is untested.`,
        tool: tool.name
      });
    }
  }

  const coveragePercent = totalTools > 0 ? Number(((passedTools / totalTools) * 100).toFixed(2)) : 0;
  
  const sanitized = sanitize(rawSnapshot);

  const canonicalPayload = {
    workspaces: sanitized.workspaces || [],
    projects: sanitized.projects || [],
    mcp_tools: sanitized.mcp_tools,
    metrics: {
      total_tools: totalTools,
      passed_tools: passedTools,
      coverage_percent: coveragePercent,
      untested_write_tools: untestedWriteTools
    },
    eu_ai_act_art_12: {
      readiness: untestedWriteTools === 0 && coveragePercent >= 80 ? 'COMPLIANT' : 'REVIEW_REQUIRED',
      notes: 'EU AI Act Article 12 requires accurate logging and traceability of automated tool execution.'
    },
    warnings,
    timestamp: options.timestamp || new Date().toISOString()
  };

  const canonicalString = stableStringify(canonicalPayload);
  const sha256Hash = crypto.createHash('sha256').update(canonicalString).digest('hex');

  return {
    receipt_version: '1.0.0',
    canonical_payload: canonicalPayload,
    sha256: sha256Hash,
    commercial_tag: {
      value_class: 'TIER_UPGRADE_MULTIPLIER',
      micro_shovel_fit: 'YES',
      deserves_own_repo: false,
      pricing: null
    }
  };
}
