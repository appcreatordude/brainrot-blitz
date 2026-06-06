## Goal
Make the playable map much larger than the screen and have the camera follow the player smoothly, so it feels like a proper open arena instead of a single fixed screen.

## Changes (all in `src/game/Game.tsx`)

1. **Introduce world vs. viewport constants**
   - Keep `CANVAS_W` / `CANVAS_H` as the viewport (rendered canvas size).
   - Add `WORLD_W = 2400`, `WORLD_H = 3000` (≈3× current area).
   - Spawn player at world center.

2. **Camera**
   - Add `camera: { x, y }` to the `state` ref.
   - Each frame: target = player position − viewport/2, smoothly lerp (`cam += (target - cam) * 0.15`), then clamp to `[0, WORLD - viewport]`.
   - Wrap the whole world render in `ctx.save(); ctx.translate(-cam.x, -cam.y); … ctx.restore();` so all enemies, bullets, orbs, particles, floats, and the player draw in world space without per-entity math changes.

3. **Player movement bounds**
   - Replace existing clamp against `CANVAS_W/H` with clamp against `WORLD_W/H` so the player can roam the full map.

4. **Enemy spawning**
   - Currently spawns around the screen edges using canvas size. Change to spawn on a ring just outside the camera viewport (around player), using camera position + viewport size, so enemies always appear near the player but off-screen — works for any world size.

5. **Background layers (boss face + chaos bg)**
   - Boss face stays screen-fixed (drawn BEFORE the camera translate) so it remains a parallax backdrop watching the player.
   - Add a subtle world-space grid/tile pattern drawn inside the translated context to give a sense of motion as the camera moves.

6. **HUD / overlays**
   - HUD is DOM-based, unaffected.
   - Minimap (optional, small): add a tiny corner minimap showing player dot + enemy dots scaled from world → ~120×150 px. Nice for orientation in the bigger map. (Keep it tasteful, brainrot-styled.)

7. **Clip frame capture / screen shake**
   - Still operates on the viewport canvas — no change needed.

## Technical notes
- All entity coordinates already live in "world space" (they just happened to equal screen space before). The single `ctx.translate(-cam.x, -cam.y)` is the only render-side change required for enemies/bullets/orbs/particles/floats/player.
- Joystick / WASD input is unchanged (applies velocity to player, not camera).
- Mouse/touch aim, if any, must convert screen → world by adding `cam` (none currently used; auto-attack targets nearest enemy in world space already).

## Out of scope
No gameplay balance changes, no new enemies, no new UI tabs.
