# Admin road editing and image import

## Pencil, eraser and hand
Open Toolbox → Road Editor, select a published road. Pencil: tap on the line to add a control circle; drag from one circle/end to the adjacent circle/end to redraw only that span. Hand/Bend: pull between two circles for a gentle curve. Eraser: tap or swipe over small circles, leaving the line unchanged. Endpoints are slightly larger and can be moved with Move ends. Undo last edit, or use Pan/details to save; previous road versions are retained. Geometry/access changes need separate verification. Existing community roads are never deleted by these tools.

Admin-only Filter → All Spots toggles place-marker visibility locally, without changing any database records. Toggle again to restore. Ordinary users retain the normal filter behavior.

## Upload Map Image (four-landmark automatic detection)
1. Use an original survey/map or a map whose license or permission explicitly allows digitization and redistribution. Do not copy proprietary map data unless permitted by the provider. Enter the source/license and check the permission box.
2. Upload a clean, flat, top-down PNG, JPG or WebP. Crop out surrounding interface. The image stays on your device.
3. Click a recognizable landmark near one outer corner in the uploaded image, then click the same location on the live map. Repeat for four corners, going clockwise or counterclockwise around the area in the same order on both maps. Choose far-apart landmarks; avoid crossing corners. Undo/reset if necessary. Numbered anchors and a boundary show the matched area.
4. Click Detect road previews. The algorithm automatically estimates a palette, filters out compact shapes, thins elongated connected strokes to centerlines, and transforms them using four-point projective alignment. It only examines the selected quadrilateral. No manual color sampling or tolerance adjustment is required. All proposed paths are visible before any save; very short sections may be preview-only.
5. Compare the paths on both maps. Gold is selected and green is preview only. Discard incorrect sections, or select a section, enter the road details and publish individually. Imported road geometry and source are stored publicly as unverified. Existing roads are unchanged. Open Road Editor to adjust or verify after inspecting.
6. If you previously deployed the image-import Firestore rules, no additional rules or Supabase updates are required for this version. Otherwise deploy the full current firestore.pandals.rules file.

The detector is local classical computer vision, not a trained satellite-image recognition model. It is designed for clean map diagrams with distinct road strokes. It may miss roads, mistake elongated objects for roads, or leave short gaps at junctions. Four-point calibration reduces alignment distortion, but cannot guarantee geographic accuracy. Do not use unverified detections for navigation.
