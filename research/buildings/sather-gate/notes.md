# Sather Gate — modelling notes

Research date 2026-12-06. Everything here was either read from a source fetched in this session, seen in one of the photographs in `references/`, or measured from the project's own cached map data. How each fact was obtained is marked:

- **[src]** text source, URL in the Sources list at the end
- **[img NN]** seen in `references/NN-*.jpg` (all eight images were opened and inspected)
- **[lidar]** measured from the project's 0.5 m LiDAR raster `scripts/.cache/rasters/campus_05m.npz` (USGS 3DEP CA_AlamedaCounty_2021_B21), surface height minus ground height
- **[osm]** computed from the project's OpenStreetMap cache `scripts/.cache/osm/*.json`

Coordinates are in the campus frame of `shared/frame.json`: origin = the OSM "Sather Gate" node, **x = campus east, z = campus south (campus north is −z)**, metres.

## Overview

| | |
|---|---|
| Designer | John Galen Howard [src 1, 2, 3] |
| Builder | Giovanni "John" Meneghetti [src 1] |
| Sculptor of the marble panels | Earl Cummings (Wikipedia: "Professor Earl Cummings"; UC press release: "Melvin Earl Cummings") [src 1, 3] |
| Date | "completed in 1910" [src 1, 3]; National Register form gives "Specific Dates: 1908-1910" [src 2]. The pillar inscription itself reads MDCCCCVIIII = 1909 [img 02, 08]. One sentence of the same National Register form says "from 1914 when it was completed", contradicting its own date field. |
| Style | "Classical Revival Beaux-Arts" [src 1]; "French baroque style" [src 3]; "Neo-Classic design" [src 2] |
| What it is | A bronze-on-steel screen hung between four granite piers, at the south end of the bridge over Strawberry Creek. South face looks down Sproul Plaza, north face onto the bridge. |
| Restoration | Metalwork removed and restored October 2008 – April 2009; steel core had corroded behind the bronze cladding [src 1, 3] |

National Register description, verbatim (OCR of the 1982 nomination form) [src 2]:

> Sather Gate is composed of a set of four masonry piers sheathed in granite with beveled edges terminating in moldings that serve as bases for glass globes held by bronze bands. Flanking the end piers are sections of Classical balustrades terminating in newel posts. The two central piers are widely spaced to accommodate the bridge across Strawberry Creek. Bronze ornamental arches span the space between the piers. The central arch is segmental; the ones at either end are flat. The central arch features the University insignia surrounded with a laurel wreath. Marble plaques on the front and back of each pier portray nude male and female allegorical figures. [...] The reinforced concrete bridge over Strawberry Creek has a Classical balustrade.

No published dimensions for the gate were found. All sizes below are my estimates; the LiDAR ones are the most trustworthy and the photo ones agree with them.

## Overall form and proportions

Plan: four square piers in one straight east–west line, three openings between them — a wide central one (vehicle width) under a shallow arch, and a narrow pedestrian one on each side under a flat lintel. The whole thing is symmetric about the plaza axis and identical front and back apart from the pier inscriptions.

Positions [lidar], campus frame. The gate line sits at about z = −0.75 (¾ m north of the origin node).

| Element | x (m) | Notes |
|---|---|---|
| West outer pier | about −8.75 | hidden under tree canopy in the LiDAR; placed by symmetry and by photo ratios |
| West inner pier | −4.75 | |
| Arch crown / medallion | +0.25 | highest point of the gate |
| East inner pier | +5.25 | |
| East outer pier | +9.25 | |

So: inner piers 10.0 m apart centre to centre; inner to outer 4.0 m; outer to outer 18.0–18.5 m; about 19.5 m over the outside faces of the outer piers. Photo ratios from the square-on views give the same numbers (inner spacing 1.87 × pier height, side spacing 0.79–0.85 ×, total 3.4–3.5 ×) [img 01, 02].

Heights above the paving just south of the gate [lidar], with the photo estimate in brackets:

| Level | Height (m) | |
|---|---|---|
| Top of side-portal cornice | 4.7 | (4.6 from img 01) |
| Top of granite pier (stone cap, lamp excluded) | 5.2–5.3 | (5.3: pier is 2.7–3.0 × the people standing beside it in img 04 and in Commons "The Sather Gate.jpg") |
| Top of the arch's upper edge near the piers | 5.1–5.2 | |
| Top of globe lamp finial, inner piers | 7.2–7.3 | (lamp = 0.37 × pier height in img 02) |
| Top of globe lamp finial, east outer pier | 7.0 | all four piers and lamps look the same size in img 01 |
| Top of the oval medallion at the arch crown | 7.8 | (7.7) |

Useful ratios if you prefer to build from one number (pier stone height H ≈ 5.3 m) [img 02]:

- pier shaft width 0.24 H ≈ 1.25–1.3 m, square in plan with the four corners cut off (chamfer roughly 0.12 m)
- clear width between the two bronze uprights of the central opening ≈ 7.4 m
- clear height under the arch: ≈ 4.4 m at the corners where the arch starts, ≈ 5.3 m under the crown, i.e. the curve rises only about 0.9 m over a 7.4 m span — it is a flat, basket-handle sort of curve, nowhere near a semicircle
- side portals: bronze frame fills the ≈ 2.7 m gap between piers; clear opening ≈ 1.7 m wide × 3.0 m high
- the **medallion is the highest point** (7.8 m), about half a metre above the lamp finials (7.2 m) and 2.5 m above the pier caps

## South face (toward Sproul Plaza) [img 01, 02, 04, 08]

Left to right when looking north (west → east):

1. **West balustrade.** A low granite balustrade of turned balusters between solid blocks runs up to the outer pier and curves away southward (img 04 left foreground; about 1 m high).
2. **West outer pier.** Same as the inner piers but with no inscription; a marble relief panel near the top (visible in img 04).
3. **West side portal.** Rectangular bronze frame (see "Bronze work").
4. **West inner pier.** Marble relief panel near the top. Inscription at about 2 m above ground, three centred lines cut into the granite [img 02, 08, confirmed on a 1920 px copy]:

   ```
   ERECTED BY
   JANE K SATHER
   MDCCCCVIIII
   ```
   (M D C C C C V I I I I, i.e. 1909 written additively. Middle line larger, about 10 cm cap height.)
5. **Central arch** with SATHER GATE lettering, ring band, star medallion and wreath.
6. **East inner pier.** Marble relief panel near the top. Inscription at the same height [img 02]:

   ```
   IN MEMORY OF
   PEDER SATHER
   1810 - 1886
   ```
7. **East side portal**, 8. **east outer pier**, 9. **east balustrade** — mirror images of 3, 2, 1.

### Each pier, bottom to top [img 02, 07]

- Plinth: a plain granite block about 0.45 m high, a few centimetres wider than the shaft.
- Shaft: large granite ashlar blocks with fine joints — counted in image 02: five courses of roughly equal height (about 0.65 m each) and a taller top course that holds the marble plaque. Corners chamfered, so the plan is a square with clipped corners. On the front face the second and fourth courses each carry a shallow sunk rectangular panel (plain); on the inner piers the inscription is cut in the plain third course between them, on the outer piers that course is blank.
- Marble plaque: white marble, portrait rectangle with a plain raised border, about 0.6 m wide × 1.0 m tall, set flush in the top course of the shaft with its top roughly 0.6 m below the cap (centre about 4.2 m above ground). Each carries one standing nude figure in low relief. Eight in all — front and back of each of the four piers [src 2]; four male, four female, "representing the eight fields of learning: letters, mining, medicine, law, electricity, agriculture, architecture, and art" [src 3]. Image 07 shows a female figure holding a painter's palette; another Commons photo I viewed shows a male figure holding a sword. Which figure is on which pier was not established.
- Necking: a band of carved upright leaves (leaf-and-tongue) running round the pier just under the cap [img 07].
- Cap: three stepped, flaring mouldings, widening to about 1.6 m, then a low square block.
- Lamp: a bronze base with four scrolled feet gripping the top block, a short stem, a **clear glass globe about 0.9–1.0 m across** held by an equatorial bronze band and vertical bronze straps, and a small bronze finial. Total lamp height about 2 m. Probably working lamps: two Commons night photos titled "Sather Gate at night" show two bright round lights and almost nothing else, but they are too dark to prove the lights are these globes.

## North face (toward the bridge) [img 03]

Same composition. Confirmed in image 03: "SATHER GATE" also reads correctly on the north side, the star medallion is visible from the north (it is pierced), and the piers carry marble panels on their north faces. No inscription is visible on the lower part of any pier on the north side in image 03. In shade the bronze reads very dark green, almost black, and the granite a cooler mid-grey.

## East and west ends

Not photographed separately. In image 04 the outer piers are simply met by the balustrades; nothing else is attached to their outer faces.

## Top

There is no roof. The skyline is: four globe lamps, the flat tops of the two side portals with a scroll at each outer corner, and the central arch rising to the wreath and oval medallion. See heights table.

## Bronze work [img 02, 05, 06, 07]

Everything metal is bronze cladding on a steel frame [src 3], heavily patinated: pale blue-green verdigris in sunlight.

**Central arch.** Two flat openwork uprights about 0.6 m wide stand against the inner piers on rounded granite foot blocks and are tied to the piers by two short bronze brackets each, high up. Each upright is a tall panel of paired scrolls stacked on a central stem, with a shell at the bottom and a square rosette panel at the top. At the top the frame turns through a clipped corner into the arch. The arch is a curved lattice girder about 0.9 m deep made of, from the ends inward: a long scroll panel, a square rosette panel, then the centre section. The centre section has two tiers: below, a solid curved name panel with a beaded border; above, a band of open rings. A cresting of small leaves runs along the very top edge, with a small scroll bracket at each end of the centre section.

- Name panel: raised serif capitals **SATHER GATE**, widely letter-spaced, letters about 0.25 m high, panel about 4.5 m long × 0.4 m high, a horizontal laurel sprig in relief at each end of the panel [img 05].
- Ring band: five open rings visible on each side of the wreath, with a small bead-and-leaf link between neighbours; a sixth ring on each side may be hidden behind the laurel leaves [img 05].
- Medallion: an upright oval about 1.2 m wide × 1.4 m tall with an egg-and-dart frame. Inside, on a pierced ground, a five-pointed star with straight rays fanning out in all directions, the longest rays pointing down; the words **FIAT LUX** in small capitals on the rays just below the star [img 06]. The oval is bound at the bottom with a ribbon and flanked by two laurel branches with berries that spread about 3 m wide along the top of the arch [img 05, 06].

**Side portals.** Each is a flat-topped rectangular frame: two openwork uprights (same scroll-and-stem pattern as the arch uprights), and a lintel in two tiers — a horizontal scroll panel between two square rosette blocks, and above it a band of open rings (about seven) — under a small moulded cornice with leaf cresting. A scroll "ear" rises at each top outer corner where the frame meets the pier [img 01, 07]. No leaves (doors) hang in any of the three openings in any photograph; the gate is permanently open.

Nothing else is mounted on the gate. Photographs show temporary flyers taped to the inner piers and, in image 07, a padlock on the bronze.

## Materials and colours

- Granite piers and balustrades: light warm grey, slightly speckled; almost white in full sun [img 01, 02], mid grey in shade [img 03]. Suggested base colour around #cfcac0 in sun.
- Marble plaques: white, flatter and cleaner than the granite [img 07].
- Bronze: verdigris. Sunlit about #7fb5a3 to #8fc0ad with darker green in the recesses [img 02, 05, 06]; in shade a dark bottle green [img 03].
- Glass globes: clear; they read as grey-white spheres with a dark band, taking the colour of the sky.
- Paving: red-brown brick laid herringbone on the south apron [img 02, 08].

## Immediate surroundings

- **South apron** [img 01, 02, 04, 08]: red brick herringbone from the gate line to about 5 m south, bounded by a pale concrete band that sweeps in a curve, with a long slot drain across the front. South of that the plaza's dark paving begins. Ground here is level.
- **Balustrades and urns**: granite balustrades continue from the outer piers on both sides and curve outward to the south. At their ends stand large granite urns on drum pedestals (krater shape: gadrooned bowl, two loop handles, laurel band under a wide rim; urn and pedestal together roughly 2.5 m). Image 08 shows the south-west one; another Commons photo I viewed shows a matching one at the south-east; images 02 and 04 show another at the north-west end of the bridge. A fourth at the north-east is likely but was not seen.
- **Bridge (north side)** [img 01, 02, 03; lidar; osm]: about 28 m long, with classical balustrades both sides. The deck is grey concrete panels divided by lengthwise and crosswise red brick bands, with brick margins. It rises about 1.3 m from the gate to its north end. Strawberry Creek's bed is about 3.6 m below the deck.
- **Trees**: very tall dark conifers (a thick reddish trunk that looks like a redwood stands immediately west of the west outer pier in image 01) and broadleaf trees crowd both ends of the gate and overhang it; the piers are seen against foliage, the arch against sky. In the LiDAR the canopy over the west outer pier is 16-28 m high.
- A black lantern-type lamp post stood on the plaza just south-east of the gate in a 2003 Commons photo ("Sather-Gate.jpg"); not checked in recent photos.

## What a quick low-poly model usually gets wrong here

1. **Two posts and a round arch.** It is four piers and three openings; only the centre is arched and that arch is nearly flat (rise about 0.9 m on a 7.4 m span) with clipped corners.
2. **Scale.** The piers are over 5 m tall, three times a person; the crown is nearly 8 m. Models tend to make it door-sized.
3. **The top.** The medallion and wreath stand well above the arch and above the lamps. Leaving them off, or making the lamps the highest point, loses the silhouette.
4. **Colour.** Green-blue patinated bronze, not black iron and not shiny brown bronze. The granite is light grey, not white marble or beige.
5. **Solid panels.** All the bronze is openwork you can see sky through; the only solid part is the name panel. If you use a texture it needs alpha.
6. **Square posts.** The piers have chamfered corners, a carved leaf band and a stepped flaring cap; the lamps are clear glass globes in bronze straps, not opaque white balls.
7. **One-sided.** Lettering, medallion and marble panels are on both faces.
8. **Isolation.** The gate is the end of a balustraded bridge, with curving balustrades and urns in front and heavy trees at both ends; it is not a free-standing arch on flat ground.

## Sources

1. Wikipedia, "Sather Gate" — https://en.wikipedia.org/wiki/Sather_Gate
2. National Register of Historic Places nomination form, "Sather Gate and Bridge" (Berkeley, University of California Multiple Resource Area, 1982), NPS NPGallery — https://npgallery.nps.gov/GetAsset/ea812946-da2d-4aba-8a51-9a294ed00b41
3. UC Berkeley press release, 6 Oct 2008, "Iconic Sather Gate to be restored to its former majesty" — https://newsarchive.berkeley.edu/news/media/releases/2008/10/06_sathergate.shtml (and Berkeleyan, 9 Oct 2008 — https://newsarchive.berkeley.edu/news/berkeleyan/2008/10/09_gate.shtml)
4. UC Berkeley campus map, "Sather Gate" — https://www.berkeley.edu/map/sather-gate/
5. Photographs: see `references/sources.json`. Other Commons photos viewed but not saved: "The Sather Gate.jpg" (Bernt Rostad), "Sather-Gate.jpg" (Minesweeper), "Male carving on Sather Gate 3.jpg" (Mhansen), "Sather Gate star.JPG" (BrokenSphere), "Sather Gate at night 1/4.JPG" (Lhimec).
