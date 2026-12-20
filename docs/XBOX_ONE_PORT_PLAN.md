# Xbox One port plan — Rogersville Skate Game

**Working branch:** `feat/xbox-one-port`  
**Base branch:** `feat/rogersville-skate-world`  
**Target requested:** a native, locally playable Xbox One build.

## Current state (2026-12-20)

This repository is not yet a native game project. It currently contains:

- A procedural Blender world factory that exports GLB assets.
- A browser test game in `index.html` and `web/game.js`, rendered with vendored Three.js.
- Python geometry, terrain, vehicle and player-kit code with pytest coverage.
- No Godot project, no native Xbox project, no console export template and no committed final world GLB.

The browser build is useful as a gameplay reference, but it is not itself a native Xbox package.

## Platform gate — do not fake or bypass it

A native Xbox One build is not produced by changing a web build flag. Microsoft's current Godot-for-Xbox sample targets Xbox on PC and explicitly says it does **not** support Xbox One or Xbox Series X|S. Microsoft's public GDK repository also says Xbox console extensions (GDKX) are restricted to licensed partners. A console build therefore needs the appropriate Microsoft partner/console access or a porting provider with a supported Xbox One route.

Relevant official references:

- Microsoft: [Get started with Godot for Xbox development](https://learn.microsoft.com/en-us/gaming/gdk/docs/gdk-dev/pc-dev/tutorials/getting-started-with-godot/gc-get-started-godot?view=gdk-2604)
- Microsoft: [Microsoft Public GDK](https://github.com/microsoft/GDK)
- Godot: [Console support and porting providers](https://godotengine.org/consoles/)
- Microsoft: [UWP Xbox FAQ](https://learn.microsoft.com/en-us/windows/uwp/xbox-apps/frequently-asked-questions)

The legacy UWP/Developer Mode route is a separate sideload/testing path, not a native Xbox Store release route. Microsoft's current FAQ says UWP games are no longer accepted in the Xbox Store. Do not label a browser wrapper or a UWP test package as the finished native port.

## Port architecture

1. **Keep the browser build as the reference implementation.** Preserve it as a known-playable control and gameplay baseline.
2. **Stabilize portable gameplay rules.** Controller mappings, vehicle selection, movement tuning and camera behavior must be independent of rendering.
3. **Choose the native runtime only after the Xbox One access route is confirmed.** Godot is a plausible runtime because the world pipeline already exports GLB, but an Xbox One-compatible console port/export template must be obtained through an authorized route.
4. **Export the world from Blender.** Generate the visual world GLB and simplified collision GLB from the existing pipeline; keep source data and build scripts authoritative. The generated files are gitignored today, so the export must be included in the native build pipeline rather than assumed to exist.
5. **Rebuild the playable layer in the native runtime.** Import the world, recreate the player and vehicles, third-person camera, collision, movement, menus and loading flow. Do not attempt to run the whole Three.js browser application inside a fake console target.
6. **Optimize and verify on target hardware.** Profile memory, draw calls, shadows, collision complexity, streaming and frame pacing on a real Xbox One. A PC-only test is not a console pass.

## Controller mapping established in this branch

| Xbox control | Action |
|---|---|
| Left stick / D-pad | Steer |
| Right trigger (RT) | Accelerate |
| Left trigger (LT) | Brake |
| Right stick | Camera look |
| Left bumper (LB) | Previous ride |
| Right bumper (RB) | Next ride |
| Y | Street View compare |

Keyboard and touch controls remain available in the browser reference build.

## Acceptance gates

- Existing Python tests still pass.
- Controller mapping tests pass under Node's built-in test runner:
  `node --test tests/gamepad_input.test.mjs`.
- Keyboard and touch controls continue to work.
- A controller can steer, accelerate, brake, look, switch rides and enter compare mode.
- Native Xbox One packaging is not marked complete until a supported Xbox One SDK/export route is available and the build is installed and tested on actual Xbox One hardware.
