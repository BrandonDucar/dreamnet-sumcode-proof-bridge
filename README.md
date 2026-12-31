# DreamNet SumCode Proof Bridge

Zero-dependency Node.js (>=20) Proof Mode for SumCode: converts SumCode MCP tool-test snapshot JSON into a signed canonical receipt and AI BOM readiness summary.

## Usage

```javascript
import { generateProofReceipt } from './src/proof_bridge.mjs';
import snapshot from './examples/sample-snapshot.json' with { type: 'json' };

const receipt = generateProofReceipt(snapshot);
console.log(JSON.stringify(receipt, null, 2));
```

## Testing

```bash
npm test
```

## Commercial Tag
- `value_class`: `TIER_UPGRADE_MULTIPLIER`
- `micro_shovel_fit`: `YES`
- `deserves_own_repo`: `false`
- `pricing`: `null`

## License
Apache-2.0

## Verification Notes
- `db_write` in `examples/sample-snapshot.json` is an **intentional synthetic fixture** (`mode: "write"`, `last_test_status: "untested"`) proving this bridge emits `UNTESTED_WRITE_TOOL_WARNING` and marks EU AI Act Art. 12 readiness as `REVIEW_REQUIRED`. Do not treat it as a live tested write connector.
- `sha256` uses recursive sorted-key `stableStringify()` so mutations to nested fields inside `mcp_tools`, `metrics`, `eu_ai_act_art_12`, or `warnings` always change the receipt digest (covered by Test 11). Pass `{ timestamp }` for deterministic replay.
