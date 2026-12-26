# Sketchfall 0.4 — selected assets

The asset sync script is an allow-list, not a bulk mirror. It downloads only models placed in the current playable region or used as the player / ambient actors.

| Role | Models | Source | Licence evidence |
|---|---|---|---|
| Player | Adventurer rigged GLB | Quaternius showcase `modular_men` | Source inventory in `LICENSES.md` |
| Forest | CommonTree / BirchTree variants, bushes, grass and flowers | Quaternius `nature_pack` and `crops_pack` | Source inventory in `LICENSES.md` |
| Village | Houses, inn, blacksmith, stable, bell tower, mill, market stalls, well, cart and props | Quaternius `medieval_village_pack` | Source inventory in `LICENSES.md` |
| Structures | Bridges, towers, banner and wall entrance | Quaternius `modular_medieval_buildings_pack` | Source inventory in `LICENSES.md` |
| Ruins | Dungeon entrance, rock wall, torch, chest and potion prop | Quaternius `modular_dungeon_pack` | Source inventory in `LICENSES.md` |
| Ambient creatures | Deer, fox, horse and alpaca | Quaternius `animals_pack` | Source inventory in `LICENSES.md` |
| Backdrop / farmland | Mountain groups, windmill and wheat farm | Quaternius `real_time_strategy_pack` | Source inventory in `LICENSES.md` |
| Animated enemies | Spider, rat, wasp and velociraptor models with supplied skeletons and animation clips | Quaternius `easy_enemies_pack` and `dinosaurs_pack` | Source inventory in `LICENSES.md` |

Source repository: https://github.com/trebeljahr/quaternius-showcase

The source license inventory is retained in the packaged asset folder as `MODEL-LICENSES.md`. The generated `asset-manifest.json` lists every selected asset's exact source URL, byte count and SHA-256.

The previous 936-file mirror was removed because most of its contents were not used in the visible world. This curated selection is intentionally smaller than 100 MiB; the APK is not padded with unrelated files. New assets should be added only when they are integrated into a playable location, character or animation.
