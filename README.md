# Shadow Shinobi — 0.13 Anime Fantasy Mobile 3D

A landscape-first, browser-based third-person 3D adventure prototype for GitHub Pages.

## 0.12 update
- Added 27 actual 2048×2048 SVG material-map assets: albedo, normal and roughness for forest soil, sand path, cedar bark, moss, dark/red cloth, temple wood, water and worn stone.
- Each material now loads its dedicated tileable SVG maps from `assets/textures/`; the previous runtime-generated map remains only as a fallback if a file fails to load.
- Android package now includes the texture assets locally through the existing packaging workflow.

## 0.10 update
- Added eight collectible spirit shards that gently hover and glow in the forest; collecting them restores a little health and grants experience.
- Added two shrine checkpoints that restore health and save the player's checkpoint. The saved checkpoint and collected shards persist after closing and reopening the game.

## 0.9 update
- Added a dedicated spirit-wave action with close-range arc detection and a short magical trail.
- Added a two-stage forest mission: defeat five regular guardians to break the seal, then challenge the Shadow Lord.
- Boss remains sealed and protected until the first mission objective is reached; defeating the boss completes the chapter.
- Improved lighting cycle so night stays visible and colorful on mobile displays.

## 0.8 update
- Brighter anime-fantasy valley lighting, clearer sky and softer distant fog.
- Rounded green hills, distant mountain silhouettes, floating islands and colorful flower patches.
- More layered shinobi silhouette: armor plates, headband, cape, boots, bracers and glowing spirit ornaments.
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
Open the existing GitHub Pages site and refresh once. The page now requests `game.js?v=10` and `style.css?v=08` to avoid a stale browser cache.

The Three.js runtime is loaded from jsDelivr, so first launch requires an internet connection. This repository currently contains a browser game, not an Android APK.

## Important scope note
Character and environment meshes are still generated procedurally in Three.js. The added armor and silhouette details improve the prototype, but they are not yet production-grade artist-made character models or a full Genshin-scale world. The voice sounds are original synthesized effects, not recorded voice acting.


## Android APK build (debug)
A GitHub Actions workflow is included at `.github/workflows/android-apk.yml`. It packages the web game with Capacitor 9.2.0, bundles Three.js locally for the Android build, runs a debug APK build, and uploads `app-debug.apk` as a workflow artifact.

To run it: open the repository's **Actions** tab, select **Build Shadow Shinobi Android APK**, choose **Run workflow**, and start the workflow on `main`. After a successful run, download the artifact named `shadow-shinobi-android-debug`.

This is a debug APK for testing, not a store-signed release. The game content and textures are bundled locally, but the current project still uses procedural character/environment meshes and is not a finished large-scale commercial game. The GitHub Pages version remains the browser build.

## Performance
Texture filtering and renderer pixel ratio are limited for mobile use. Actual frame rate, touch response, audio loudness and visual quality must still be checked on the target Android phone.


## 0.13 CC0 asset library
- 24 original 2K PBR texture maps downloaded and verified from Poly Haven: 8 materials with albedo, normal and roughness maps. Their source pages, authors, source URLs and CC0 1.0 license are recorded in `assets/textures/polyhaven-manifest.json`.
- 40 Kenney interface WAV sounds from the Kenney UI Audio repository, with CC0 1.0 license text and asset manifest in `assets/audio/kenney-ui/`.
- Android packaging now includes the locally bundled texture and sound files; the game loads the real albedo, normal and roughness maps and keeps procedural fallback textures for failed loads.
