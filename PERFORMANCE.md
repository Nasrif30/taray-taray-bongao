# Performance and QA

Production build tested on Windows in headless Microsoft Edge using Playwright at a nested site path. The browser reported no console errors or external HTTP requests during the passing run. Confirmed Web Audio initialization, desktop and touch interaction, exhaust preview and selection, starting a trip, revving, all cameras, fuel purchase, paid drop-off, upgrades, surrender, restart, pursuit and persistence. View [browser captures](qa/) and [the frame sample](qa/performance.json).

| Test | Observed |
| --- | --- |
| Desktop driving | 1,366 × 768, default medium quality, 204 animation callbacks over 3.387 s, about 59.94 per second |
| Touch emulation | 844 × 390 landscape and 390 × 844 portrait in Chromium. Interaction and layout checks only |
| Production files | 29 files, about 8.7 MB including redistributable sources, overview and notices |
| JavaScript | Three.js 495 KB, game shell 43 KB, scene 27 KB before compression |
| Simulation | Fixed 60 Hz steps, catch-up capped at 0.2 s per frame |
| Automated logic and geography | 30 Vitest cases passed. See [coverage report](MAP_VALIDATION.md) for the coordinate and routing checks |

The callback rate is a short measurement on this machine with the window focused. It does not establish minimum frame rate, thermal performance, GPU frame time, input latency or behavior on a physical phone. The capture samples a drive after startup. Decoding and world construction can briefly stall at first launch.

Geometry is grouped by spatial cell and material for frustum culling. Repeated poles, wires and trunks share instanced geometry. Vehicle parts are batched by rigid group. Smoke, civilian cars, police, pedestrians and hazards reuse object pools. Engine samples decode after interaction. All geographic assets are served locally. The overhead camera can cost more because it sees the entire island.

If frames drop, use Settings → Low and 60% or 80% render resolution. Low switches off dynamic shadows and reduces pixel density and exhaust particles. High increases the density cap and visibility range. Browser power saving may limit animation callbacks.
