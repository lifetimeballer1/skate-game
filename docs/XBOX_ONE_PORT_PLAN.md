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

## Developer Mode route — first playable milestone

The user has a Windows PC and an Xbox One already in Developer Mode. The first practical target is therefore a **local UWP test package**, not a Store release and not a GDK-native game.

Microsoft's official Xbox media-app sample demonstrates a UWP app hosting local HTML/JavaScript inside a full-screen WebView2. Microsoft announced WebView2 availability for Xbox in November 2023. This is the route implemented in this branch:

- Microsoft sample: https://github.com/microsoft/Media-App-Samples-for-Xbox
- Microsoft announcement: https://blogs.windows.com/msedgedev/2023/11/01/webview2-for-xbox-announcement/
- Microsoft UWP Xbox FAQ: https://learn.microsoft.com/en-us/windows/uwp/xbox-apps/frequently-asked-questions

This branch now contains an x64 UWP/WebView2 wrapper under `xbox/`. It packages the existing browser game locally (HTML, Three.js modules, textures, vehicle GLBs and generated `town.json`). It reads the physical Xbox controller in native UWP code via `Windows.Gaming.Input.Gamepad` and forwards the standard gamepad mapping to the existing JavaScript input adapter. That avoids relying on WebView2's Gamepad API provider on Xbox.

The build script at `xbox/build-xbox.ps1` exports `town.json`, creates a local development signing certificate, and invokes MSBuild to create a signed sideload package. The certificate and output folders are gitignored and must remain local.

**Important:** this is a WebView2-hosted UWP test app. It is not a native DirectX/GDK game, and it is not ready for Store publication. UWP games are no longer accepted in the Xbox Store; commercial publishing needs the appropriate Xbox program and platform route. The Xbox One's actual WebGL/WebView2 rendering, frame rate, memory and input must be tested on hardware.

## Native port path (later, only if needed)

If the WebView2 test build cannot meet performance or compatibility requirements, investigate an authorized native Xbox port. Microsoft's current public Godot Xbox sample targets Xbox on PC and does not provide an Xbox One console export. Xbox console GDK extensions are restricted to licensed partners; do not claim a native console build can be produced from public desktop SDKs alone.

## Current implementation

1. Keep the browser build as the reference implementation.
2. Keep the gamepad mapping platform-neutral and tested independently of Three.js.
3. Build the UWP/WebView2 shell and package all browser runtime files locally.
4. Bridge Xbox controller state from native UWP Gamepad API into the browser game.
5. Build the x64 UWP package on Windows and deploy from Visual Studio to the Xbox One in Developer Mode.
6. Test the actual console. Profile WebGL, frame pacing, memory, texture loading and controller response before deciding whether to optimize the WebView2 path or fund a native port.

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
