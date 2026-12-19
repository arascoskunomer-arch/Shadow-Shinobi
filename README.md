# Shadow Shinobi — 0.8 Anime Fantasy Mobile 3D

A landscape-first, browser-based third-person 3D adventure prototype for GitHub Pages.

## 0.8 update
- Brighter anime-fantasy valley lighting, clearer sky and softer distant fog.
- Rounded green hills, distant mountain silhouettes, floating islands and colorful flower patches.
- More layered shinobi silhouette: armor plates, headband, cape, boots, bracers and a sheathed katana.
- Original synthesized anime-style voice murmurs ("vawa", "wowo", "hyaa"), combat sounds and a quiet wind ambience. Audio starts only after the player taps the start button.
- Existing mobile joystick, manual orbit camera, dodge, energy projectile, enemy types, boss, experience and skill upgrades remain.

## Existing game features
- Landscape third-person camera with horizontal and vertical touch drag.
- Camera-relative joystick controls and energy/dodge buttons.
- Five enemy archetypes and a larger boss encounter.
- Enemy health indicators, hit response, respawn, experience and skill upgrades.
- Day/night lighting cycle and local progress save.
- Bundled original generated PBR texture maps used by the scene.

## Run on GitHub Pages
Open the existing GitHub Pages site and refresh once. The page now requests `game.js?v=08` and `style.css?v=08` to avoid a stale browser cache.

The Three.js runtime is loaded from jsDelivr, so first launch requires an internet connection. This repository currently contains a browser game, not an Android APK.

## Important scope note
Character and environment meshes are still generated procedurally in Three.js. The added armor and silhouette details improve the prototype, but they are not yet production-grade artist-made character models or a full Genshin-scale world. The voice sounds are original synthesized effects, not recorded voice acting.

## Performance
Texture filtering and renderer pixel ratio are limited for mobile use. Actual frame rate, touch response, audio loudness and visual quality must still be checked on the target Android phone.
