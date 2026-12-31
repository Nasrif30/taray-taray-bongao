# TARAY TARAY BOMBA • Geographic sources

## OpenStreetMap and ODbL 1.0

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The OSM data and the adapted database including map.json and area.geojson are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). You may use, share and adapt that database subject to attribution, share-alike and the other license conditions. Keep the attribution and access to the database with redistributed public builds. The game code, sound, illustrations and third-party software have separate rights.

These are dated responses from the [OSM API](https://wiki.openstreetmap.org/wiki/API_v0.6) in WGS84 (EPSG 4326). Gzip files contain original XML. No runtime map service or token is used.

| Local download | Source | Retrieved UTC |
| --- | --- | --- |
| [town.osm.gz](./town.osm.gz) | [Bounded XML map](https://api.openstreetmap.org/api/0.6/map?bbox=119.730,4.995,119.792,5.047) | 2026-12-31 14:40:49 |
| [municipality.osm.gz](./municipality.osm.gz) | [Municipality 3811043](https://api.openstreetmap.org/api/0.6/relation/3811043/full) | 2026-12-31 14:40:39 |
| [island.osm.gz](./island.osm.gz) | [Island 10138553](https://api.openstreetmap.org/api/0.6/relation/10138553/full) | 2026-12-31 14:40:42 |

In a source checkout these downloads and the following outputs are in `public/`. In a deployed site they sit beside this file. Download the [derived database](./map.json), [polygon collection](./area.geojson), [terrain triangles](./land.bin), [build script](./build.py) or [overview](./overview.png). Use the cached inputs for repeat builds. The primary Overpass request failed, and the alternative endpoint reported overload. No Google data was used to construct the map. Google Earth was opened for general orientation only.

Municipal extent is 119.6007989–119.9197107 E, 4.9045414–5.2981315 N. The selected rectangle is 119.731–119.787 E, 5.001–5.044 N within that boundary. It contains Bongao Island and parts of adjoining land. The connected motor-road component nearest the town seed has 251 ways, 2,590 links and 2,507 nodes. The clip includes 6,615 simple building polygons, 42 named features, three road bridges and four land outlines. See MAP_VALIDATION.md for exclusions and checks.

## Terrain

[SRTM data courtesy of the U.S. Geological Survey](https://www.usgs.gov/centers/eros/science/usgs-eros-archive-digital-elevation-shuttle-radar-topography-mission-srtm-1), via [Mapzen / AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/). [Skadi N05E119](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N05/N05E119.hgt.gz) retrieved 2026-12-31 14:38:16 UTC. Original is in gis/N05E119.hgt.gz. The 3,601 × 3,601 signed big-endian HGT grid is spaced one arc-second (about 31 m here). The product combines elevation sources. See [Mapzen's attribution and terms](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) for the USGS public-domain SRTM, GMTED2010, and other source acknowledgments, including marine data. We do not use bathymetry for the playable sea.

No missing samples detected within the AOI. The 24 m rendering grid is bilinearly resampled, with a 5 m lowland adjustment, smoothing and grade limiting near roads. A 0.6 m land floor keeps the shore above sea level. This changes elevations, particularly the lowlands and bridge approaches. Height values are game geometry, unsuitable for navigation or surveying.

## Rebuilding

Run `python -m pip install -r gis/requirements.txt` and `npm run map` from the source checkout. The script reads the three gzipped OSM XML inputs from public and elevation from gis. It writes map.json, area.geojson, land.bin and overview.png. These are the only GIS outputs needed for a static build. Rerun `npm run test` and `npm run build` after updates. Retain original inputs separately when importing a revised snapshot.
