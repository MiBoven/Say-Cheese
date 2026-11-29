# Say Cheese

*For someone you like to please*

A privacy-friendly photo editor that runs entirely in your browser. Adjust light and color, apply filters, crop and straighten, copy your edits to other photos and save them all at once — no photo ever leaves your device.

**Live at:** [cheese.michels.world](https://cheese.michels.world)

## Features

### Loading photos
- Tap to choose photos, or drag & drop any image files onto the page (also while editing)
- **Photos / Files** toggle: the photo picker is fast, but on Android it hides the real file name; the file browser keeps it
- Share photos from the Android gallery straight to the installed app (Web Share Target)
- Supported: JPG, PNG, WebP, AVIF, GIF, BMP — and HEIC where the browser can decode it (Safari)

### Editing
- **Adjust**: Exposure, Contrast, Highlights, Shadows, Saturation, Vibrance, Temperature, Tint, Fade, Sharpness, Vignette
- All values are set with an **infinity scale** (swipe left/right like in Samsung's editor); tap the tool name or double-tap the scale to reset it; mouse wheel works on desktop
- Tools that are in use show a dot in their chip
- **Filters**: Vivid, Punch, Warm, Golden, Cool, Matte, Vintage, Cinema, Mono, Noir, Sepia — each with a strength scale; previews show your photo with your adjustments
- **Own filters**: "Save current look as filter" stores the current light/color/filter look (marked with ★); they stay in this browser and can be deleted again
- **Crop**: free or fixed aspect ratio (Original, 1:1, 4:3, 3:4, 16:9, 9:16), drag corners/edges/the whole box, straighten (±45°, auto-zooms so no empty corners), rotate 90°, flip horizontally/vertically
- **Undo / Redo**: 30 steps by default (adjustable in Settings); Ctrl+Z / Ctrl+Y on desktop

### Comparing
- **Press and hold the photo** to see the original
- The photo row below the image: **tap** a photo to mark it for comparing (yellow, "VS") — holding the main photo then shows that photo instead of the original. Tap again to unmark
- **Double-tap** a photo in the row (or tap ✎ on the marked one) to edit it
- Space bar works as "hold" on desktop

### Batch editing
- **Copy** the edits of a photo, then **Paste** them — choose what to paste (Light & color, Filter, Crop & rotation — crop is off by default because every photo is different) and where (this photo, all others, all)
- A paste to several photos is a single undo step

### Info box
Under the photo: camera, aperture, shutter speed, ISO, focal length, date, size — tap **more** for lens, flash, white balance, exposure compensation, GPS position and file name (when the photo contains this data).

### Export
- **This photo** or **All photos**, as **JPG** (default), PNG or WebP, quality on an infinity scale (default 92 %)
- **JPG75 is Enough** button: saves as JPG with 75 % quality in one tap
- Several photos are bundled into one ZIP: `PleasedCheese_YYYYMMDD-hhmmss.zip` (or separate files, see Settings)
- File names: the original name is kept (with the new extension). Photos without a real name — e.g. the numeric names Android's photo picker hands out (`1000034567.jpg`) — become `PleasedCheese_YYYY-MM-DD_hh-mm-ss`, using the capture time (or the current time if unknown). Duplicates get `_2`, `_3`, …
- Metadata (date, camera data, **GPS location**) is kept in JPG files; orientation is reset because the pixels are already upright, and the old embedded thumbnail is removed

### Sessions
- The last **3 sessions** (original photos + all edits) are saved automatically in this browser and can be restored or deleted from "Recent sessions" on the start screen; the number is adjustable (0 = off)

### General
- **Pin** button keeps the photo visible at the top while you scroll through the tools
- Fullscreen toggle, dark mode (default) / light mode, Settings, About
- Installable as an app (PWA) and works offline
- No libraries, no tracking, no uploads

## How it works

- Each photo is decoded with `createImageBitmap()` (EXIF orientation applied). For editing, a preview copy (1600 px by default) is used; only a few previews are kept in memory at once, so large batches stay light. A 200 px copy drives the thumbnails and filter previews.
- **Geometry** (90° rotation, flips, straighten with automatic cover-zoom, crop) is a single canvas transform; crop is stored in normalised coordinates, so the same edit works at preview and full resolution.
- **Pixel engine** (`processPixels`): white balance (temperature/tint) → a luminance tone curve built as a lookup table (exposure, shadows, highlights, contrast, fade) applied as a ratio to keep colors → saturation/vibrance → mono/sepia/split toning (filters) → vignette → a light unsharp mask. Filters are just recipes on top of these values, scaled by their strength.
- While a scale is being dragged, the preview is calculated at half size for smooth feedback, then re-rendered sharp.
- On export, the original file is decoded again at full resolution and runs through the same pipeline. For JPG, the original EXIF (APP1) block is copied in with orientation set to 1, the stale thumbnail dropped and the pixel size updated.
- ZIP files are written by a small built-in ZIP writer (store method — JPGs are already compressed).
- Sessions use IndexedDB (`say-cheese`: `sessions` + `files`); settings, own filters and the copied edits use `localStorage`.
- The service worker caches the app for offline use and receives shared photos (`POST /share-target/`), parks them in a cache and hands them to the app.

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
