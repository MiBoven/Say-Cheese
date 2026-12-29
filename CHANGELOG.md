# Changelog

### 0.21.1 — 2026-12-29 — Names of pasted images
- Pasted screenshots and website pictures also get their proper name in browsers set to other languages (German browsers call them `grafik.png`)

### 0.21.0 — 2026-12-29 — Paste images
- **Paste images with Ctrl+V / Cmd+V**, on the start screen and while editing: screenshots, pictures copied on a website, and files copied in the file manager (several at once, also ZIPs)
- Ctrl+V takes what was copied last: an image is added as a photo; after "Copy edits" the edits are pasted as before (copying edits therefore replaces what was in the clipboard)
- **Phones**: "Paste image from clipboard" on the start screen, and "Add image from clipboard instead" in the Paste dialog while editing
- File names: copied files keep theirs, pictures copied on a website get the name from their address when it contains one; others (e.g. screenshots) are called `Pasted_YYYYMMDD-hhmmss`

### 0.20.0 — 2026-12-08 — Colour in the Vectorscope, arrows instead of scrollbars
- **Vectorscope you can drag**, like the Histogram: inside the inner circle the colours move with your finger — towards yellow / blue changes Temperature, towards magenta / green Tint; in the outer ring outwards gives more colour, inwards less (Vibrance or Saturation, switch below the scope; Shift takes the other one)
- **Skin tones in the Vectorscope**: drawn peach, with a dot for their middle and a note at the bottom: "on the line" or how many degrees too red / magenta or too yellow / green
- The side lists (Auto, Adjust chips, Looks, Effects, aspect ratios) have no scrollbar any more: a fast-forward arrow on each side jumps to the other end. An arrow is only shown while a chip on its side is at least half out of view — at the end of the list it goes away
### 0.19.0 — 2026-12-08 — Sort the photo row, arrow keys, paste Adjust values
- **Sort the photo row** (menu next to Row/Grid): As loaded, Date (date taken, else the file's date) oldest or newest first, Name A–Z or Z–A (numbers in names count as numbers: img2 before img10). The order is remembered, new photos are sorted in, and saving follows it
- **Arrow keys** go to the previous / next photo; in the Grid also to the photo above / below (not while selecting several)
- **Paste: "Adjust values only"** (now the default): pastes exactly the numbers on the Adjust sliders and nothing else — look, effects, crop and Auto profile of the target photo are not taken over. The earlier parts (Light & color, Auto profile, Filter & effects, Crop & rotation) are still there below
- **While holding to compare**, Adjust shows the values of the original (all 0) or of the VS photo, in yellow
### 0.18.0 — 2026-12-08 — Faster saving: background preparation, graphics card
- Saving makes each photo completely in a Web Worker (decode, crop, light & colour, encoding), several at once on all processor cores. Photos with Magic Eraser strokes or effects are still made on the main thread
- **Use the graphics card when saving** (Settings; on by default on computers, off on phones): light & colour are computed on the graphics card (WebGL2) — about twice as fast on computers with few cores; values differ from the processor by at most 2 of 255 steps, invisible. If the graphics card fails, the processor takes over
- **Prepare in the background** (off by default; switch in the export area on computers, in Settings everywhere — on phones with a note on processor and memory use): photos you leave alone for 1.5 s are already made in the current export format and quality; saving then only packs them (24 photos: 0.2 s instead of 5 s). The export area shows how many are ready; a changed photo is made again

### 0.17.1 — 2026-12-07 — Warmer Auto
- Auto no longer cools photos taken outdoors in the shade: near-neutral areas there are often sand, wood or tarps that really are beige, so a slight warm cast is kept and only a clear one (e.g. lamp light) is partly corrected
- Auto: base warmth Temperature +10 (was +7); with faces in the photo only the extra warmth from the white balance is limited, no longer the profile's own warmth, and Vibrance may go up to +8

### 0.17.0 — 2026-12-07 — Deflate64 ZIPs, faster export, bouncing lists
- ZIPs that Windows Explorer packed with "Deflate64" (it does so in large ZIPs) load completely — before, those photos were skipped silently (e.g. 307 of 361)
- Export is faster: several photos are processed at once, and a ZIP is built from the saved photos directly instead of copying them all into memory first; exports of over 4 GB are written as ZIP64
- Auto: a little warmer and more colourful (Temperature +7, Vibrance +4, Saturation +3), and a warm light is only partly corrected away
- Scrolling lists (photo row, chips, looks) bounce a little at their ends, and the page no longer scrolls on when a list has reached its end (touch and mouse wheel)

### 0.16.1 — 2026-12-07 — Large ZIPs
- ZIPs of several GB load: only the directory and each photo's own bytes are read, the ZIP is no longer read into memory as a whole (failed at about 2 GB)
- ZIP64 archives (over 4 GB or 65,535 files) are supported
- When a ZIP can't be read, that message is no longer covered by "Please choose photos"

### 0.16.0 — 2026-12-07 — Loupe for the white balance picker
- White balance picker: touch and slide, a loupe above the finger shows the spot magnified with the measured square; let go to pick (on desktop the loupe follows the mouse, click to pick)

### 0.15.0 — 2026-12-07 — Scopes while comparing
- While you hold the photo to compare, the scopes show the original or the VS photo (the hint turns yellow and says which)
- White balance picker moved above the scopes, with a pipette icon

### 0.14.0 — 2026-12-07 — Folding animation, Suggested on all selected
- Folding parts (Scopes, Auto, Recent sessions) and blocks that appear (Looks strength, Auto strength, buttons) slide open and closed; the speed is set in Settings (Folding speed, 0 = instant)
- Auto: "Auto on all photos" is replaced by "Suggested on all selected" (shown while several photos are selected)
- "Reset all adjustments" is now "Reset selected adjustments"
- Select all shows a circle with a tick when all photos are selected

### 0.13.0 — 2026-12-07 — Select several photos
- Select several photos: long press (phone) or Ctrl+click (desktop) selects that photo and the current one; tap more to add or remove
- Two small buttons: select all (circle with the number, circle with a cross when all are selected) and Done (also Esc)
- Adjust and Looks (sliders, Auto, Reset, white balance, .xmp, looks, strength, effects) apply to all selected photos as one undo step
- Remove deletes all selected photos; Paste has a "Selected" target
- Double-tap on a photo now opens the photo menu; Compare (VS) is in the menu
- Wide layout: the start screen shows the footer with the version again

### 0.12.1 — 2026-12-07 — Reset fix
- Reset all adjustments now really sets every slider to 0: the slider part of an active look is removed too (the look is set back to Original)

### 0.12.0 — 2026-12-07 — Effects, brushes, crop formats, Auto on all
- Auto on all photos: each photo gets its suggested profile, with progress bar and Cancel (takes everything back), one undo step
- Tabs: Filters is now Looks (filters + effects), Magic is now Touch (all brush tools)
- Effects on the whole photo: Blur, Mosaic, Grain, Negative
- Blur and Mosaic brushes with Softness (soft brush edge) and Strength, non-destructive
- Crop: more formats (5:4, 3:2, 21:9, DIN A, photo prints with cm, A6–A3, 2:1, Cinema, 32:9), "More formats" and a Landscape/Portrait switch
- Paste can copy effects (painted areas stay with their photo)
- Removed: Match to reference and the reference mark (REF)

### 0.11.0 — 2026-12-07 — Smart Auto
- New Smart Auto: white balance from near-grey areas (partly), faces first for exposure, gentle highlights, shadows for faces in the shade, contrast against a grey veil, result checked on a small copy
- Golden light and sunsets are recognised (also from the time of day in the camera data) and the warmth is kept and boosted
- Blue skies stay blue and bright, skin is protected from burning out and turning red, less tint correction on green scenes
- All auto profiles use the same analysis and only add their own character; suggestion recognises sunsets more reliably
- Adjust buttons show their value (e.g. "Shadows +13") instead of a dot

### 0.10.0 — 2026-12-06 — Scopes, match, white balance picker
- Scopes in the Adjust tab: histogram (drag to change Shadows / Exposure / Highlights), waveform, RGB parade, vectorscope with skin-tone line
- Match to reference: this photo or all photos, choose Light / Colour / Saturation and strength; reference via long press → Set as reference (REF), otherwise the VS photo
- White balance picker: tap something white or grey
- Clipping warning button on the photo (white red, black blue)
- Long press opens a photo menu (edit, compare, reference, marks, remove); double-tap still sets VS
- Fix: after a long press the next tap in the photo row could be ignored

### 0.9.0 — 2026-12-02 — Multi-core processing
- Image processing is split into stripes and runs on all CPU cores (worker pool, up to 8) — much smoother sliders, especially with "Original" preview resolution, and faster export and zoom detail
- Results are bit-identical to the previous single-thread processing
- Preview renders one at a time and always shows the newest slider value

### 0.8.0 — 2026-12-01 — Magic Eraser
- New Magic tab with the Magic Eraser: tap or paint to remove spots, dust, cables etc.; filled from the surroundings (patch-based, in a background worker), non-destructive, undoable, recomputed at full size on export
- Brush size scale; one finger paints / two fingers zoom; mouse: left paints, right or Space+drag moves, Alt+wheel changes the brush
- Undoing a group action shows what was undone and on how many photos (4 s)
- Wide layout: info box moved to the top of the right column; the border between the columns can be dragged (double-click resets)

### 0.7.1 — 2026-11-30 — File name in view, original preview size
- The current photo's file name (and its position, e.g. 3 / 40) is shown next to the Row/Grid switch
- Preview resolution can be set to "Original" (full size — slower and uses more memory, so fewer previews are kept)

### 0.7.0 — 2026-11-30 — Undo per photo, sessions stay loaded
- Undo/redo per photo (default 30) plus a limit for all photos together (default 1000), both in Settings
- Group actions (paste to several photos, auto to all, metadata for all) are undone/redone on all those photos at once; later edits on other photos are kept
- Start screen keeps the loaded session: "Open in this tab" opens it instantly; sessions open in another tab are marked and ask before opening
- Mouse wheel scrolls sideways in the photo row, Auto chips, adjustment chips, filters and aspect ratios
- style.css included again (0.6.0 layout: wide two-column view, Row/Grid)

### 0.6.1 — 2026-11-30 — Fix updates not arriving
- sw.js was empty in 0.5.0 and 0.6.0, so the old service worker kept serving cached files (old version, Photos/Files toggle still on desktop) — restored
- Service worker now loads app files network-first (cache only offline), takes over immediately, and the app reloads once after an update (or shows a hint while photos are open)

### 0.6.0 — 2026-11-30 — Wide layout, filters in sliders, folders
- Filters now put their values into the sliders (like Auto); only B&W, sepia, toning and LUTs stay as the filter look; your own slider values are kept when switching filters or auto profiles
- Auto profiles are calmer: less brightening, smaller colour boosts
- Wide layout in fullscreen / wide windows: photo + info box left; photo row, toolbar, tabs and export right; no pin button there
- Photo row: Row / Grid view, resizable grid height, tile size with Ctrl + wheel or pinch
- Desktop: no Photos/Files toggle; folders can be dragged in (incl. subfolders)
- Hint for the JPG75 button (75 % quality, JPG)

### 0.5.0 — 2026-11-29 — Settings files, LUTs, presets
- Preview stays sharp while dragging a scale (optional fast mode in Settings)
- Auto section can be folded (open by default, remembered)
- Hint under the scale explains what each adjustment does
- Export options "Include settings files (.xmp)" and "Include originals" (both off by default); ZIPs with originals load back as a project with all edits and marks
- Load profile (.xmp) in the Adjust tab — Say Cheese settings exactly, Lightroom/Camera Raw presets approximately
- Filters: import .cube LUTs and .xmp presets, export the current look as .cube or .xmp preset
- "Crop original" toggle: compare against the original rotated & cropped like the edit

### 0.4.0 — 2026-11-29 — Marks, loading progress, back button
- Photo row: tap = edit, double-tap = compare (VS); ✎ button removed
- Blue dot on edited photos; long press (or 🧀 button) to mark "Needs cheese" (clears itself after the next edit) or "Pleased me" (green, stays)
- Export option "Pleased" for photos marked "Pleased me"
- Progress bar with Cancel while unpacking/loading; thumbnails appear one by one
- Adaptive loading: portion size and pauses adjust to the device's speed (3–25 photos, 10–150 ms)
- Sessions are saved right after loading, during long loads and when the app goes to the background — fixes sessions missing after loading (especially ZIPs)
- Back button: editor → start screen; on the start screen press twice to close; closes open dialogs

### 0.3.0 — 2026-11-29 — Auto profiles
- 14 auto profiles in the Adjust tab: Auto, Sunny, Cloudy, Indoor, Indoor + Lamp, Food, Portrait, Night, Backlight, Sunset, Nature, Snow & Beach, City, Document
- Each photo is analysed (brightness, clipping, colour cast, colourfulness, skin tones); the profile sets the normal sliders, small deviations are left alone
- Suggested profile (✦) from camera data + analysis, tap the hint to apply
- Auto strength scale (0–150 %), keeps your own slider tweaks
- Apply to all photos — each one analysed individually
- Save own auto profiles (profile + your corrections), default names "Cheese 01", "Cheese 02", …
- Paste can re-analyse the auto profile for each photo
- Own filters also get "Cheese ##" as default name

### 0.2.0 — 2026-11-29 — Zoom, metadata editor, ZIP import
- Zoom 1×–8× with pinch, mouse wheel or double-tap; pan with one finger/mouse; button to jump back to full view
- Sharp detail when zoomed: the visible part is rendered from the full-resolution original
- Holding the photo while zoomed shows original/compare at the same zoom and position, movable too
- Metadata editor (double-tap the info box): all common fields incl. GPS, date, copyright; save, save for all photos, remove, back to original; undoable, written into exported JPGs
- Load ZIP files with photos (picker, drag & drop, share target)
- Files mode no longer uses `*/*` — fixes the microphone permission prompt on Android
- Export moved from a tab to an expandable Export button below the tools
- File names for unnamed photos and ZIPs: `PleasedCheese_YYYYMMDD-hhmmss`

### 0.1.0 — 2026-11-29 — First version
- Load photos via picker (Photos/Files toggle), drag & drop or Android share
- Adjust: exposure, contrast, highlights, shadows, saturation, vibrance, temperature, tint, fade, sharpness, vignette — all on infinity scales
- 11 filters with strength, own filters can be saved and deleted
- Crop with aspect ratios, straighten with auto-zoom, rotate 90°, flip
- Hold the photo to see the original or a photo marked for comparing in the photo row
- Copy/paste edits to one, all others or all photos
- Undo/redo (30 steps, adjustable)
- Camera info box (camera, exposure data, date, GPS, …)
- Export as JPG/PNG/WebP, "JPG75 is Enough" button, ZIP for several photos, metadata incl. location kept in JPG
- Naming: original name kept, numeric/missing names → `PleasedCheese_YYYY-MM-DD_hh-mm-ss`
- Last 3 sessions saved automatically and restorable
- Pin the photo while scrolling, fullscreen, dark/light mode, settings, PWA/offline
