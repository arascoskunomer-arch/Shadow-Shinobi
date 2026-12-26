# Sketch World — monochrome mobile parkour

A fresh mobile-first project based on the supplied gameplay reference: an almost colourless hand-drawn ruin world, a charcoal human protagonist with a long red scarf, third-person parkour, climbing, and selective restoration of colour.

## Art direction
- Off-white paper sky and ground, graphite outlines, stone-grey structures.
- Near-black protagonist silhouette; only the long scarf is vivid red.
- Muted colour appears only on landmarks the player restores.
- No unrelated fantasy village dressing, colourful creatures, weapons, or random enemy encounters.

## Gameplay
- Landscape Android build.
- Left joystick for movement; right-half swipe controls camera in all four directions.
- Jump, ledge grab / climb-up, coyote time, buffered jump, checkpoints.
- A large connected route with courtyard, collapsed aqueduct, monument field, vertical tower route and a final gate; optional side platforms and alternate routes.
- Touching marked sketches gradually restores a restrained palette.

## Technical approach
Three.js 0.188, Vite and Capacitor. Static level collision is deliberately kept to authored boxes / ledges and the character uses a kinematic controller with grounded checks, coyote time, jump buffering and checkpoint recovery. This keeps the first mobile slice predictable rather than introducing a complex physics stack before the level has been validated.

## Curated models
The project downloads only the Quaternius CC0 character and ruin pieces actually placed in this level. Each asset is recorded with source path, file size and SHA-256 in the generated manifest. The source pack license inventory is included beside the models.

- Quaternius Ultimate Modular Ruins Pack: https://quaternius.com/packs/ultimatemodularruins.html
- Quaternius Modular Men character models: https://github.com/trebeljahr/quaternius-showcase/tree/main/public/glb/modular_men
- Quaternius source license inventory: https://github.com/trebeljahr/quaternius-showcase/blob/main/LICENSES.md

## Build validation
GitHub Actions downloads the selected assets, checks JavaScript, builds Vite, creates a landscape Android project, builds a debug APK and verifies that the protagonist and ruin models are inside the APK. Passing CI proves packaging, not physical-device playtesting. The first phone test must verify character visibility, jumping, ledge grabs, camera direction and frame pacing.
