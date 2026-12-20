# Shadow Shinobi — Open World build 0.17

Mobile-first third-person fantasy adventure prototype, expanded beyond the original five-stage corridor into a connected exploration layer.

## Added in 0.17
- Large traversable overworld with seven biome regions: Mist Forest, Bright Meadows, Crystal Lake Basin, Red Pass, Frostfang Highlands, Ash Mountains and Emerald Coast.
- Four settlements with modular buildings, town walls, towers, market stalls, lanterns, fountains, farms and notice boards.
- Twelve named townsfolk who offer quests or services, plus eight wandering residents. Town conversations are touch-friendly.
- Quest journal, map, inventory, coin rewards, food gathering and healing.
- Harvestable fruit groves around settlements.
- Four separate dungeon rooms with different environments and rune-order puzzles.
- Three mini-boss archetypes with different attack patterns: ground-slam guardian, ranged frost wraith and charging ash guardian. Bosses have phase changes and visible weak points; each drops an ancient key.
- The final dungeon entrance requires all three ancient keys.
- Extended movement bounds, camera distance and fog range for the larger world.

## 3D assets and licenses
- Existing character, creature and nature models are listed in assets/models/manifest.json and texture manifests.
- Added KayKit Medieval Hexagon architecture models (hall, house, tower, wall, tree, rock) from the public kikoncuo/jevfire demo. The source repo documents their origin in KayKit Medieval Hexagon Pack; the CC0 notice is preserved at assets/models/licenses/LICENSE-KayKit-Village.txt.
- Procedural geometry is used for some NPCs, landmarks and dungeon puzzle structures. These are original in-project meshes, not downloaded models.
- The asset sync script is tools/download-models.mjs; the Sync CC0 3D Character and Creature Models workflow downloads models and license notices.

## Important status note
This is a larger playable-world foundation, not a finished Genshin-sized commercial game. It does not yet contain 15 hours of authored story, hundreds of fully animated NPCs, a hand-authored kilometer-scale landscape, voice acting, or the complete set of unique creature models shown in the concept references. Current town NPCs are mostly procedural low-poly characters; more bespoke models and animations are still needed. Mobile performance and gameplay need device testing.

## Running
- GitHub Pages: open the repository Pages URL.
- Android: the Build Shadow Shinobi Android APK workflow packages the local Three.js runtime, game.js, openworld.js and all assets.


## 0.21 Frontier and city-life expansion
- The connected overworld now defines 18 settlements and 23 named biome regions, including five frontier destinations: Kuzeyışık, Kumsaati Vahası, Batıgöl, Güneyyeli and Eski Raykent.
- New roads connect the frontier regions; player traversal bounds and the map canvas were widened to include them.
- Added city services and NPC interactions for a vehicle showroom, garage repairs, barber, tailor, food market, inn and support-spell bookshops.
- Added four vehicle model variants, purchase/ownership state, joystick driving, exiting vehicles and repair service. Owned vehicles are restored from the saved world state.
- Added paid side jobs: intercity courier, market gathering, stable assistance, garage apprentice and barber apprentice.
- Added timed city events that rotate independently of the player's current location, plus a support-spell menu and persistent exploration upgrades.
- Added distance-based visibility for static environment models to reduce the amount of distant scenery rendered on mobile.
- The asset sync pipeline currently reports 526 CC0 model files across the project's downloaded world-art collection. The Android package is still far below the requested 500 MB threshold; assets are not padded with junk files to fake that size.

**Current limitations:** This is still a mobile prototype. The new frontier towns, timed events, shops and vehicle interactions need hands-on device testing. It is not yet a photorealistic Genshin/GTA-scale world, and the requested 500 MB target has not been reached. The GitHub Actions APK build validates packaging and compilation, not actual playability on the user's phone.

## 0.20 Open-world expansion
- Open-world-first start: the capital plaza is now the starting point; the former five-stage kill-count tutorial no longer blocks access to exploration.
- Expanded from six settlements to nine: Aydınlık Krallık, Kristal Göl Kasabası, Yelkovan Limanı, Buzdişi Köyü, Sis Tepe Köyü, Kor Vadisi, Gümüşorman Şehri, Ayışığı Limanı and Güneşhisar.
- Expanded from nine to twelve named biome regions and added connecting roads between the new settlements.
- Expanded from four to seven separate dungeon spaces. New Rootbound, Stormvault and Crystal Spire rooms have distinct forest-root, wind-ring and crystal-shard architecture, while each dungeon keeps its own rune order.
- Expanded from three to six regional bosses. The three original key guardians still provide the three keys for the Efsanevi Zindan; the three new regional guardians are optional rewards and do not consume key slots. Boss phases and their existing slam, ranged-caster and charging AI styles are retained.
- Added six named town characters with quest offers, nine additional quests, eight wilderness enemy camps (sixteen nearby-aggro enemies), three animal model variants and additional fruit gathering areas.
- Added licensed CC0 GLB art for four village house variants, deer/wolf/fox models and dungeon arches, pillars, stairs, torches and treasure chests. Their source/license notices are stored in `assets/models/licenses/`.
- The Android packaging workflow now bundles the missing Three.js `BufferGeometryUtils.js` dependency required by `GLTFLoader`, smoke-tests the local loader import, and downloads the CC0 art assets before copying them into the app package.

**Testing note:** GitHub Actions can confirm JavaScript syntax and APK compilation, but it cannot prove that the Android WebView launches correctly on every device. Device launch and frame-rate testing remain required. This build is an expanded playable-world prototype, not a finished commercial Genshin-scale production.

## 0.18 Asset update
- Corrected the CC0 model download loop so each of the 13 model entries is downloaded and recorded in `assets/models/manifest.json`.
- Added the 116-piece, 219,108-triangle Medieval MMO Starter Realm scene (4.98 MB GLB) to the capital area. Its pack page states CC0 1.0 Universal.
- `openworld.js` scales and centers the scene at the capital coordinates; the Android build packages it locally so the APK does not rely on a model CDN at runtime.


## 0.19 World-life update
- The overworld now has six settlements and nine named biome regions, connected by a wider road network.
- Added two additional exploration quest givers and map-marked destinations.
- Added 24 herb gathering nodes; herbs combine with fruit at 11 cook stations to prepare three healing recipes.
- Added 12 ambient animals and three merchant carts that follow town roads.
- Campfire flames, wildlife movement and caravans update at low cost; no external runtime asset CDN is required.
