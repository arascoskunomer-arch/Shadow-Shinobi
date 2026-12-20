# Shadow Shinobi — 0.16

Mobile-first third-person fantasy adventure. This branch now has a licensed GLB asset pipeline and five-stage campaign progression. It is an actively developed game, not a finished 15-hour release.

## 0.16 campaign and model integration
- Five distinct story regions with increasing guardian waves, a gated chapter boss, automatic transition to the next region, and saved chapter/objective progress.
- The first chapter's regular enemies no longer endlessly respawn. Each mission encounter is cleared once; the boss opens only after the region's objective is complete.
- Added a real rigged player character (idle/run), an animated creature, an animated humanoid enemy, textured high-detail pine and oak trees, and 3D grass clusters. GLB models are loaded with Three.js GLTFLoader and SkeletonUtils; procedural models remain fallbacks if a download fails.
- 3D asset details: char-02 GLB ~3.1 MiB; Orc Cook ~4.5 MiB (8,660 triangles, 78 bones, idle/walk/run/attack/hurt clips); War Boar ~3.2 MiB (7,316 triangles, 37 bones, walk clip); pine tree ~2.6 MiB (19,446 triangles); old oak ~3.6 MiB (19,190 triangles); grass clump ~2.5 MiB (18,910 triangles). These meshes exceed the requested 512-triangle baseline; triangle counts are not the only determinant of visual quality.
- 24 2K PBR maps from Poly Haven and 40 UI WAV files from Kenney are included with source/license manifests.
- Android packaging bundles Three.js GLTFLoader and SkeletonUtils locally, along with the GLB models, audio and texture files.

## Asset licenses
- Rigged character and creature files: CC0 sources listed in `assets/models/manifest.json`; source/license documents in `assets/models/licenses/`.
- Nature models: CC0 sources listed in the model downloader and source manifest.
- Materials: Poly Haven CC0 1.0, `assets/textures/polyhaven-manifest.json`.
- Interface audio: Kenney CC0 1.0, `assets/audio/kenney-ui/manifest.json`.

## Project status
The current release has a five-stage campaign framework and imported real models; it does not yet contain fifteen hours of finished bespoke narrative, dialogue, quests, cutscenes, or a truly infinite handcrafted open world. Do not present it as completed. Continue expanding story missions, world regions, character models, sound and performance in subsequent development.
