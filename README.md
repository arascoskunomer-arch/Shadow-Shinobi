# Shadow Shinobi 0.5 – Landscape 3D

This update keeps the existing Three.js GitHub Pages project and adds a landscape-first interface and a title screen.

## Changes
- Landscape-oriented UI layout and a portrait reminder.
- New title screen with an Oyuna Başla button.
- Best-effort fullscreen and landscape orientation lock when the browser allows it.
- Corrected the camera-relative horizontal joystick basis: joystick-right now maps to screen-right at the default camera angle.
- Kept the current procedural 3D scene and controls.

## Important limitations
- Browsers may reject orientation locking unless the page is in fullscreen; the user may need to rotate the phone manually.
- The scene still uses procedural low-poly meshes. This is not a high-fidelity asset pack or a finished game.
- No Android APK is included. This ZIP updates the GitHub Pages web project.
- Test on the target phone after uploading; real-device behavior has not been verified here.

Upload `index.html`, `style.css`, `game.js`, and `README.md` to the existing GitHub repository, replacing the old files.
