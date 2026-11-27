# Toyota image batches

Two batches of 20 sourced from carimage.dev, processed with user-authorized scripted shadows.

- 40 new transparent PNGs, normalized to a 1024 × 640 canvas. Source previews are 600 px; normalization does not add source detail.
- Originals remain beside processed files as `--source.webp`.
- Canonical output: `toyota/<model>/toyota--<model>--<year>.png`.
- Shadows use a blurred, low-opacity ellipse under the tyres. Car pixels are preserved aside from resizing and the explicitly recorded horizontal flip.
- The 2015 Hilux faces right in the source and is flipped to face left. All other downloaded images face left.
- Acquisition manifests retain page URLs, original image URLs, download failures, output paths and flip decisions.
- 38 new images are enabled for single-year catalogue matching. Two 4Runner previews (2010 and 2020) are retained for review because their visible generation appears inconsistent with the source year labels. They are excluded from automatic matching.
- No new vehicles were created in the database in this image task.

Contact sheets:

- `docs/image-review/toyota-image-acquisition.png`
- `docs/image-review/toyota-image-acquisition-batch-02.png`

Models covered: Corolla, Camry, RAV4, Yaris, Highlander, Hilux, Land Cruiser, Avensis, Auris, Hiace and review-only 4Runner images. Prioritization used Cameroon market listings; this is not a ranked market-share list.

Sources:

- https://carimage.dev/cars/toyota
- https://motonamarket.com/en/toyota
- https://www.carcameroun.com/en/posts/2020-etude-marchee-automobile-d-occasion-en-cameroun

The provider describes its assets as rendered car imagery. Original image metadata credits Car Image API by Meter and links to https://carimage.dev/terms?ref=image-metadata#license. Acquisition records preserve provenance; downloading previews does not independently establish a production redistribution licence.

Reprocess with `node scripts/process-car-shadows.cjs <acquisition-manifest>`, then regenerate catalogue files with `node scripts/sync-vehicle-catalog.cjs`. Preserve review decisions in `catalog/vehicle-images.json`.
