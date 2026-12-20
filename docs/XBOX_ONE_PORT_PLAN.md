# Xbox One port plan — Rogersville Skate Game

**Working branch:** `feat/xbox-one-port`  
**Base branch:** `feat/rogersville-skate-world`  
**Target:** a real, low-memory game build for the original Xbox One.

## Decision (2026-12-20)

The UWP/WebView2 package already in this branch is **a temporary compatibility experiment only**. It is not the final game architecture and must not be treated as proof that the project is ported. Keep it available for quick controller/input experiments, but do not spend the main development effort tuning a browser shell into a console game.

The main path is:

1. Preserve the current Three.js build as a gameplay/reference implementation.
2. Build a native game runtime and a small, playable Windows executable first.
3. Establish memory, frame-time and asset budgets before migrating the full town.
4. Obtain an authorized Xbox One console development route (GDKX/approved engine port or a qualified porting partner).
5. Only then produce and validate an actual Xbox One console package.

## Current repository state

- Blender is the procedural world and asset factory; Python builds roads, terrain, placements, vehicles and player-kit geometry.
- `index.html` and `web/game.js` are the Three.js browser reference.
- The platform-neutral controller mapping and tests are already in this branch.
- `xbox/` contains an x64 UWP/WebView2 test shell and package script.
- A minimal native Godot graybox project now exists under `godot/`; it is a Windows prototype, not an Xbox One build.
- There is no Xbox One GDKX build or confirmed console export route.
- The final generated world/collision GLBs are local/regenerable and are not committed.

## Platform facts that control the plan

- Xbox One Developer Mode can be used to test UWP packages, but that is not the same as access to the native Xbox GDKX toolchain.
- Microsoft states that Xbox console GDKX access is for licensed partners. The public GDK is for PC; it does not contain the Xbox console extensions.
- Microsoft's current Godot Xbox sample is for Xbox on PC and explicitly does **not** support Xbox One. A regular Godot desktop export is therefore not an Xbox One package.
- Microsoft says UWP games are no longer accepted in the Xbox Store. Commercial console release requires the appropriate Xbox developer program and console route.
- The existing WebView2/UWP shell is not a native DirectX/GDK game. It can be tested as an experiment, but browser rendering and memory behavior must never be assumed to meet the final target.

References:
- Xbox UWP FAQ: https://learn.microsoft.com/en-us/previous-versions/windows/uwp/xbox-apps/frequently-asked-questions
- Microsoft GDK repository and console-extension access: https://github.com/microsoft/GDK
- Microsoft Godot Xbox sample limitations: https://learn.microsoft.com/en-us/gaming/gdk/docs/gdk-dev/pc-dev/tutorials/getting-started-with-godot/gc-get-started-godot
- Godot console-porting status: https://godotengine.org/consoles/

## Engine and export decision

Use **Godot as the candidate native runtime for the Windows prototype**, because the repository already treats Blender as the asset factory and Godot as the intended runtime. Keep the runtime code and data portable, avoid engine-specific assumptions in world-generation Python, and do not claim that the prototype can export to Xbox One.

Before any Xbox-specific engine integration, confirm one of these is actually available:
- an Xbox One-compatible GDKX/engine port under the user's approved developer access; or
- a porting provider that explicitly supports the original Xbox One and the chosen Godot version.

Do not substitute the Xbox-on-PC Godot sample, a Windows desktop export, or UWP/WebView2 for this requirement.

## Memory and performance rules

The original Xbox One is the minimum target, not a later Series console. Optimize for predictable peak memory and frame time, not just average performance.

- Stream the world in spatial chunks; do not load the entire town's high-detail assets at startup.
- Use low-poly collision meshes separate from render meshes.
- Use LODs and distance/frustum culling for buildings, props, vegetation and vehicles.
- Share meshes and materials; instance repeated objects.
- Atlas textures where practical; use platform-supported compressed textures and conservative texture dimensions.
- Avoid runtime generation of large numbers of unique materials, meshes, particles or physics bodies.
- Pool frequently created objects and cap active traffic, pedestrians and effects.
- Keep a fixed, documented budget for resident world chunks, texture memory, geometry, physics, audio and transient effects.
- Instrument peak resident memory, scene-load spikes, GPU frame time, CPU frame time and worst-case traversal. Do not mark performance complete from editor estimates alone.
- Every memory budget must be measured on the actual target hardware and updated from profiling evidence. Do not invent a console memory allowance from the PC prototype.

For UWP on Xbox One, Microsoft's published foreground limits are 1 GB for apps and 5 GB for Xbox Live Creators Program games. These are classification-dependent; do not assume the wrapper qualifies for the game budget. Microsoft also notes that the limits do not apply while running under the Visual Studio debugger, so a debugger session is not a valid memory acceptance test. The actual native title budget must be confirmed through the authorized console program and profiled on hardware. Reference: https://learn.microsoft.com/en-us/previous-versions/windows/uwp/xbox-apps/system-resource-allocation.

## Milestones

### M0 — platform gate
- Confirm the exact console route and access requirements for the original Xbox One.
- Keep the UWP wrapper explicitly experimental.
- Record the exact Godot version and Windows export toolchain used for the PC prototype.

### M1 — native Windows vertical slice
- Complete and validate the minimal Godot project under `godot/`.
- Replace the generic graybox street with one representative Rogersville block from the generated world assets.
- Add a rideable vehicle and confirm the controller mapping.
- Build a standalone Windows executable.
- Record startup time, packaged size, resident RAM, peak RAM and frame-time percentiles.

### M2 — asset pipeline and streaming
- Import plain GLB assets (no Draco or meshopt compression; current Godot importer constraint).
- Generate collision-only geometry.
- Add chunk manifests and asynchronous load/unload with safe player-boundary handling.
- Add LODs and shared material/mesh policies.
- Test repeated traversal and chunk transitions for leaks and spikes.

### M3 — full-town migration
- Migrate the world incrementally, prioritizing the core playable route.
- Preserve source traceability to Street View, satellite and OSM.
- Validate road alignment, building placement and visual evidence before accepting each region.
- Keep the existing browser preview available as a comparison tool.

### M4 — authorized Xbox One build
- Only after access is confirmed, integrate the approved Xbox One toolchain/engine port.
- Build, deploy and profile on the original Xbox One.
- Verify controller behavior, suspend/resume, storage, memory, frame pacing and long-session stability.
- No claim of Xbox readiness until a package launches and passes on the physical console.

## Existing controller mapping

| Xbox control | Action |
|---|---|
| Left stick / D-pad | Steer |
| Right trigger (RT) | Accelerate |
| Left trigger (LT) | Brake |
| Right stick | Camera look |
| Left bumper (LB) | Previous ride |
| Right bumper (RB) | Next ride |
| Y | Street View compare |

## Acceptance gates

- Existing Python world tests pass.
- Existing Node gamepad tests pass: `node --test tests/gamepad_input.test.mjs`.
- Keyboard/touch reference controls remain intact.
- Native Windows prototype builds and launches outside the editor.
- Memory and frame-time measurements are captured under repeatable worst-case scenes.
- No Xbox One packaging claim until the authorized Xbox One toolchain is confirmed and the build is installed and tested on the physical original Xbox One.
- Never merge this feature branch into the world branch unless the user explicitly asks.
