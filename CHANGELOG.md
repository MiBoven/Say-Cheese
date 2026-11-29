# Changelog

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
