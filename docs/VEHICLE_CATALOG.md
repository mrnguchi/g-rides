# Vehicle catalogue selection

## Sources and naming

`catalog/vehicles.json` is the source of truth imported from **Vehicle Catalog** in `g_rides_cameroon_vehicle_catalog.xlsx` (677 models, 58 brands), plus the owner-supplied Lexus RX 400h asset entry (678 models total). Each imported row retains its spreadsheet row, source URL, year-data status and notes. The RX 400h entry records the existing image's 2005–2011 filename range separately from spreadsheet provenance. The original workbook is unchanged.

Brand and model labels come from the workbook. IDs are stable lowercase slugs separated by `--` (for example `mercedes-benz--glk-class`). Do not change IDs for cosmetic label corrections. Legacy `Benz`/`Mercedes` and `GLK`/`GLE` aliases are normalised during explicit legacy form selection; no broad substring-based vehicle matching is used.

Years are separate numeric values. A filename such as `glk 2010 - 2015.png` defines inclusive image coverage for 2010, 2011, 2012, 2013, 2014 and 2015. En/em dashes are equivalent in legacy range labels. A numeric model such as Peugeot **2008** remains intact.

The workbook's year intervals are provider catalogue availability, not independently verified production history. They may contain production gaps or questionable dates. The selector follows the supplied catalogue; production verification is a separate curation task. Do not use these intervals as image-generation boundaries.

## Add and edit

- Searchable brand → model → year selection in owner onboarding, fleet edit and owner garage edit.
- Changing brand clears model/year; changing model clears year. Owners cannot save a partial or out-of-range catalogue selection.
- The card preview resolves a dedicated local image using model ID plus exact year coverage. No nearest-year matching.
- Owner photos remain in `ownerPhotos` and populate the gallery. They never replace a mapped catalogue card image.
- Missing/ambiguous system images show the neutral vehicle placeholder.
- Existing unidentified listings remain readable. Owners select their catalogue identity when editing them.

## Image maintenance

`catalog/vehicle-images.json` records current paths, previous paths, canonical IDs, inclusive years and mapping status. All ten asset filenames are canonical and their mobile imports are updated. Consistent filenames and every missing catalogue interval are in [VEHICLE_IMAGE_COVERAGE.md](VEHICLE_IMAGE_COVERAGE.md).

Eight mappings currently use the supplied filenames' explicit years, including the Lexus RX 400h. Choose **Lexus → RX 400h → 2005** to use that dedicated image; generic RX and other trims remain separate. Two assets are held for review: undated Toyota 4Runner and Mercedes-AMG GLE coupe (generic GLE-Class selection does not identify body style). Confirm generation, body style and facelift boundaries before extending any mapping. A visual resemblance alone does not establish model-year compatibility.

After updating either JSON source, run from the repository root:

```powershell
node scripts/sync-vehicle-catalog.cjs
```

This regenerates both platform catalogues, static Metro image imports, and the image coverage document. It rejects duplicate IDs, invalid year intervals, missing files and overlapping active image mappings.

## Backend

Migration `20261021000100_vehicle_catalog_identity` adds nullable `catalog_model_id` and `model_year` to `rental_listings`. Existing rows are not guessed or backfilled. New API listings require a valid catalogue model/year; edits validate the pair and derive the title on the server. Older clients that omit the pair preserve an existing identity and canonical title. Both values are copied into rental request snapshots so later edits do not change a customer's booked vehicle identity.

The mobile API adapter resolves these IDs to bundled images for both listings and request snapshots. Image asset numbers are never stored in the database.

## Onboarding persistence

Owner workspace Add vehicle now saves the vehicle and upload state to the backend and uploads photos/documents to authenticated Cloudinary storage. The fleet reloads these submissions after restart and supports continuing incomplete uploads. See [VEHICLE_ONBOARDING.md](VEHICLE_ONBOARDING.md) for the API, access controls and verification boundary. Review approval and conversion to a rentable listing are separate from submitting a vehicle for verification.
