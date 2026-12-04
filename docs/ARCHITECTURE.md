# Architecture and delivery plan

Observation-only: browser captures user-selected camera/OBS or shared display; never sends input to the game. React/Vite talks to FastAPI over REST and a backpressured WebSocket. OpenCV validates and measures images, an optional custom YOLO model provides labeled boxes, and optional Tesseract OCR extracts candidates for human confirmation. SQLite stores analyses, village profiles and battle records.

Six deterministic specialist agents return typed evidence, assumptions, warnings and recommendations to an orchestrator. Scout -> Attack -> Battle; Defense, Upgrade and War run against the same confirmed context. The decision engine ranks two directional candidates by relative annotation density. Confidence measures evidence completeness, never win probability. Optional server-side OpenAI-compatible chat completion supplies an advisory explanation only; it cannot add buildings, change approved units, or override the deterministic plan.

## 24-hour roadmap
| Hours | Deliverable |
|---|---|
| 0–3 | React shell, FastAPI contracts, SQLite and health checks |
| 3–6 | Upload validation, CV metrics, manual normalized annotations |
| 6–10 | Six agents, evidence constraints, candidate ranking |
| 10–13 | SVG tactical overlay, strategy switching, step animation |
| 13–17 | Defense, saved progression profile, war readiness |
| 17–20 | Browser source capture, single-flight frame WebSocket |
| 20–24 | Persistence, analytics, integration tests, demo rehearsal |

## Limits
No bundled trained Clash detection weights. Generic COCO weights cannot recognize game defenses. With no custom model, detections are empty; manual annotations remain usable. Screen-relative density is a heuristic, not in-game tile range, wall segmentation or troop path simulation. OCR candidates need human confirmation. No inferred hidden traps, unlocked units, upgrade costs or levels. Live troop counts are manual without a dedicated icon model. Local single-user MVP, no hosted authentication. Live suggestions require a calibrated reference screenshot; view changes pause spatial guidance.

## Contracts
All positions and boxes use normalized image coordinates (0–1). Every building records `source: manual|model` and model confidence where applicable. Agent results use `{agent,status,confidence,evidence,recommendations,warnings,data}`. REST payloads are defined in Pydantic models and available in `/docs` and `/openapi.json`. WebSocket input `{type:frame,image:<base64>,context:<BattleContext>}`; output `{type:analysis,vision,orchestration,latency_ms}`. Server processes one frame at a time; frontend sends the next only after the reply.

See API.md for endpoint details and README.md for installation and judge demonstration.
