> Repository note: raw gameplay video, reference screenshot, local databases and secrets are excluded. Import your own clip/screenshot, or use the clearly labeled training scenario. The local source package can supply optional files under demo/.

# ClashMind — Clash of Clans AI War Room

Observation-only tactical companion for a VIT hackathon. You play on your Android phone. This application watches a replay, screenshot, OBS camera or user-selected mirrored window and provides advisory guidance. It never taps, deploys, modifies the game, reads game memory or sends input to a phone.

## Live hosted demo

**[Open ClashMind](https://nithishkumar217.github.io/vithack/)**

The public GitHub Pages demo runs entirely in your browser. Click **Try training scenario**, then **Run war room**, and open **Attack strategy** to compare approaches and animate the sequence. Alternatively, import your own video or screenshot and confirm manual annotations and your army. Records are stored in this browser using IndexedDB. No API keys are needed. The Python/Node server APIs, OpenCV and SQLite are available in the source for local setup; they are not hosted by GitHub Pages.

GitHub Pages publishes `docs/index.html` from `main`. After changing frontend logic or styles, run `node scripts/package-demo.mjs` and copy the generated `CLASHMIND_DEMO.html` to `docs/index.html` before committing. Keep `docs/.nojekyll`.

## Local demonstration files

Run `node scripts/package-demo.mjs` to generate **CLASHMIND_DEMO.html**, then open it in Edge or Chrome to import your local video or screenshot. No network connection or API key is required. If your private local copy also contains the optional raw media under `demo/`, the script additionally generates **CLASHMIND_VIDEO_DEMO.html** with that video embedded. Raw supplied media and generated demo HTML files are not committed in this repository; the hosted build is committed at `docs/index.html`.

1. In Battle monitor, your replay loads automatically. Press **Start analysis** to play it with periodic local pixel measurements and situational advice.
2. Scrub to a clear base view and choose **Capture frame**. This pauses the clip and creates a frozen image for stable annotations. Alternatively, **Open provided base reference** loads the separate supplied village screenshot with eight manual visual reference annotations.
3. Choose **Mark building**, select a class and click the image. Remove and re-mark incorrect labels or positions. Confirm the checked-frame checkbox after reviewing the annotations. A Town Hall marker alone cannot establish a weak entry point: include at least one defensive structure.
4. Enter the troops and spells actually available. Edit quantities and check the availability confirmations. There is no inferred troop unlock or remaining troop count.
5. Choose **Run war room**. Compare the primary and alternative approaches, then **Animate sequence**. Inspect evidence, objections and the decision on AI war room.
6. Enter verified results in Battle history; review charts and export JSON records. Save your village profile and run the upgrade and readiness modules.

The single-file demo uses **IndexedDB in your browser**, with local pixel measurements and rule-based agents. It does not run React, OpenCV, SQLite or a trained detector. Its view and interaction logic are shared with the React application. Changing browsers, moving/renaming the HTML or clearing browser storage may change access to saved records: export records before doing so.

The included illustrative training scenario is explicitly labeled as an example. Its map, army and manual example markers are not detections from your video. Importing real media clears sample building evidence and army confirmation.

## Run the offline server demo

Requires Node.js 22.13+ (tested here with Node 26.13.1). No npm installation required.

```powershell
cd "path\to\clash-warroom"
node portable/server.mjs
```

Open http://127.0.0.1:4173. This version has real REST APIs, a bounded WebSocket frame transport and **SQLite persistence** at `data/portable.db`. It uses browser-measured image metrics and manual semantic annotations. Node's native SQLite is used; no third-party dependency is required. Use `PORT` to change the default port.

## Run the requested React + FastAPI + OpenCV stack

Install Python 3.11+ and Node 22.13+. Internet is needed once to install dependencies.

From the project root, backend terminal:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --ws-max-size 12582912
```

Frontend terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open http://127.0.0.1:5173. API reference: http://127.0.0.1:8000/docs. The Vite proxy handles REST, screenshots, bundled demo video and WebSockets. API keys stay in the Python backend.

For a production frontend build:

```powershell
npm --prefix frontend run build
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --ws-max-size 12582912
```

Open http://127.0.0.1:8000. The build must exist before starting FastAPI. On macOS/Linux use `python3`, `.venv/bin/python` and `cp .env.example .env` instead.

React hosts a reusable native custom element for the shared screens, with Framer Motion lifecycle animation, Recharts analytics and Lucide React integration. Tailwind is loaded through its Vite plugin, with authored tactical CSS for the detailed dashboard. The offline HTML reuses the same view logic with SVG analytics and browser storage so it can run without dependencies.

## Implemented modules

| Module | Working MVP behavior |
|---|---|
| Monitor | Real video import, playback, manual seek, frame capture, user-selected screen/camera capture, start/stop analysis |
| Vision | Browser pixel metrics in demo; OpenCV decode, brightness, sharpness and edge density in Python; manual labeled coordinates; optional custom YOLO and Tesseract adapters |
| AI war room | Six structured rule-based specialist agents, evidence and uncertainty, candidate objections, deterministic ranking and decision |
| Attack | Two annotated-base approaches, confirmed troop quantity conservation, conditional selected spell prompt, numbered markers, animated arrows, step selector |
| Defense | Separate village view, quadrant distribution balance, air-capable markers, conceptual placement arrows and wall-review advice |
| Upgrades | Persisted village profile, entered heroes/buildings/resources/builders/current upgrades, explained queue excluding active upgrades |
| War preparation | Editable confirmed troop/spell composition, training priorities, reinforcement capacity guidance and five-check readiness score |
| History | Persisted outcomes, optional stars, strategy averages, destruction trend, saved annotated frames and JSON export |

## Optional models and credentials

Copy `.env.example` to `.env` at the root. No keys are required for the deterministic agents.

| Variable | Purpose |
|---|---|
| `DATA_DIR` | SQLite and upload folder; default `./data` |
| `ALLOWED_ORIGINS` | Exact local frontend origins, comma-separated |
| `MODEL_PATH` | Absolute/local path to custom Clash-trained YOLO weights; empty = manual annotations |
| `MODEL_CONFIDENCE` | Custom detector confidence threshold, default 0.45 |
| `OCR_ENABLED` | Enable optional Tesseract adapter, default false |
| `TESSERACT_CMD` | Installed Tesseract executable path if needed |
| `LLM_ENABLED` | Enable external commentary only, default false |
| `LLM_BASE_URL` | OpenAI-compatible provider base URL ending in `/v1` |
| `LLM_API_KEY` | Server-side provider key |
| `LLM_MODEL` | Provider model identifier |
| `LLM_TIMEOUT` | Request timeout in seconds, default 20 |

For models/OCR, install `backend/requirements-models.txt` and install Tesseract separately when OCR is enabled. Custom labels must map exactly to the names in `backend/schemas.py` (underscores are normalized to spaces). Generic COCO weights do not identify Clash defenses. No training dataset or trained weights are bundled. Review third-party model and dataset licenses before redistribution.

The optional LLM receives the annotated context and deterministic decision for an uncertainty explanation. It does not receive the video, introduce map objects or control deployment coordinates. Its commentary is separately labeled unverified. No LLM credentials were supplied or tested here.

## Connect the phone

Mirror your Android screen using your chosen mirroring tool, then click **Share mirror window** and select that window yourself. For OBS, start its Virtual Camera, choose **Find capture devices**, select the device, then **Connect camera / OBS**. Browser permission and source-selection prompts require your interaction. A file replay is the simplest reproducible judge demo. No mirroring software is installed or controlled by this application.

## Limitations and honest interpretation

- No trained Clash detector is bundled. Building labels are empty until you annotate them or configure suitable weights. Troop deployment, remaining troop counts, icons, destruction and timer are not inferred by the fallback. OCR provides text candidates requiring confirmation.
- The reference screenshot's eight manual visual annotations must be checked. It is separate from a captured video frame. No model confidence is attached to these marks.
- Route ranking uses inverse-distance density of marked defenses from four screen-relative sides. Hidden traps, unmarked defenses, targeting modes, legal deployment tiles and troop pathing are unknown. Strategy confidence is a capped heuristic of evidence completeness, never a calibrated probability of success.
- At least one marked defensive structure plus frame and army confirmation is required for a spatial plan. This still does not establish full coverage; inspect missing defenses manually.
- Danger ellipses and suggested defense moves are illustrative. There is no tile calibration, wall segmentation, troop simulation, exact coverage model, guaranteed defense score or predicted star outcome.
- Upgrade costs, durations, maximum levels, unlocks, affordability and army housing are not backed by current game tables. Confirm them in game. Builder-free status is advisory and lab work should be checked separately.
- Live analysis is sampled at up to one frame every two seconds with a single outstanding request. Frozen-frame coordinates are never reused on a moving camera. Recapture and annotate after changing the view.
- Supported videos depend on the browser's installed codecs; H.264 MP4 is a practical demo format. Captured images are capped/resized; uploaded images are limited to 8 MB and API requests to 12 MB.
- Single-user prototype with a public, browser-only GitHub Pages demo. No account system or production backend hardening is included. Keep local Python/Node server binds on loopback.

## Validation

```powershell
node --test tests/engine.test.mjs tests/api.test.mjs
.\.venv\Scripts\python.exe -m pytest tests/test_backend.py
```

The Node suite covers unknown-evidence behavior, verified-base gating, conservation of selected troops, withholding unconfirmed spells, telemetry changes, readiness, upgrade exclusions, input validation, SQLite record reads/writes, image persistence and masked WebSocket messages split across TCP chunks. Tests use a fresh temporary database and do not add results to your demo history.

GitHub Actions passed all 17 Node tests and the static build. The live GitHub Pages demo was opened in Edge, and its training scenario, agent orchestration and two tactical approaches were verified. On this laptop the single-file interface and embedded video were also opened in Edge. Package server DNS and local server loopback access were blocked in the execution environment, and Python was unavailable. Therefore the React production build, Python tests, real camera permissions, trained YOLO/OCR and external LLM were **not verified here**. The Node API tests invoke the actual request handler directly; the WebSocket test exercises framing through the actual upgrade handler, without claiming a cross-process browser/server network test.

## Project structure

```text
clash-warroom/
  CLASHMIND_VIDEO_DEMO.html   bundled user video demo
  CLASHMIND_DEMO.html         light, import-your-own-media demo
  frontend/
    src/main.jsx             React host + Framer Motion / Recharts / Lucide
    src/app.mjs              shared interactive screens and media workflow
    src/browser-store.mjs    IndexedDB adapter for the single-file demo
    src/styles.css           responsive tactical visual system
    src/tailwind.css         Tailwind entry
    package.json
    vite.config.js
  backend/
    main.py                  FastAPI REST / WebSocket endpoints
    schemas.py               validated agent and API contracts
    agents.py                six specialist agents
    orchestrator.py          debate / decision + optional LLM commentary
    vision.py                OpenCV, optional YOLO and OCR
    database.py              SQLite persistence
    config.py
    requirements.txt
    requirements-models.txt
  portable/server.mjs        dependency-free Node demo server, SQLite + WS
  shared/engine.mjs          portable rule engine
  demo/                     user clip, reference screenshot, manual markers
  scripts/package-demo.mjs   reproducible single-file bundler
  docs/ARCHITECTURE.md       architecture and 24-hour roadmap
  docs/API.md                endpoint and message reference
  docs/JUDGE_DEMO.md          concise demonstration script
  tests/                     Node and Python validation
  requirements.txt
  package.json
  .env.example
```

Recreate the single-file demos after changes with `node scripts/package-demo.mjs`. The video variant is built when `demo/gameplay.mp4`, `demo/base-reference.jpeg` and `demo/reference-markers.json` are present. The imported video stays in the local browser; captured screenshots are saved to the chosen local runtime. Use Export records for your own backups.
