import test from 'node:test';
import assert from 'node:assert';
import { generateProofReceipt } from '../src/proof_bridge.mjs';

test('1. Valid snapshot basic processing', () => {
  const snap = {
    workspaces: ['default'],
    projects: ['proj-a'],
    mcp_tools: [
      { name: 'read_file', mode: 'read', last_test_status: 'pass', latency_ms: 5 }
    ]
  };
  const receipt = generateProofReceipt(snap);
  assert.equal(receipt.canonical_payload.metrics.total_tools, 1);
  assert.equal(receipt.canonical_payload.metrics.passed_tools, 1);
  assert.equal(receipt.canonical_payload.metrics.coverage_percent, 100);
  assert.ok(receipt.sha256);
});

test('2. Untested write tool warning', () => {
  const snap = {
    workspaces: ['default'],
    projects: ['proj-a'],
    mcp_tools: [
      { name: 'write_db', mode: 'write', last_test_status: 'untested', latency_ms: 0 }
    ]
  };
  const receipt = generateProofReceipt(snap);
  assert.equal(receipt.canonical_payload.metrics.untested_write_tools, 1);
  assert.equal(receipt.canonical_payload.warnings.length, 1);
  assert.equal(receipt.canonical_payload.warnings[0].code, 'UNTESTED_WRITE_TOOL_WARNING');
});

test('3. Malformed input reject (not an object)', () => {
  assert.throws(() => generateProofReceipt(null), /Invalid snapshot/);
  assert.throws(() => generateProofReceipt('not-json'), /Invalid snapshot/);
});

test('4. Malformed input reject (missing mcp_tools)', () => {
  assert.throws(() => generateProofReceipt({ workspaces: [] }), /mcp_tools array is required/);
});

test('5. Secret-field stripping', () => {
  const snap = {
    workspaces: ['ws'],
    projects: ['p'],
    mcp_tools: [
      { name: 'api_tool', mode: 'read', last_test_status: 'pass', latency_ms: 10, api_key: 'super-secret-123' }
    ]
  };
  const receipt = generateProofReceipt(snap);
  assert.equal(receipt.canonical_payload.mcp_tools[0].api_key, '[REDACTED]');
});

test('6. Canonical SHA-256 determinism', () => {
  const snap1 = {
    workspaces: ['ws'],
    projects: ['p'],
    mcp_tools: [{ name: 'tool1', mode: 'read', last_test_status: 'pass', latency_ms: 10 }]
  };
  const r1 = generateProofReceipt(snap1);
  assert.equal(typeof r1.sha256, 'string');
  assert.equal(r1.sha256.length, 64);
});

test('7. Coverage math precision', () => {
  const snap = {
    workspaces: ['ws'],
    projects: ['p'],
    mcp_tools: [
      { name: 't1', mode: 'read', last_test_status: 'pass', latency_ms: 1 },
      { name: 't2', mode: 'read', last_test_status: 'fail', latency_ms: 2 },
      { name: 't3', mode: 'read', last_test_status: 'pass', latency_ms: 3 }
    ]
  };
  const receipt = generateProofReceipt(snap);
  assert.equal(receipt.canonical_payload.metrics.coverage_percent, 66.67);
});

test('8. Negative latency rejection (fail-closed)', () => {
  const snap = {
    workspaces: ['ws'],
    projects: ['p'],
    mcp_tools: [
      { name: 't1', mode: 'read', last_test_status: 'pass', latency_ms: -5 }
    ]
  };
  assert.throws(() => generateProofReceipt(snap), /Invalid latency/);
});

test('9. EU AI Act Article 12 compliance status checking', () => {
  const snapPass = {
    workspaces: ['ws'],
    projects: ['p'],
    mcp_tools: [
      { name: 't1', mode: 'read', last_test_status: 'pass', latency_ms: 5 }
    ]
  };
  const r = generateProofReceipt(snapPass);
  assert.equal(r.canonical_payload.eu_ai_act_art_12.readiness, 'COMPLIANT');
});

test('10. Commercial tag presence', () => {
  const snap = {
    workspaces: ['ws'],
    projects: ['p'],
    mcp_tools: []
  };
  const r = generateProofReceipt(snap);
  assert.deepEqual(r.commercial_tag, {
    value_class: 'TIER_UPGRADE_MULTIPLIER',
    micro_shovel_fit: 'YES',
    deserves_own_repo: false,
    pricing: null
  });
});

test('11. Recursive canonical SHA-256: nested field mutation changes sha256', () => {
  const ts = '2026-12-31T00:00:00.000Z';
  const a = generateProofReceipt({ workspaces: ['w'], projects: ['p'], mcp_tools: [{ name: 't1', mode: 'read', last_test_status: 'pass', latency_ms: 5 }] }, { timestamp: ts });
  const b = generateProofReceipt({ workspaces: ['w'], projects: ['p'], mcp_tools: [{ name: 't1', mode: 'read', last_test_status: 'pass', latency_ms: 99 }] }, { timestamp: ts });
  const c = generateProofReceipt({ workspaces: ['w'], projects: ['p'], mcp_tools: [{ name: 't1', mode: 'read', last_test_status: 'pass', latency_ms: 5 }] }, { timestamp: ts });
  assert.notEqual(a.sha256, b.sha256, 'nested latency_ms mutation must change SHA-256');
  assert.equal(a.sha256, c.sha256, 'identical snapshots with fixed timestamp must match');
  assert.equal(a.commercial_tag.pricing, null);
});
