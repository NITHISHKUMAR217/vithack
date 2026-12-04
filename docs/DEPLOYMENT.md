# Repository and hosting

## Hosted browser demo

Build with `node scripts/build-static.mjs`. Deploy the generated `dist/` directory as static assets. No server-side package installation or secret is required. The MP4 is a separate same-origin asset below 25 MiB; it is not embedded in the hosted HTML.

The hosted demo has functional media import/capture, manual annotations, rule-based agent workflows, tactical overlays, upgrades, readiness and history. Records stay in each browser's IndexedDB. The Python server, OpenCV/YOLO/OCR and SQLite are not running in a static deployment. Camera/screen sharing uses HTTPS browser permissions. Local uploads are not sent to a remote backend by this demo.

ChatGPT Sites publication is configured by `.openai/hosting.json`. Keep its project ID unchanged on future edits. The initial audience is owner-only; sharing changes require an explicit audience choice.

## GitHub repository

The repository can contain the application source, sample video and manually annotated reference screenshot. Generated standalone HTML, databases, uploads, virtual environments, installed modules, build outputs and real `.env` secrets are ignored.

CI runs the Node rule/API tests and builds the static demo. The separate GitHub Pages workflow is manual: configure repository Pages to use GitHub Actions, then run **Publish browser demo to GitHub Pages**. Pages availability and visibility depend on your account/repository settings; enabling a public site makes its bundled media accessible to visitors.

## Full React + FastAPI service

The root `Dockerfile` builds React and runs FastAPI, serving the frontend and WebSocket endpoint together on the service's `PORT` (default 8000). It requires Docker and internet access during the image build.

```sh
docker build -t clashmind-war-room .
docker run --rm -p 8000:8000 -e ALLOWED_ORIGINS=http://localhost:8000,http://127.0.0.1:8000 -v clashmind-data:/data clashmind-war-room
```

Configure your hosting provider's exact HTTPS origin in `ALLOWED_ORIGINS`, mount persistent storage at `/data` for durable SQLite/uploads, and keep API keys in server environment variables. A service without a persistent volume loses SQLite records when its container is replaced. No paid service or storage has been provisioned automatically.

Custom YOLO weights and OCR require the optional model dependencies and an appropriate model/Tesseract installation. The default container installs the core vision pipeline only. LLM integration is optional and disabled by default. The Docker/React/Python production build has not been executed in this constrained laptop environment; validate it on your deployment builder before treating it as a production service.
