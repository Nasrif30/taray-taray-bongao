# Bongao map validation and coverage

## Extent and provenance

See [sources and licensing](MAP_SOURCES.md). The original [town XML](public/town.osm.gz) from 31 December 2026 14:40:49 UTC and two relation responses are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL 1.0. The [area collection](public/area.geojson) records the complete municipality, island and clip polygons in EPSG 4326. Mapzen / USGS terrain N05E119 was obtained at 14:38:16 UTC that day.

The clip spans 119.731–119.787 E, 5.001–5.044 N, about 6.21 × 4.76 km. The entire Bongao Island polygon lies within it, with partial coverage north of the channel. Only the connected component serving the town is playable. The outer municipality, including distant islands and much of Sanga-Sanga, is outside the game.

[Open the north-up overlay](public/overview.png). The broad navy strokes are projected source centerlines. Thin gold strokes independently traverse exported graph indices. Gray roads are separate components. The image also shows the AOI, shoreline, relief, public landmarks and a scale bar. Press M in the game to inspect the live graph. Drag to pan and zoom to reveal more labels.

## Processing and checks

Run `npm run map`, then `npm run test`. The latter reads the original OSM XML independently and uses the same road and height routines as the game.

| Check | Observed result |
| --- | --- |
| Source | 40,802 nodes, 7,423 ways and 29 relations in the bounded town XML, including non-road objects |
| Local projection | WGS84 local tangent-plane approximation about 119.7713 E, 5.029 N. X increases east by 110,893.81393 m/degree. Z increases south by 110,582.80851 m/degree. Y is up. No rotation. |
| Coordinate comparison | Maximum rounded XY displacement 0.00695 m against projected XML. Numerical forward/inverse error below 10⁻¹¹ degree. These measure conversion fidelity, not survey accuracy. |
| Playable network | 251 ways, 2,507 nodes and 2,590 segments, 59.024 km. All retained segments match adjacent source node IDs. 286 nodes belong to multiple retained ways. No intersections are created at visual crossings. |
| Direction | 20 tagged one-way ways. 2,507 of 2,507 nodes reachable both from and to the starting component with directed navigation. |
| Road attributes | 22 named ways including bridge-name fallbacks. 27 surfaces, 9 lane counts, 3 sidewalk tags, one junction tag and three bridge ways with layer 1. No numeric widths on retained highway ways. |
| Coastal land | 4 exterior rings. The Bongao Island relation had zero square metres missing from reconstructed land. Maximum sampled mesh displacement for all 2,553 coast vertices was 0.000159 m. |
| Elevation | 260 × 200 render samples at 24 m from a roughly 31 m source. Zero missing samples. 51,398 top triangles. Maximum vertex height discrepancy below 0.00004 m. The steepest sampled road grade was about 13%. |
| Buildings | 6,615 valid closed building ways. 17 with usable height or level tags. Defaults are stylized one or two storeys, approximately 3.25 m per floor. |
| Labels | 42 named point or polygon-center labels, including 11 places of worship. Names and source IDs are in map.json under places. |

## Sample routes

Distances use the exported directed graph from the nearest road node to the initial town seed. The separate approach column measures the straight-line distance between the feature point or polygon centroid and its nearest network node. A route ends on a road. No road is added to a building, pier or summit.

| Map feature | OSM identifier | Route | Approach |
| --- | --- | ---: | ---: |
| Bongao Public Market | way 497135625 | 307 m | 18 m |
| Bongao Municipal Hall | way 665039826 | 365 m | 28 m |
| Masjid Jamih | way 665039820 | 498 m | 15 m |
| Port Bongao Lighthouse | node 6224800953 | 765 m | 37 m |
| Bud Bongao | node 332019204 | 4,772 m | 458 m |
| Wet Market | way 497135607 | 4,746 m | 10 m |

## Gaps and approximation

* Routing follows shared OSM IDs. Way direction, roundabouts and access exclusions are respected when building routes. Turn restriction relations, conditional access, lane-level movements and time rules are outside this implementation. Manual arcade driving permits wrong-way movement.
* Motor paths exclude construction, walking routes and private/no access. 167 candidate nodes were outside the main component. Edges that cross the clip boundary are omitted at the last in-bounds source node. Building relations and courtyards are not reconstructed separately.
* Road defaults are 9 m secondary, 8 m tertiary, 6.5 m unclassified, 6.3 m residential, 6 m link, 4.8 m service and 4 m track. Junction caps, sidewalks, shoulders, railings, colors and markings are procedural. Roads are sampled in pieces up to 3 m at a nominal 13.5 cm offset. Terrain grade smoothing and triangle interpolation limit clipping. Individual lots, curbs, tight turns and steep approaches can still intersect.
* Roughly 623 m of centerlines run over mapped water, including the Sanga-sanga, Nalil-Sikkiat and Suang Kagang crossings and some shoreline discrepancies. The game follows the road data at those locations. Deck heights use a simplified lowland profile. The clipped coast is not a tide model. Marine depth is ignored.
* The elevation tile is a surface model. Canopy, rooftop height, resampling and authored smoothing affect relief. Bud Bongao uses the OSM hill label and the actual regional DEM surface. Its tagged 233 m is not imposed on the height grid.
* No usable fuel points or tricycle terminal tags were found for the selected network. Fuel and pickup markers are invented game services on real nodes. Pursuits, vending stalls, house facades, signs, wildlife and pedestrian placement are fictional. The overview and tests assess internal geographic consistency. No field survey, door-level verification or street-perfect reconstruction is claimed.
