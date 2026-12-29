# Say Cheese

*For someone you like to please*

A privacy-friendly photo editor that runs entirely in your browser. Adjust light and color, apply filters, crop and straighten, copy your edits to other photos and save them all at once — no photo ever leaves your device.

**Live at:** [cheese.michels.world](https://cheese.michels.world)

## Features

### Loading photos
- Tap to choose photos, or drag & drop any image files onto the page (also while editing)
- **Paste images** with Ctrl+V / Cmd+V (also while editing): screenshots, pictures copied on a website, or files copied in the file manager. If you copied edits last, Ctrl+V pastes those instead. On phones: "Paste image from clipboard" on the start screen, or "Add image from clipboard instead" in the Paste dialog. Copied files keep their name, pictures from a website get the name from their address when it contains one, others (e.g. screenshots) become `Pasted_YYYYMMDD-hhmmss`
- **ZIP files** with photos can be loaded too (picker, drag & drop, share) — folders inside are flattened, other files skipped. ZIPs of several GB, ZIP64 and Deflate64 (what Windows Explorer uses in large ZIPs) work
- **Desktop** (mouse): no Photos/Files toggle — the picker accepts photos, ZIPs and `.xmp` files directly; you can also **drag whole folders** (incl. subfolders) onto the page
- **Photos / Files** toggle (phones): the photo picker is fast, but on Android it hides the real file name and strips GPS; the file browser keeps the name. The Files mode only accepts images and ZIPs (no `*/*`), so Android no longer offers audio recording / asks for the microphone
- **Keeping GPS on Android:** a website cannot request `ACCESS_MEDIA_LOCATION` (that's a permission for installed Android apps). Use **Files** and browse via *Internal storage → DCIM → Camera* (not "Images"/"Recent"), turn off "Remove location data" when sharing from the Samsung gallery, or load the photos as a ZIP
- Share photos (or a ZIP) from the Android gallery straight to the installed app (Web Share Target)
- Supported: JPG, PNG, WebP, AVIF, GIF, BMP — and HEIC where the browser can decode it (Safari)
- **Progress bar** while unpacking/loading ("Loading 12 of 80…") with **Cancel** (photos loaded so far are kept); thumbnails appear one by one and you can start editing the first photo right away
- Loading runs in portions with short pauses so the phone isn't overloaded — the app measures how long each photo takes and adapts automatically (3–25 photos per portion, 10–150 ms pause)

### Editing
- **Adjust**: Exposure, Contrast, Highlights, Shadows, Saturation, Vibrance, Temperature, Tint, Fade, Sharpness, Vignette
- All values are set with an **infinity scale** (swipe left/right like in Samsung's editor); tap the tool name or double-tap the scale to reset it; mouse wheel works on desktop
- A short **hint under the scale** explains what the current tool does (e.g. Highlights: changes only the bright areas). **Saturation** changes all colours evenly, **Vibrance** is the smart version that boosts dull colours most and spares skin tones
- The preview stays **sharp while dragging** (full preview resolution). On slow phones you can switch on "Fast preview while dragging" in Settings
- **Load profile (.xmp)**: applies the values of a settings file to the current photo — a Say Cheese `.xmp` exactly, a Lightroom/Camera Raw preset approximately
- Tools that are in use show their **value on the button** (e.g. `Shadows +13`), so you see at a glance what has been changed
- **Filters put their values into the sliders** (like Auto): choosing "Warm" shows Temperature +25 and Vibrance +10 in the Adjust tab; the strength scale scales that part. Only what has no slider — black & white, sepia, colour toning of shadows/highlights and imported LUTs — stays as the filter's "look". Switching filters removes the old filter's part; **your own slider values always stay** (sliders = your values + filter + auto)
- **Looks tab — Filters**: Vivid, Punch, Warm, Golden, Cool, Matte, Vintage, Cinema, Mono, Noir, Sepia — each with a strength scale; previews show your photo with your adjustments
- **Looks tab — Effects** on the whole photo: **Blur**, **Mosaic**, **Grain** (film grain, strongest in the mid-tones) — each with a scale, the value shows on its button — and **Negative** (on/off). Sizes are relative to the photo, so preview, zoom and export look the same. For only parts of the photo use the brushes in the Touch tab
- **Own filters**: "Save current look as filter" stores the current light/color/filter look (marked with ★, name pre-filled as `Cheese 01`, `Cheese 02`, …); they stay in this browser and can be deleted again
- **Crop**: free or a fixed format, drag corners/edges/the whole box, straighten (±45°, auto-zooms so no empty corners), rotate 90°, flip horizontally/vertically
  - Main formats: Free, Original, 1:1, 5:4, 3:2, 4:3, 16:9 (widescreen), 21:9 (ultra-wide), DIN A
  - **More formats**: photo prints with their size in cm (9 × 13, 10 × 15, 13 × 18, 15 × 20, 20 × 25, 20 × 30, 30 × 40, 30 × 45), DIN A6–A3 with cm, 2:1, 2.39:1 Cinema, 32:9 Super-Wide
  - **⇄ Landscape / ⇅ Portrait** switches all formats (16:9 ↔ 9:16); a chosen format turns with it. It starts with the orientation of the photo
- **Undo / Redo per photo**: every photo has its own history (30 steps by default) plus a limit for all photos together (1000 by default, oldest steps go first) — both in Settings; Ctrl+Z / Ctrl+Y on desktop
- **Group actions** (paste to several photos, Suggested on all selected, metadata for all) are one step: undoing it on any of these photos takes it back on all of them — later edits on the other photos stay. A message says what was undone and on how many photos (e.g. "Paste undone on 4 photos")

### Touch tab (Magic Eraser, Blur and Mosaic brushes)
All brush tools are in one tab, they share the **brush size** (4–150 px on screen, Alt + mouse wheel on desktop). **Gestures**: one finger paints, two fingers zoom/move. Mouse: left button paints, right button or Space + drag moves, wheel zooms. Zoom in for precision.

- **✦ Magic Eraser**: **tap** a spot or **paint** over something to remove it — the area is filled from its surroundings (patch-based "content-aware fill": it searches matching pieces of texture nearby and stitches them in, with a gentle brightness match and a softened seam). Best for small things on a calm background: spots, dust, blemishes, a cable in the sky, a post in a meadow. Large objects or people get smeary. The painted area shows in red until the result is ready; filling runs in a background worker
- **◌ Blur brush**: paint over what should be soft or unrecognisable — a busy background, faces, number plates
- **▦ Mosaic brush**: paint over faces, names or number plates to pixelate them
- For Blur and Mosaic: **Softness** (0–100 %) makes the edge of the brush fade into the photo instead of a hard cut; **Strength** applies to all blur (or mosaic) areas of this photo and can be changed later. Painted areas show in blue while painting
- **Non-destructive**: only the strokes are stored (with undo, sessions and `.xmp`), placed on the photo itself — they turn and crop with it. Export recomputes everything at full resolution. Holding the photo shows the original
- Painted areas are **not copied** with copy/paste (they belong to spots of one photo). "Remove all … on this photo" clears the areas of the selected tool

### Zoom
- **Pinch** with two fingers or use the **mouse wheel** to zoom (1× – 8×), drag with one finger or the mouse to move around
- **Double-tap / double-click** zooms in 2× at that point
- The **"2.9× ⤢" button** (bottom right) jumps back to the full view; zooming out stops at 1×
- From 2× on, the visible part is re-rendered from the **full-resolution original** shortly after you stop moving, so you see real detail
- Holding the photo while zoomed shows the original/compare photo at the same zoom and position, and it can be moved too
- Zoom is reset in the Crop tab

### Scopes & white balance (Adjust tab)
Ideas taken from Lightroom/Camera Raw, Photoshop and DaVinci Resolve:
- **Scopes** (foldable, remembered): **Histogram** (red/green/blue + brightness, corner triangles light up on clipping) — **drag in it** like in Lightroom: left third = Shadows, middle = Exposure, right third = Highlights; **Waveform** (brightness across the photo); **RGB Parade** (red, green, blue side by side — equal heights on neutral areas = no colour cast); **Vectorscope** (hue and saturation, with the skin-tone line and colour targets) — also **drag in it**: inside the inner circle the colours move with your finger (towards yellow / blue = Temperature, towards magenta / green = Tint), in the outer ring outwards = more colour, inwards = less (Vibrance or Saturation, switch below the scope; Shift takes the other one). Skin tones are drawn peach, a dot marks their middle, and a line at the bottom says whether it lies on the skin-tone line or how many degrees it is too red / magenta or too yellow / green
- **White balance picker** (like Lightroom's eyedropper): touch the photo and slide to something that should be white or grey — a **loupe** above your finger (beside the mouse pointer) shows the spot magnified with the measured square; let go to pick. Temperature and Tint are set so that spot becomes neutral. The loupe's border turns red outside the photo
- **Clipping warning** (button on the photo): pure white areas (no detail left) red, pure black areas blue; areas where one colour channel is maxed out light red

### Auto profiles
At the top of the **Adjust** tab — the section can be folded (open by default, the app remembers your choice). Each photo is **analysed** and the chosen profile **sets the normal sliders** — you see what it did and can fine-tune or undo it.

**Smart Auto** (since 0.11.0) works like a careful photographer, step by step:
1. **White balance** from bright near-grey areas, only partly, so the light keeps its character. A blue sky is never warmed away, and lots of grass doesn't count as a green cast
2. **Golden light / sunset** is recognised (warm bright sky, or evening/morning time from the camera data) — then the warmth is **kept and boosted** (warmer, a bit more colour and contrast, the sun stays bright) instead of being corrected
3. **Exposure**: faces first (skin brightness, measured after removing the colour cast), otherwise the mid-tones. Dark silhouettes against a bright sky stay dark, underexposed photos are lifted more, sunny sky photos stay bright. Bright spots on skin are protected
4. **Highlights** only where larger areas burn out — gently, so a bright sky stays bright. **Shadows** lift crushed dark areas and faces in the shade
5. **Contrast** for flat photos, and to balance pulled highlights/lifted shadows so no grey veil appears
6. **Colour**: dull photos get a little more, very colourful ones are tamed, a blue sky a little bluer, skin is protected from turning red
7. **Sharpening** depends on noise: less at high ISO
8. Finally the result is **checked on a small copy**: if skin or larger areas would burn out, exposure is reduced

All other profiles use the same analysis and only add their own character:

| Profile | Character |
|---|---|
| Auto | Smart Auto as described above, a little warmer (+10) and more colourful; a slight warm cast is kept, only a clear one (lamp light) is partly corrected |
| Sunny | keeps highlights, a touch of warmth, crisp |
| Cloudy | warmer, more contrast and colour |
| Indoor | stronger white balance, lifts shadows |
| Indoor + Lamp | removes most of the yellow lamp cast but keeps it cosy |
| Food | brighter, warmer, juicier colours, light vignette |
| Portrait | gentle on skin tones, softer contrast, little sharpening |
| Night | stays dark, protects lights, hardly sharpens (noise) |
| Backlight | strong shadow lift + highlight recovery |
| Sunset | always treats the light as golden: keeps and boosts the warmth |
| Nature | richer greens, crisp |
| Snow & Beach | keeps bright scenes bright, neutral white |
| City | punchy contrast and detail, neutral colours |
| Document | bright white paper, high contrast, desaturated |

- Tuned on real photos with very different light (sunset, backlight, shade, blue sky, underexposed evening): good photos are left (almost) alone
- **Suggestion (✦)**: camera data (flash, ISO, shutter speed, time of day) and the analysis mark a fitting profile; tap the hint to apply it. Nothing is applied automatically
- **Auto strength** (0–150 %) scales only the profile's part — your own slider tweaks stay
- **✦ Suggested on all selected** (shown while several photos are selected): every selected photo gets **its own suggested profile** and is analysed on its own. A progress bar shows how far it is; **Cancel** takes back everything, also the photos already done. One undo step for all photos. It runs in small portions (about 10 ms per photo), so the app stays responsive even with hundreds of photos
- **Save as auto profile** (name pre-filled as `Cheese 01`, `Cheese 02`, …): stores the profile **plus your corrections**; on other photos it analyses again and adds your corrections on top. Own profiles are marked ★ and can be deleted
- **Paste** offers "Auto profile (re-analysed for each photo)"
- Filters stay on top: e.g. with Sepia, the profile still corrects brightness and contrast underneath the look
- "Reset all adjustments" also removes the auto profile

### Photo row & comparing
- The **file name** of the current photo and its position (e.g. `3 / 40`) are shown next to the Row/Grid switch
- **Row / Grid** switch above the photo row: Row scrolls sideways, Grid shows tiles you scroll down — its height can be dragged with the handle below it
- **Tile size**: Ctrl + mouse wheel on the row (desktop) or pinch with two fingers
- **Sort** (menu next to Row/Grid): As loaded · Date ↑/↓ (date taken, else the file's date) · Name A–Z / Z–A (numbers count as numbers). Remembered; new photos are sorted in; saving and the ZIP follow this order
- **Arrow keys** (desktop): ← / → previous / next photo; in the Grid also ↑ / ↓ to the photo above / below (not while selecting several)
- The **mouse wheel scrolls sideways** in the photo row (Row view), the Auto chips, the adjustment chips, the filters and the aspect ratios
- These side lists (not the photo row) have **no scrollbar**: a fast-forward arrow on each side jumps to the other end; it is only shown while a chip on that side is at least half out of view
- Scrolling lists **bounce a little at their ends**; the page does not scroll on when a list has reached its end
- **Tap** a photo in the row to edit it
- **Compare (VS)** in the photo menu marks a photo for comparing (yellow, "VS") — holding the main photo then shows that photo instead of the original; choose it again to unmark
- **Press and hold the main photo** to see the original (or the VS photo) — the scopes then show it too, and Adjust shows its values in yellow (all 0 for the original)
- **Crop original** (button bottom-left on the photo): when on, the original is shown rotated, straightened and cropped like your edit, so you only compare the colours; when off, the full original is shown. The setting is remembered
- **Blue dot** = photo has been edited
- **Double-tap / double-click** a photo in the row (or the 🧀 button in the toolbar) opens the **photo menu**: Edit this photo, Compare (VS), the marks below, Remove photo:
  - 🧀 **Needs cheese** — a reminder to come back to it; disappears automatically after your next edit of that photo
  - ✓ **Pleased me** (green) — stays; these photos can be exported on their own
- Space bar works as "hold" on desktop

### Batch editing
- **Select several photos**: long press a photo in the row (phone) or **Ctrl+click** it (desktop). That photo and the one you are editing get selected; then tap (or Ctrl+click) more photos to add or remove them
  - Two small buttons appear next to the row: the **circle with the number** of selected photos selects all (a circle with a tick when all are selected: tap to keep only the photo you see), and **Done** (or Esc) ends selecting
  - Everything you change in **Adjust** and **Looks** (sliders, Auto, Reset, white balance picker, .xmp profiles, looks and their strength, effects) goes to all selected photos at once, as one undo step; Auto still analyses each photo on its own
  - **Remove** removes all selected photos; Paste offers "Selected" as a target
  - Crop and Touch only change the photo you see
- **Copy** the edits of a photo, then **Paste** them — choose what to paste and where (this photo, all others, all):
  - **Adjust values only** (default): exactly the numbers on the Adjust sliders, nothing else — the target keeps its look, effects and crop; an Auto profile of the target is dropped (its values are replaced)
  - or in parts: Light & color, Auto profile, Filter & effects, Crop & rotation
- A paste to several photos is a single undo step

### Filter files (.cube / .xmp)
In the **Looks** tab:
- **Import filter (.cube / .xmp)**: `.cube` 3D LUTs (sizes 2–65, e.g. from DaVinci Resolve, Photoshop, Affinity, many LUT packs) and Lightroom/Camera Raw presets (`.xmp`) become own filters (★) with a strength scale. 1D LUTs aren't supported
- **Export look as .cube**: the current light/colour/filter look as a 33³ LUT — sharpness and vignette can't be part of a LUT
- **Export look as .xmp**: a Lightroom/Camera Raw preset (group "Say Cheese") with the approximate values; LUT filters can only be exported as `.cube`
- Imported LUTs are stored in the browser (localStorage); very many large LUTs can fill it — the app warns you

### Info box & metadata editor
Under the photo: camera, aperture, shutter speed, ISO, focal length, date, size — tap **more** for lens, flash, white balance, exposure compensation, GPS position and file name (when the photo contains this data).

**Double-tap the info box** to open the metadata editor: all common fields are listed, also empty ones — camera make/model, lens, date taken, aperture, shutter speed, ISO, focal length (+35 mm), exposure compensation, flash, white balance, GPS location, altitude, description, artist, copyright, software. Each field has an edit button with **Save**, **Save for all photos**, **Remove** and **Back to original**. GPS is entered as `lat, lon` in decimal degrees (e.g. copied from a map app). Edits are undoable, saved with the session and only written into exported JPGs — the original file is never changed. When metadata was edited, the EXIF block is rebuilt from the standard tags (the manufacturer's MakerNote and the embedded thumbnail are left out, as their internal offsets can't be moved safely); without edits the original block is kept as before. An edited "Date taken" is also used for `PleasedCheese_…` file names.

### Export
- The **Export** button below the tools opens the export area (closed by default)
- **This photo**, **All** or **Pleased** (only shown when photos are marked "Pleased me"), as **JPG** (default), PNG or WebP, quality on an infinity scale (default 92 %)
- **Include settings files (.xmp)** (off by default): adds a `.xmp` file per photo with the same name (`IMG_001.jpg` + `IMG_001.xmp`). It contains the values twice — in Lightroom/Camera Raw form (`crs:` — exposure, contrast, highlights, shadows, temperature, tint, saturation, vibrance, sharpness, vignette, fade as tone curve, B&W/toning, crop when not rotated/flipped), readable by other tools **approximately**, and the exact Say Cheese edits
- **Include originals** (off by default): adds the untouched originals in an `originals/` folder. Loading such a ZIP later restores the **originals with all edits and marks** — like a project you can continue or reset. Without originals, the settings are shown as info on the matching photo (an edited JPG can't be turned back into the original)
- With either option ticked, the export is always a ZIP
- **JPG75 is Enough** button: saves as JPG with 75 % quality in one tap (shown as a hint under the button and on mouse-over)
- Several photos are bundled into one ZIP: `PleasedCheese_YYYYMMDD-hhmmss.zip` (or separate files, see Settings)
- **Speed**: each photo is made completely in a Web Worker, several at once on all processor cores. **Use the graphics card when saving** (Settings; on by default on computers, off on phones) computes light & colour with WebGL2 — about twice as fast on computers with few cores, at most 2 of 255 steps different from the processor; if it fails, the processor takes over. Photos with Magic Eraser strokes or effects are made on the main thread
- **Prepare in the background** (off by default; switch in the export area on computers, in Settings everywhere): photos you leave alone for 1.5 s are already made in the current export format and quality, so saving only packs them. The switch shows how many are ready. It uses the processor while you work and keeps the finished files in memory (about 1–2 GB for 300 photos); on phones Settings points this out
- File names: the original name is kept (with the new extension). Photos without a real name — e.g. the numeric names Android's photo picker hands out (`1000034567.jpg`) — become `PleasedCheese_YYYYMMDD-hhmmss`, using the capture time (or the current time if unknown). Duplicates get `_2`, `_3`, …
- Metadata (date, camera data, **GPS location**) is kept in JPG files; orientation is reset because the pixels are already upright, and the old embedded thumbnail is removed

### Sessions
- Going back to the start screen **keeps the photos loaded** until the tab is closed or another session is opened — "Recent sessions" marks it as **Open in this tab** and opens it instantly. A session open in another tab is marked **Open in another tab** (opening it twice asks first, as both tabs could overwrite each other)
- Adding new photos on the start screen starts a new session (the loaded one stays saved)
- The last **3 sessions** (original photos + all edits + marks) are saved automatically — right after loading, during long loads, and whenever the app goes to the background or is closed in this browser and can be restored or deleted from "Recent sessions" on the start screen; the number is adjustable (0 = off)

### Wide layout
In fullscreen with a wide screen (e.g. 16:9) — or in any wide browser window from 1000 px — the editor uses two columns: **left** the photo, **right** from the top: info box, photo row, toolbar (without the pin button, not needed there), tabs and Export. The **border between the columns can be dragged** (remembered; double-click resets it).

### Back button
- In the editor, **Back** returns to the start screen (the session is saved)
- On the start screen, press **Back twice** within 2 seconds to close the app
- Back also closes an open dialog

### General
- **Pin** button keeps the photo visible at the top while you scroll through the tools
- Fullscreen toggle, dark mode (default) / light mode, Settings, About
- Installable as an app (PWA) and works offline
- No libraries, no tracking, no uploads

## How it works

- Each photo is decoded with `createImageBitmap()` (EXIF orientation applied). For editing, a preview copy (1600 px by default) is used; only a few previews are kept in memory at once, so large batches stay light. A 200 px copy drives the thumbnails and filter previews.
- **Geometry** (90° rotation, flips, straighten with automatic cover-zoom, crop) is a single canvas transform; crop is stored in normalised coordinates, so the same edit works at preview and full resolution.
- **Pixel engine** (`processPixels`): white balance (temperature/tint) → a luminance tone curve built as a lookup table (exposure, shadows, highlights, contrast, fade) applied as a ratio to keep colors → saturation/vibrance → mono/sepia/split toning (filters) → vignette → a light unsharp mask. Filters are just recipes on top of these values, scaled by their strength.
- **Effects** run after the pixel engine: painted Blur/Mosaic areas (a mask drawn on the photo at up to 2048 px, softened with a box blur, then turned/cropped with the same geometry and blended), whole-photo Blur (3 box blurs ≈ Gaussian), Mosaic (blocks aligned to the whole picture, so the zoomed view matches), Negative and Grain (a fixed noise pattern tied to the picture, so it doesn't flicker). Radii and block sizes are a share of the picture's shorter side.
- While a scale is being dragged, the preview is calculated at half size for smooth feedback, then re-rendered sharp.
- **Multi-core**: the pixel work runs on a pool of web workers (up to 8, one less than the CPU's threads) — each takes a horizontal stripe of the photo (with one extra row for sharpening, and the stripe's position for the vignette), so the result is bit-identical to the single-thread version. Used for the preview, the zoom detail, comparing and export. Small images and devices with few cores stay on the main thread. Only one preview render runs at a time; changes made meanwhile are drawn right after, so the newest slider value always wins.
- Preview resolution (Settings): 1280 / 1600 (default) / 2048 px or **Original** — full size shows every detail without zooming in, but is slower and needs much more memory, so only 2 previews are kept instead of 4.
- On export, the original file is decoded again at full resolution and runs through the same pipeline. For JPG, the original EXIF (APP1) block is copied in with orientation set to 1, the stale thumbnail dropped and the pixel size updated.
- ZIP files are written by a small built-in ZIP writer (store method — JPGs are already compressed) and read by a built-in reader (stored + deflate via the browser's `DecompressionStream`).
- Zoom/pan is a CSS transform on the preview canvas; the sharp detail view decodes the original once (only for the current photo) and renders just the visible region through the same geometry + pixel pipeline (vignette is positioned relative to the whole photo).
- The metadata editor stores overrides per photo in its edits (`edits.meta`); on export a new APP1 block is serialised (IFD0, Exif IFD, GPS IFD) in the original byte order.
- Sessions use IndexedDB (`say-cheese`: `sessions` + `files`); settings, own filters and the copied edits use `localStorage`.
- LUT filters are applied with trilinear interpolation inside the pixel pipeline (after colour/toning, before vignette) and stored as 16-bit base64. `.cube` export renders a 33³ colour grid through the same pipeline.
- `.xmp` files are parsed with `DOMParser` (attributes and child elements, `rdf:Alt`/`rdf:Seq`); Say Cheese writes its exact edits as JSON in `cheese:Edits` (namespace `https://cheese.michels.world/ns/1.0/`) next to the `crs:` values.
- The service worker loads the app's files **network first** (so a new version shows up right away) and uses its cache only when offline; a new version takes over immediately and the app reloads once (or shows a hint while photos are open). It also receives shared photos (`POST /share-target/`), parks them in a cache and hands them to the app.

## Files

```
index.html               markup
style.css                styling
app.js                   app logic (engine, UI, export, sessions)
sw.js                    service worker (offline + share target)
site.webmanifest         PWA manifest incl. share_target
favicon.ico              16/32/48 px, at the root for crawlers
android-chrome-192x192.png / -512x512.png   install icons (root, used by the manifest)
icons/                   favicons, apple-touch-icon, logo, og-image (link preview)
```

## Browser support

Modern Chrome, Edge, Firefox and Safari. WebP export needs a browser that can encode WebP (not Safari — it falls back to PNG). HEIC opens only where the browser can decode it. Metadata is only kept in JPG output.
