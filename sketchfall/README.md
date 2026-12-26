# Sketchfall — The Living Canvas

Sketchfall is a landscape-first mobile 3D parkour adventure. The world starts as a pencil sketch and gains colour, light, and material detail as the player reaches new islands.

## Current build 0.3

- Native Android landscape lock.
- Simple touch controls: drag in the left half to move; drag in the right half to orbit the camera. Swipe right/left rotates horizontally; swipe up/down adjusts camera elevation.
- Jump and energy-tether buttons on the right.
- Camera and movement sensitivity sliders.
- Settings screen for background music and sound-effect volume; settings persist locally.
- Original, procedurally synthesized, gentle chiptune/piano-like loop. No copyrighted game soundtrack is copied.
- Real Quaternius CC0 character model with 18 animation clips; the game selects idle, run, jump, and landing clips and blends between them with Three.js AnimationMixer.
- Real environment models: trees, bushes, bridges, rocks, plants, clouds, village/market props, windmill, deer and fox.
- Sketch-to-colour restoration, first quest, checkpoints, and local save data.

## Model library and size

The asset workflow downloads 936 real GLB models from the Quaternius showcase repository. The latest successful asset-sync log reports 100.93 MiB of CC0 model files. The source pack includes a character with 18 animations and model collections for nature, platforming, buildings, animals and scenery.

The Android packaging step stores GLB assets without APK compression, so the APK size check requires at least 100 MiB of actual model content. This is not filler data. The compressed GitHub artifact ZIP can be smaller than the APK itself; extract the ZIP before installing the APK.

Every downloaded model is listed in the generated `public/assets/quaternius/asset-manifest.json` with its source URL, byte count and SHA-256. The original `LICENSES.md` from the source repository is included beside the assets.

## Build

GitHub Actions builds the Android debug APK from branch `sketchfall-mobile`. The workflow downloads and verifies the CC0 models, builds the web bundle, locks the Android activity to landscape, packages GLB files without compression, checks that the APK is at least 100 MiB, and uploads `sketchfall-android-debug`.

## Main sources

- Quaternius Ultimate Platformer Pack (100+ models; animated character with 18 animations; CC0): https://quaternius.itch.io/ultimate-platformer-pack
- Quaternius Ultimate Stylized Nature Pack (60+ textured nature assets; CC0): https://quaternius.com/packs/ultimatestylizednature.html
- Quaternius asset showcase repository and licence inventory: https://github.com/trebeljahr/quaternius-showcase
- Three.js AnimationMixer: https://threejs.org/docs/pages/AnimationMixer.html
- Three.js GLTF loading and animation workflow: https://threejs.org/manual/pages/game.html
- Android Gradle noCompress configuration: https://developer.android.com/reference/tools/gradle-api/8.11/com/android/build/api/dsl/AndroidResources

## Known limitations

This is still an early parkour prototype, not a finished commercial game. The APK is build-verified but must still be tested on the user's phone for frame rate, touch feel, and device-specific behaviour. Further world design, collision tuning, and visual polish remain planned.
