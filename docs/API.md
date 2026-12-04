# API and agent contracts

FastAPI provides interactive `/docs` and machine-readable `/openapi.json`. All routes below use JSON. Local frontend and backend use a Vite proxy, so the browser always calls relative URLs. SQLite writes happen on the backend; the standalone HTML has an explicitly labeled IndexedDB adapter.

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/health` | Runtime, detector/OCR availability and observation-only flag |
| GET | `/api/catalog` | Allowed building, troop and spell labels |
| GET | `/api/demo` | Available bundled replay and separate reference screenshot metadata |
| POST | `/api/analyze` | `{image: dataURL, metrics?: {...}}`; decode/process screenshot and persist analysis |
| GET | `/api/analyses` | Latest saved frames and annotations |
| PUT | `/api/analyses/{id}` | `{buildings:[...]}`; save manual corrections |
| POST | `/api/orchestrate` | `{context:{...}}`; run all six agents, candidate debate and decision |
| GET | `/api/village` | Saved village profile or null |
| POST | `/api/village` | Validate/save profile and return upgrade queue |
| POST | `/api/upgrades` | Generate queue from profile without saving (FastAPI/Node) |
| GET | `/api/battles` | Most recent saved battle results |
| POST | `/api/battles` | Save user-verified result |
| GET | `/api/export` | Versioned JSON snapshot of records |
| WS | `/ws/battle` | Single-flight video frame analysis |

## Building evidence

```json
{"id":"manual-1","label":"Air Defense","x":0.42,"y":0.35,"width":0.045,"height":0.06,"source":"manual","confidence":null}
```

Positions and bounding-box sizes are normalized 0–1. Manual evidence has no model confidence. The optional YOLO adapter uses `source:model` and its actual confidence. Only supported semantic labels are accepted.

## Orchestration input

```json
{
  "context": {
    "analysis_id": "optional-saved-frame-id",
    "buildings": [{"id":"def-1","label":"Air Defense","x":0.42,"y":0.35,"source":"manual"}],
    "army": [{"name":"Dragon","quantity":10}],
    "spells": [{"name":"Freeze","quantity":2}],
    "army_confirmed": true,
    "spells_confirmed": true,
    "target_confirmed": true,
    "heroes_ready": false,
    "cc_confirmed": false,
    "cc_capacity": 0,
    "walls_reviewed": false,
    "destruction": null,
    "timer_seconds": null
  }
}
```

Unit names must come from `/api/catalog`. Counts are integers 1–500; duplicates are rejected. Defense and troop input is explicit. Nothing is unlocked solely from a Town Hall level.

## Agent response

```json
{"agent":"Scout Agent","status":"ready","confidence":0.5,"evidence":["..."],"recommendations":["..."],"warnings":["..."],"data":{"entries":[]}}
```

The orchestration envelope contains `mode`, `agents`, `strategies`, `debate`, `decision` and `llm`. Each strategy has an id, a normalized entry point, a relative density score, risks, heuristic evidence confidence and numbered steps. Steps specify `kind`, coordinates, instruction and quantities drawn only from the selected army/spells. The deterministic decision is never modified by external LLM commentary.

## WebSocket messages

Browser sends, only after the preceding response:

```json
{"type":"frame","image":"data:image/jpeg;base64,...","context":{"destruction":45,"timer_seconds":70},"metrics":{"width":960,"height":540,"brightness":110.5,"motion":2.3}}
```

Server responds:

```json
{"type":"analysis","vision":{"buildings":[],"warnings":["No trained Clash detector loaded"]},"orchestration":{"agents":[],"strategies":[]},"latency_ms":24,"spatial_guidance":"withheld_live"}
```

Live camera movement invalidates frozen coordinates, so manual frozen-frame annotations are not reused in this path. No replay history or model-generated metrics are seeded. `type:error` carries a bounded error message. The frontend has a 15-second response timeout and stops on source disconnect.

## Village and battle payloads

Village fields: `town_hall`, `laboratory`, `builders_free`, `gold`, `elixir`, `dark_elixir`, name-to-level maps `heroes` and `buildings`, and string list `current_upgrades`.

Battle fields: required `target`, `strategy`, `destruction` (0–100); optional `stars` (0–3 or null), `notes`, `analysis_id`. Unknown stars stay null. No stars are inferred from destruction alone.

Images must be PNG/JPEG/WebP base64 data URLs, at most 8 MB decoded. Total requests are limited to 12 MB. This local MVP binds to loopback, validates Origin for browser writes/WebSockets, uses parameterized SQLite queries and never exposes `.env` or arbitrary root files through static routes.
