# Rogersville Skate Game — Xbox One workbench

**Status: experimental UWP/WebView2 test shell only. Not the final game.**

This folder contains a temporary way to test the existing Three.js reference build and Xbox controller bridge on a retail Xbox One in Developer Mode. It is not a native DirectX/GDK game, and it is not evidence that the project meets the original Xbox One's memory or performance requirements.

The primary project direction is a native Godot runtime for the Windows vertical slice, followed by an authorized original-Xbox-One port once the required console toolchain or a qualified porting provider is confirmed. See [the port plan](../docs/XBOX_ONE_PORT_PLAN.md).

## What this experiment does

- Packages the current browser reference locally in a UWP shell.
- Reads the physical controller through `Windows.Gaming.Input.Gamepad` and forwards the mapping to the JavaScript adapter.
- Starts with a conservative Xbox One rendering profile: 1× device pixel ratio, no MSAA and a 1024px shadow map. This is a baseline to measure on the console, not a proven performance result.
- Keeps assets local; the packaged test does not depend on a live website.

Use it only to answer narrow questions about controller input, package installation and WebView compatibility. Do not invest in adding the full town to this wrapper as the final architecture.

## PC prerequisites

- Windows 11.
- Visual Studio 2022 with the Universal Windows Platform development workload.
- Windows SDK compatible with the project manifest.
- Python 3.11+ on PATH.
- An original Xbox One activated in Developer Mode, on the same local network as the PC.

## Build

Open Developer PowerShell for Visual Studio 2022 at the repository root:

~~~powershell
.\xbox\build-xbox.ps1
~~~

The script regenerates `town.json`, creates/reuses a local development signing certificate and invokes MSBuild for a sideload package. Outputs are written to `xbox\artifacts\`; the private PFX is stored under `xbox\Certificates\`. Never commit or share the private certificate. The script's local-development password is not suitable for production use.

## Deploy experiment to Xbox One

1. Leave the Xbox in Developer Mode and sign in to a user account.
2. In Dev Home, note the console IP and open Device Portal.
3. Install the generated public `.cer` certificate on the console.
4. Open `xbox\RogersvilleXbox.sln` in Visual Studio.
5. Select x64, set the target to Remote Machine, enter the Xbox IP, choose Universal (Unencrypted Protocol), pair with the PIN and press F5.

A wired connection is preferable. Switch back to Retail Mode when finished testing.

## Controls

- Left stick / D-pad: steer.
- RT: accelerate.
- LT: brake.
- Right stick: camera.
- LB / RB: cycle skateboard, bicycle and car.
- Y: Street View compare.

## Known limitations

- This is a browser/WebView test shell, not a native game runtime.
- Web rendering, memory use, frame pacing, WebView runtime support and input must be tested on the actual console.
- UWP app memory limits are restrictive; do not assume the larger game allocation applies to a package running as an ordinary app.
- Microsoft states that UWP games are no longer accepted in the Xbox Store. A commercial console release requires the appropriate Xbox program and supported console toolchain.
- The public Microsoft Godot Xbox sample targets Xbox on PC and does not support Xbox One. A Godot Windows export is not an Xbox One build.

This experiment must not be described as a completed Xbox port.