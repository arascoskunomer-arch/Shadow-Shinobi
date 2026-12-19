# Shadow Shinobi — 0.7 Mobile 3D

A landscape-first, browser-based third-person 3D adventure prototype for GitHub Pages.

## 0.7 contents
- Third-person camera with manual touch drag (horizontal and vertical).
- Camera-relative mobile joystick, energy-cast button and dodge/jump button.
- Stylized masked hero and five enemy archetypes, including a larger boss encounter.
- Enemy health indicators, hit response, respawn, experience and skill upgrades.
- Continuous day/night lighting cycle.
- Expanded forest path, shrines, lanterns, stepping-stone crossing, a reflective pond and ambient motes.
- Local progress save using browser localStorage.
- 24 original generated 2K PBR texture maps (9 materials × albedo/normal/roughness).

## Run on GitHub Pages
Upload the contents of this ZIP to the root of the existing `Shadow-Shinobi` repository, replacing the old `index.html`, `style.css`, `game.js`, and `README.md`, and adding the `assets` folder. Then open the GitHub Pages URL with `?v=07` to avoid an old cached build.

The Three.js runtime is loaded from jsDelivr, so the first launch requires an internet connection. The project is a web game; it is not an Android APK.

## Assets and performance
The bundled texture maps are generated specifically for this project and are used by the scene's PBR materials. They are real, referenced game textures rather than padding files. They increase download size and GPU memory use; performance may vary by phone. Texture filtering is limited to 4× anisotropy for mobile.

## Validation
`game.js` passed Node.js syntax validation. Actual rendering and touch behavior still need to be checked on the target Android phone after upload.
