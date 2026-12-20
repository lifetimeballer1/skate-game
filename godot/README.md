# Native Godot prototype (Windows build first)

This is the first native-runtime vertical slice for Rogersville. It is intentionally a small graybox test scene, not the completed town and not an Xbox package.

## Open and run

1. Install Godot 4.7.2 (the version used by the existing world pipeline notes).
2. Open `godot/project.godot` in the Godot Project Manager.
3. Press F6/F5 or use Project → Export to create a Windows desktop build after installing the Windows export templates.

The scene creates a short test road, a handful of low-detail building volumes, a third-person player and a live performance HUD. No external assets are loaded, so this gives us a clean native baseline before importing the generated Rogersville GLBs.

## Controls

- WASD / arrow keys or Xbox left stick: move.
- Mouse or Xbox right stick: camera.
- Space or Xbox A: jump.
- Shift or Xbox RB: sprint.
- Escape: release mouse; click to capture it again.

## What this prototype proves

- A native Godot scene can run independently of the browser game.
- Basic third-person movement and Xbox controller input work in the Godot runtime.
- The performance HUD reports FPS, current static memory and peak static memory.

It does **not** prove Xbox One export support. A Windows executable is only the native PC prototype. Original Xbox One packaging still requires an authorized, Xbox-One-compatible console toolchain or a qualified porting provider.

## Memory-first rules

- Keep this vertical slice small until the import/streaming path is proven.
- Import render meshes and collision meshes separately.
- Stream world chunks around the player; never load the entire detailed town at startup.
- Reuse meshes/materials and instance repeated props.
- Use LOD and distance/frustum culling.
- Avoid large numbers of unique materials, physics bodies, particles and runtime allocations.
- Capture peak memory and frame-time measurements during repeated traversal, not just while standing still.
- Do not set final Xbox memory budgets from PC readings. Measure on the original Xbox One after the authorized platform path is available.

The renderer setting is a prototype choice and must be revisited with the authorized Xbox port provider before any console integration.
