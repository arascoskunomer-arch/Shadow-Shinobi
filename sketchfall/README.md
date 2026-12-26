# Sketchfall — The Living Canvas

A fresh, standalone mobile 3D parkour adventure. The world begins as a pencil sketch; when the player reaches a surface, that place wakes up with colour, light and material detail.

## First playable slice (0.1)

- Third-person 3D camera with touch drag
- Left-thumb virtual joystick
- Right-side jump and energy-tether buttons
- Floating-island route with side paths and anchor points
- Sketch-to-colour surface restoration
- First quest: restore seven surfaces and reach the beacon
- Checkpoints and local save data
- Procedural character rig, scarf and limb motion
- No runtime CDN imports; Three.js is installed from npm and bundled by Vite

## Build Android APK

Run: npm install, npm run check, npm run build, npx cap add android, npx cap sync android, then cd android and run ./gradlew assembleDebug.

GitHub Actions builds the Android debug APK from the sketchfall-mobile branch. The APK artifact is named sketchfall-android-debug.

## Technology choices

- Three.js 0.188.0 for the 3D scene and animation loop.
- Vite 8.4.5 for production bundling. This avoids manually rewritten module paths that caused the previous app's WebView startup failures.
- Capacitor 9.2.0 for the Android wrapper.
- The first slice uses a lightweight custom kinematic movement controller. A dedicated physics controller will be evaluated when moving platforms, slopes and collision-heavy sections are added.

## World expansion plan

1. Paper Coast — tutorial islands, broken bridges, first tether anchors.
2. Ember Canopy — red-leaf forests, hanging ruins and wind paths.
3. Glass Spires — tall vertical routes, reflections and moving platforms.
4. Dusk Archive — ancient libraries, hidden rooms and multi-stage restoration quests.

## Real asset and storage target

The requested 200 MB+ installed footprint is a content target, not a claim about this prototype. The first build is intentionally small and uses procedural geometry so it boots reliably. The content milestone will add licensed, real 3D assets, animation clips, environment sets, sound and region data. No filler files will be used to fake the size. Actual APK and installed sizes will be measured after asset integration.

## Asset references

- Quaternius Ultimate Platformer Pack: 100+ models, an animated character with 18 animations, four animated enemies, modular platforms and environment props. Listed as CC0: https://quaternius.itch.io/ultimate-platformer-pack
- Quaternius Ultimate Stylized Nature Pack: 60+ nature assets with seamless textures and normal maps; listed as CC0: https://quaternius.com/packs/ultimatestylizednature.html
- Quaternius Universal Base Characters: rigged, animation-friendly character models in glTF; listed as CC0: https://quaternius.com/packs/universalbasecharacters
- Three.js installation/build guidance: https://threejs.org/manual/pages/installation.html
- Rapier character controller guidance for a future physics upgrade: https://rapier.rs/docs/user_guides/javascript/character_controller/

Every imported asset must keep its original licence/source record. The first milestone prioritizes a bootable Android build over bundling unverified files.
