# TARAY TARAY BOMBA

**Walang Lisensya!** A fictional three-wheel arcade game on mapped roads in Bongao, Tawi-Tawi. Earn fares, buy ₱95/L fuel and improvise rev patterns without cooking the engine or getting caught.

![Game title](qa/title.png)

## Run locally

For the portable edition, double-click **Taray-Taray-Bomba.html**. It contains the game, cover, map and sound in one file. Use `npm run portable` to regenerate that edition from source and `node tests/file-browser.mjs` to check it. The source project's index.html and the standard dist build use the HTTP workflow below.

Use Node.js 22.12 or newer with npm and a modern WebGL 2 browser. The game works with the bundled map. Python is only needed for GIS rebuilding.

```sh
npm install
npm run dev
```

Open the local address Vite prints. Click **Start Game** or press Enter. Serve the files over HTTP. Opening index.html through file:// prevents browsers from loading modules and data correctly.

## First trip

1. Stop inside the yellow ring. Press **E** or tap the yellow prompt to collect your first passenger on Ilmoh Street.
2. Accelerate with **W**, following the yellow arrows and north-up map. With route assist enabled, releasing the steering keys gently aligns the trike to the route. Take control for tight bends and U-turns. Slow down with **S** or stop with **Space**. Within 13 m and below about 13 km/h use **E** to drop off.
3. Tap **B** a few times. Mix short taps and holds within 1.45 seconds for a combo. Holding B disengages drive and raises RPM. Over 2.3 seconds enters Overrev Chaos. Heat damages the trike at the redline. Higher scores also draw fictional pursuits. Nearby pursuers build capture over 2.8 seconds. Escape opens the surrender option.
4. **G** swaps navigation between the closest arcade gas stop and the fare. Stop and press **E** to buy ₱25, ₱50, ₱100, ₱200 or as much as fits. The four-litre tank starts at 1.5 L. Only received fuel is charged. A ₱30 repair restores condition. A run ends at zero fuel, zero condition, surrender or capture.
5. The first fare pays normally. Subsequent customers may refuse to pay or hand over a large bill. Random hazards include animals, breakdowns, weather, traffic, a rev contest and a fuel shortage. Watch the event timer.

| Action | Desktop |
| --- | --- |
| Accelerate, brake or reverse | W, S |
| Steer, handbrake | A / D, Space |
| Neutral rev, horn | B, H |
| Interact, route to fuel | E, G |
| Chase, driver, cinematic, overhead | C |
| Toggle overhead map | M |
| Pan or zoom overhead | Drag and wheel or + / − |
| Pause, back | Esc |

On mobile, turn the phone sideways, drag the left steering pad and hold the right pedals. Slide down the gas or bomba button to ease the throttle. Tap the minimap for the free map. The pause icon opens the menu. Touch controls appear for coarse pointers and compact screens.

## Change the exhaust

Open **Garage** before starting or **Pause → Garage** mid-run. Drag across the model to inspect it, select a pipe and use **Test Rev**. Swapping pipes is free. Selection, upgrades, high score, graphics, language and volume persist in localStorage. New runs start with ₱150. Cash, fares, damage, fuel and wanted level reset each run.

| Pipe | Effect |
| --- | --- |
| Street Chrome | Standard rumble and points |
| Shorty | Brighter exhaust, 10% more points, 15% more attention |
| Bass Cannon | Lower pitch, 10% fewer points, 20% less attention |
| Twin Thunder | Twin outlets, 20% more points, 30% more attention |

**Pause → Upgrades** spends current cash on permanent improvements. Legendary Tambutso stacks with your selected pipe. Improved Suspension, Reinforced Tires, a racing sidecar, engine efficiency, horn, LED tips and comfort all affect play.

![Exhaust preview](qa/garage.png)

## Tests and build

```sh
npm run test
npm run build
npm run preview
```

For browser QA, use system Edge on Windows or install Chromium once via `npx playwright install chromium`, then run `npm run test:browser` after building. This starts a temporary Vite preview at a nested path and drives the built game in Playwright. It writes screenshots and a short frame sample under qa. Run it with localhost and browser launches permitted.

## Deploy

### Vercel

Import `Nasrif30/taray-taray-bongao` into Vercel and keep the repository root as the project directory. The included `vercel.json` sets the Vite preset, runs `npm run build`, and serves `dist`. No environment variables or Python setup are required. The playable map, terrain, and audio are already included in `public/`.

### Other static hosts

Run `npm run build` and publish **the contents of dist** to a static host, including the assets folder, compressed XML downloads, license files, map.json, land.bin and MP3s. For GitHub Pages, copy those contents to the root of your publishing branch, select that branch and its root under Settings → Pages, and save. Vite uses relative asset URLs, including at a repository subpath. No secrets, map servers or runtime backend are needed. No online publishing is performed by the build.

## Source guide and limitations

* `src/game.ts` handles the 60 Hz simulation, economy, pattern recognition, events and path-following agents. `src/graph.ts` handles local coordinates, road queries, directed A* and height interpolation.
* `src/view.ts`, `src/environment.ts`, `src/model.ts` and `src/chart.ts` implement Three.js rendering and the map. `src/audio.ts` layers Web Audio buffers and synthesis. `src/input.ts`, `src/main.ts` and `src/style.css` implement controls and UI.
* `src/lines.json` contains original Tagalog and English reactions. The empty tsg and ssb arrays intentionally fall back to English. Add reviewed Tausug or Sinama lines in the same order as English and rebuild. No unverified translations are shipped.
* [GIS rebuild instructions and licenses](MAP_SOURCES.md) • [Coverage, validation and approximation](MAP_VALIDATION.md) • [North-up comparison](public/overview.png) • [Asset credits](THIRD_PARTY_ASSETS.md) • [Performance report](PERFORMANCE.md).
* The game follows road corridors with assisted arcade physics. It does not simulate traffic law or exact building interiors, crash deformation or surveyed road widths. Route guidance updates at the nearest graph node. It may change abruptly near forks. Some roads and buildings are close enough for props or the camera to clip. The driver, stalls, police, gas stops and arcade events are fictional.
* Browser audio requires interaction. Local saves depend on browser storage. Graphics availability and performance depend on WebGL 2 and device limits. No native mobile device was tested.
