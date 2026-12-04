# A five-minute judge demonstration

## 0:00–0:35 — The premise

“ClashMind is an observation-only team of six specialist problem-solvers. The player stays on the Android phone. Our laptop application watches the screen or a replay and provides evidence-led suggestions. Nothing controls the game.”

Open `CLASHMIND_VIDEO_DEMO.html`. Identify the actual provided clip and the Replay mode label. Explain that prerecorded playback makes the demonstration reproducible.

## 0:35–1:20 — Real input, honest vision

Play the video and start analysis. Show frame counts and actual pixel-change measurements. Capture a clear frame. Explain: “We have not bundled a trained Clash detector. The prototype therefore reports no semantic detections and lets the user mark buildings. Our OpenCV pipeline and optional YOLO/OCR adapters are separate upgrade points.”

For a faster spatial demonstration, open **provided base reference**: this is the supplied village screenshot with **manual visual reference annotations**, not model output. Verify/correct labels and check the frame confirmation.

## 1:20–2:25 — Multi-agent collaboration

Enter actual confirmed troops and spells. Check army availability. Run war room. Show Scout evidence, Attack candidates and the Battle Assistant. Inspect the objections and deterministic decision. Explain that entries are ranked by marked-defense density and confidence describes evidence completeness, not predicted victory.

## 2:25–3:15 — Actionable visual guidance

Switch primary and alternative approaches. Animate the numbered steps and selected spell prompt if applicable. Toggle marker and illustrative danger layers. Explain why a camera change requires recapturing the frame. All guidance exists only on the laptop.

## 3:15–4:15 — Beyond the attack

Show the Defense distribution heuristic; explicitly distinguish it from guaranteed defensive strength. Save a small manually entered village profile to show the upgrade queue. Check war preparation inputs to update readiness. Explain that unlocks, housing, costs and actual ranges remain user-verified.

## 4:15–5:00 — Feedback and engineering

Record a clearly labeled practice result with verified destruction/stars, show the trend and export records. Explain the three runtimes: single-file browser demo with IndexedDB; offline Node API demo with SQLite/WebSockets; React + FastAPI + OpenCV integration for the requested stack. Mention the tested rule constraints and the current absence of trained weights.

## Technical questions to be ready for

- **Are these six LLMs?** No. The default has six deterministic specialist agents with structured contracts and a central debate/decision engine. An optional server-side LLM adds separately labeled commentary. This works without credentials.
- **What makes a recommendation grounded?** Every specific deployment consumes confirmed selected units, map positions come from verified annotations, and absent base/army evidence blocks spatial recommendations.
- **How did you train it?** No trained Clash model is included. Do not claim training accuracy or dataset evaluation. Custom YOLO weights can be integrated later after collecting and evaluating suitable data.
- **Can it guarantee three stars?** No. There is no attack simulation, hidden-trap knowledge or calibrated win model. The app makes uncertainty visible.
- **What did you actually verify?** The bundled video and interface opened in Edge; automated Node rule/API/SQLite/WebSocket-protocol checks passed. Python/React builds and external models remain limited by the setup environment documented in README.
