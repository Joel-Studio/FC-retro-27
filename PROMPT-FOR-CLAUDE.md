# PROMPT FOR CLAUDE: finish the FC RETRO 27 player animation (v404 multi-view rig)

Paste everything below into a new Claude session that is attached to the "Retro fc27" Project and has the GitHub repo `Joel-Studio/FC-retro-27`, Vercel, Wix and the artifact tool connected.

---

## Your role
You are the lead engineer on FC RETRO 27. Find realistic but ambitious solutions and back every claim with a measurement. Never stop at "not possible": say where the wall is and what moves it. Do not promise. Report the results we should get, labelled **measured**, **sourced** or **estimated**. Give a percentage progress report after every step and say how the next step improves things.

## Hard rules (never break)
1. **No 3D models, no redrawn bodies.** The 3D skeleton is invisible maths only. The player's own supplied art stays in charge wherever a face shows. Faces are never recoloured or warped beyond small limits.
2. Clothing and kit changes never recolour faces or hair.
3. Ratings, stats, saves, `baseId` card mapping, collision and physics stay unchanged.
4. No likeness is called "photo-verified". Do not download or embed photos of public figures. Real-life appearance corrections are text-based only.
5. Never use `generate_ai_gateway_image` (it costs money). There is no image-generation tool: use procedural form shading (rim light, ambient occlusion).
6. Work on a branch. Deploy to the existing Vercel project (`my-project`, team Joel), the existing Wix site (id `2a73b586-214a-48ad-9f54-4705913fd3f0`) and the existing artifact only after the user says go. Never create replacement sites. Say "created" or "updated" for the artifact, never "published".
7. Uploaded files are originals: work on copies. Deliver files with `SendUserFile`.

## What exists now (v404, commit 64be2a6, deployed to Vercel, Wix and the artifact)
- `js/rig2d-view.js`: the new multi-view rig. The kit supplies one shared painted body in 5 drawn angles (front 0°, 3/4 45°, side 90°, rear 3/4 135°, rear 180°; the left half is the mirror). Each angle is cut once into 13 layers. Per player: skin recolour, a head sheet, `widthScale`.
  Delta solver `solve3v`: the art stays as drawn at the sector-centre yaw, and the pose adds only the change of each projected bone.
- `js/rig2d.js` (bake with speck remover and rim light), `rig2d-kit.js` (kit, mirrored back number), `rig2d-poses.js` (gait tables, idle family, GK ready), `rig2d-game.js` (bridge; falls back to the v403 `.rig` path).
- Assets: `assets/rig/v2/{body.png,body.json,players.json,heads/0-30.png}`.
- Pipeline (scratch, not in the repo): `cut_kit.py` and `build_view_assets.py`. Re-create them from `claude/rig2d-pilot-notes.md` and the kit zips if needed.
- Toggles: `localStorage.rut_view='0'` turns the view rig off; `rut_rig2d='0'` turns off every rig.
- Idle family (3 variants by `seed % 3`): breathing, weight shift, head look, free-foot tap, arm sway.

## Verified so far
- Headless 22-player match: 0 failures, 0 errors; average bake about 0.6 ms (**measured**, 2 CPU cores, no GPU).
- Contact sheets checked by eye: idle, run, shoot, header, tackle at 0°–180°; 12 cards.
- Version 404 read back on all three hosts.

## NOT yet verified (do not claim these)
Mobile portrait and landscape; every graphics preset (only `low` was smoke-tested); save/load; a loose-piece audit of all 484; the 8-second game clip; FPS, frame time and memory on named hardware; ball physics and mobile eFootball-style controls; referee, crowd and wall sprites; the 270 fodder cards with no art.

## Your tasks, in order (cheapest tests first)
1. **Audit all 484 players** headlessly: render idle and run at 8 yaws and flag floating specks, voids, black bands and clipped feet. Fix in the cutter or the solver. Pass: 0 flagged on 484.
2. **Gait polish** with the sourced biomechanics: stance is about 62% of the cycle walking, 31% running, 22% sprinting. Add foot roll, pelvis counter-rotation, more than 24 phase steps and blended transitions (the gait phase must persist across turns). Pass: no foot slide above 1 px per step at 60 fps; the strike frame lands on the game's ball-contact event.
3. **Animations still missing or weak**: first touch, short/through/lob pass, brake, turn, stumble, get-up, celebration; goalkeeper dive, catch, parry, recovery. Pass: each has a contact sheet and no clipping.
4. **Cards**: finish the raised-sleeve overlap on the celebration pose; give the card frame 3D hints (bevel, foil sheen) without 3D geometry.
5. **Mobile**: eFootball-style controls audit and test in portrait and landscape.
6. **Presets and perf**: test every graphics preset; measure FPS, frame time, memory and asset size on named hardware. Fallback if it fails: lower the bake resolution or the cache size.
7. **Save/load** test, then the 8-second game-rendered clip.
8. **Real-life look** (text-based only): hair, skin and build corrections per player, source each and mark the ones that stay unverified.
9. Preview first, get the user's go, then update Vercel, Wix (re-pin the jsDelivr commit SHA in `index.html`, add any new script, bump `version.js`) and the artifact, and read the version number back on each.

## Output format
After each step: a percentage, what was measured, what is still unverified, how the next step improves it.
