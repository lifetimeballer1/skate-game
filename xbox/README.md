# Rogersville Skate Game — Xbox One Developer Build

This is a local UWP test wrapper for the existing Three.js game. It is intended for a retail Xbox One running Developer Mode. It is not an Xbox Store package or a certified native console game.

## Why this route

Microsoft's Xbox media-app samples demonstrate UWP apps hosting local HTML/JavaScript in a full-screen WebView2. This wrapper follows that architecture and packages the game's HTML, Three.js modules, textures, vehicle GLBs and generated town.json locally.

The Xbox controller is read in the native UWP layer with Windows.Gaming.Input.Gamepad and forwarded to the existing JavaScript gamepad adapter. This avoids depending on the browser Gamepad API inside WebView2.

## PC prerequisites

- Windows 11 (22H2 or later).
- Visual Studio 2022 Community or higher, with the Universal Windows Platform development workload.
- Windows SDK 10.0.26100.0.
- Python 3.11+ on PATH.
- A retail Xbox One activated in Developer Mode, on the same local network as the PC.

## Build

Open Developer PowerShell for Visual Studio 2022 at the repository root and run:

~~~powershell
.\xbox\build-xbox.ps1
~~~

The script regenerates town.json from committed OSM/DEM source data, creates or reuses a local self-signed developer certificate, and builds a signed x64 UWP package.

Outputs are written to xbox\artifacts\. The private PFX is stored in xbox\Certificates\ and must never be committed or shared. The script uses a local-development password; change it before using the certificate beyond a throwaway test.

## Deploy to Xbox One

1. Leave the Xbox in Developer Mode and make sure a user is signed in.
2. In Dev Home, open Device Portal and note the console IP address.
3. In Device Portal, install RogersvilleSkateGame-Dev.cer as a trusted certificate.
4. Open Device Portal → Apps → Install app. Select the generated RogersvilleXbox .appx from xbox\artifacts\ and install it.
5. Launch Rogersville Skate Game from Dev Home's My games & apps list.

For Visual Studio remote debugging, open xbox\RogersvilleXbox.sln, select x64, configure the project Debugging target as Remote Machine, enter the Xbox IP, choose Universal (Unencrypted Protocol), pair with the Dev Home PIN, and configure the project to use the generated signing certificate.

A wired Ethernet connection is preferable for deployment. Keep the Xbox in Developer Mode while testing; switch back to Retail Mode when you want normal console use.

## Controls

- Left stick: steer.
- RT: accelerate.
- LT: brake.
- Right stick: camera.
- LB / RB: cycle skateboard, bicycle and car.
- Y: Street View compare.

## Important limitations

- The first package is a WebView2-hosted game, not a native DirectX/GDK game.
- WebGL availability, graphics performance, memory use, WebView2 runtime availability and controller behavior must be verified on the actual Xbox One.
- The current world preview is still a test build. A successful UWP package build does not prove the game renders or performs acceptably on the console.
- The package is for local Developer Mode testing only. UWP games are no longer accepted for Xbox Store publication; a commercial release requires the appropriate Xbox program and platform route.
