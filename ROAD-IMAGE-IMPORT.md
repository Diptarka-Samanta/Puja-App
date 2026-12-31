# Admin road editing and image import

## Pencil, eraser and hand
Open Toolbox → Road Editor, select a published road. Pencil: tap on the line to add a control circle; drag from one circle/end to the adjacent circle/end to redraw only that span. Hand/Bend: pull between two circles for a gentle curve. Eraser: tap or swipe over small circles, leaving the line unchanged. Endpoints are slightly larger and can be moved with Move ends. Undo last edit, or use Pan/details to save; previous road versions are retained. Geometry/access changes need separate verification. Existing community roads are never deleted by these tools.

Admin-only Filter → All Spots toggles place-marker visibility locally, without changing any database records. Toggle again to restore. Ordinary users retain the normal filter behavior.

## Upload Map Image (experimental computer vision)
1. Use an original survey/map or a map whose license or permission explicitly allows digitization and redistribution. Do not copy proprietary map data unless permitted by the provider. Enter the source/license and check the permission box.
2. Choose a clean, flat, top-down PNG, JPG or WebP. Crop out surrounding interface. Use a map with consistent, distinct road colors. Pixel processing happens locally in the browser; the uploaded image is not stored or sent to an AI service.
3. Click a representative road color. Match point 1: click a recognizable image landmark, then exactly the same point on the live map. Repeat for point 2, preferably a distant landmark. Use a north-up/flat map; the calibration supports rotation and uniform scale, not perspective or distortions.
4. Detect road previews. The algorithm thresholds the sampled color, thins the raster to centerlines, traces connected sections and simplifies polylines. Change the color/tolerance if necessary. It is experimental, not a trained satellite-imagery recognition system.
5. Select the gold road section. Review alignment against independent ground knowledge; check intersections, duplicates, road access and direction. Cyan sections are preview-only. Enter the road details and publish individually. Imported road geometry and source are stored publicly as unverified; the image is not. Existing roads are unchanged. Open Road Editor to adjust or verify after inspecting.
6. Before publishing from the importer, deploy the complete updated firestore.pandals.rules to the existing Firestore project used for community roads. No Supabase migration or bulk import is needed. Existing road records and current contributor lease rules are preserved.

There is no guarantee of complete detection, correct junctions, access or accurate georeferencing; do not use unverified detections for navigation.
