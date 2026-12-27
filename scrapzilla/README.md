# Scrapzilla · Salvage Run

Download this branch as a ZIP, extract it and open scrapzilla/index.html in Chrome or Edge. Keep the runtime folder beside the page. No server is needed.

## Recover parts

Choose **Salvage sites**, then **Breaker’s Yard**. Go to the Crusher shed and smash the wall. Salvage Ripper and fit its saw, or continue with your existing field robot. Return to the junction and search for another wreck. A recovered part stays in your collection even after you swap it out.

| Site | Main wreck | What opens the route | Other wrecks |
| --- | --- | --- | --- |
| Breaker’s Yard | Ripper | Ram the brick wall | Roadkill, Titan |
| Laundry Row | Spin Cycle | Explore the repair shop and raise the shutter | Dead Air, Dust Devil |
| Freight Depot | Whistle | Smash the wagon or divert it at the siding | Haywire, Lunchbox |
| Cold Storage | Cold Snap | Power the press and shatter the ice, or fit a flame nozzle | Blackout, Firestorm |
| Flooded Docks | Deep Six | Lower the drawbridge at the winch tower | Magnetron |

Each main wreck unlocks the next site. Search the first four junctions for hidden routes. Smash crates, saw through them or lift them with the excavator. Recover all 14 wrecks to add 56 modules to Crusher’s four starter parts.

**Fit salvage** changes the field robot. **Free build** returns to the original garage with all 60 parts. The two builds are separate. Browser storage saves your field robot, recovered parts, last location and opened routes. Moving the HTML file or changing browsers may separate saves. The three manual save bays and GLB export are for free build.

The prototype uses destination choices, short movement and demolition sequences, and reduced-motion support. There are no timed decisions or enemy battles. Run `node salvage.test.mjs` with Node 22 or newer to check progression and alternative routes.

## Free build

Use Previous and Next to browse five items at a time. The three pages wrap. Page Up and Page Down also work. Choose a fitting, highlight a replacement to preview it, then select to fit. Touch selects directly. Back cancels the preview. Robots loads a complete starting build. Shuffle combines random parts. Undo reverses up to 40 changes during the current session. Drag to orbit and pinch or scroll to zoom.

## Switches

Two switches are the default. Space advances and Enter selects. Settings follows the view controls in the scan order. A blank step separates passes. Choose Settings and change Two switches to One switch for automatic scanning. Either Space or Enter selects in that mode. Release before the next choice. Adjust speech and delay in Settings. Spoken prompts depend on browser speech support. Arrow keys also work for navigating and turning. Escape returns to the main panel.

## Saving

The last fitting combination, settings and three save bays use browser local storage where available. Moving the HTML file, changing browsers or clearing data can make local saves unavailable. Export GLB saves the current assembled model with embedded textures for 3D tools. It is not a garage save file. Custom numbers encode movement, body, left arm and right arm in that order, using the symbols below. For example, 6D9F means laundry rollers, fridge freezer, hay fork and fan blade. The first five symbols and save data format are unchanged. Browsers may isolate local storage between different HTML filenames. Keep the original file and use the build code to identify each part if necessary.

This prototype has no combat, animation clips or Hub integration. Mounts use the selected drive's offsets. Some combinations may intersect. Physical switches and all combinations have not been tested.

## Rebuild

Use Node.js and Python 3. Run npm ci then python build.py in this directory. The generated HTML includes the 60 local parts and mount definitions. The assets use Quaternius CC0 meshes from Animated Mech Pack and Sci-Fi Essentials Kit Standard with original salvage attachments. See Licences for the donor notices and Three.js licence.


## Parts catalogue

Each of the four fittings accepts 15 choices, giving 50,625 combinations before clearance checks. Pages contain groups 1–5, 6–A and B–F.

| Code | Robot | Movement | Body | Left | Right |
|---|---|---|---|---|---|
| 1 | Crusher | Tank tracks | Truck grille | Hydraulic claw | Oil drum hammer |
| 2 | Ripper | Spider legs | Boiler shell | Circular saw | Drill |
| 3 | Magnetron | Six wheels | Satellite dish | Electromagnet | Tesla coil |
| 4 | Firestorm | Walking legs | Gas bottles | Flame nozzle | Rocket pod |
| 5 | Titan | Split tracks | Roll cage | Excavator | Crushing jaws |
| 6 | Spin Cycle | Laundry rollers | Washing machine | Scrub brush | Plunger |
| 7 | Dead Air | Office castors | CRT television | Broadcast aerial | Speaker stack |
| 8 | Whistle | Rail wheels | Steam boiler | Rail spike | Steam whistle |
| 9 | Haywire | Tractor tyres | Barn tractor | Hay fork | Chain cutter |
| A | Deep Six | Pontoon skids | Diving bell | Harpoon | Boat propeller |
| B | Lunchbox | Trolley wheels | Toaster | Frying pan | Rotary whisk |
| C | Roadkill | Steamroller | Taxi cab | Traffic ram | Tyre flail |
| D | Cold Snap | Ice runners | Fridge freezer | Ice pick | Snow blower |
| E | Blackout | Crab legs | Power substation | Arc welder | Cable reel |
| F | Dust Devil | Belt crawler | Vacuum cleaner | Suction hose | Fan blade |

## Assets and source

Robots contains 15 complete GLBs. Parts contains all 60 modules. Each drive defines the four assembly offsets in builds.json. The assembled models face +Z, with Y up. Left and right are from the robot's perspective. Only the GLBs are required in an external 3D editor.

The original 20 modules are supplied as finished assets. The 40 new parts are generated by expand.mjs. Regenerating them is optional and requires ImageMagick's convert command and DejaVu Sans Bold. Run node expand.mjs, then node presets.mjs to update the complete GLBs. Run python build.py to produce Scrapzilla-Garage-v2.html, then python split_page.py to refresh index.html and runtime after asset or interface changes. The offline page embeds gzip-compressed files and uses the fflate decoder bundled with Three.js.

To repeat the GLB checks, install gltf-validator with npm install --no-save gltf-validator and run node validate.cjs. Validation checks the file structure, not visual clearance, gameplay or animation.

