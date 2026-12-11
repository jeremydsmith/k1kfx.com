# Propagation tools

How the path files in `../paths/` are made. The page itself only reads those JSON files.

1. **One contact in:** `contacts/<call>.json` gives both ends, the band, frequency, time and solar flux (F10.7). We use NOAA's 90-day mean, 110 for Nov–Dec 2026, because IRI is a typical-month model.
2. **Trace it:** `python hops.py contacts/tt1gd.json out/tt1gd-hops.json`
   - Needs Python 3.10+ and `pip install PyIRI shapely numpy` (tested with PyIRI 0.1.7).
   - `land.geojson` (Natural Earth 1:110m land) must sit next to `hops.py`.
   - Takes 1–4 minutes per contact.
3. **Publish it:** `node publish-path.js out/tt1gd-hops.json`. This writes `../paths/<CALL>-<time>.json` and updates `../paths/index.json`, which the page's dropdown reads.
   - It also adds plain place names, the continent and where the sun set.
   - A contact with no modeled path is published as a "mystery": it shows the rays that set off toward the far station.

`hops.py` started as the proof of concept from the planning kit. It has three K1KFX fixes:

- `land.geojson` is found on Windows too.
- A fan ray that neither lands nor escapes no longer crashes it.
- Each path is fine-tuned inside the scan step that is known to straddle the far station. Before, Madagascar, Fiji and other long, jumpy paths were thrown away.

Limits, kept honest: no magnetic field, the D layer is made up, it's a 2-D trace (no sideways tilts), and IRI is a typical month, not that day.
