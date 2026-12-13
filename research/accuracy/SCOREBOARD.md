# Accuracy scoreboard

Measured 2026-12-13T00:04:59.729Z against http://localhost:5173 by `npm run accuracy`. Ground truth: USGS 3DEP 2021 LiDAR (0.5 m), see `scripts/accuracy/truth.py`.

| Metric | Value |
|---|---|
| Roof height, median building error | 0.11 m |
| Roof height, 95th percentile building error | 1.49 m |
| Buildings within 0.5 m / 1 m | 81% / 92% |
| Roof sample points with nothing drawn | 12 of 4485 |
| Walkable ground, median error | 0.04 m |
| Walkable ground, 95th percentile error | 0.37 m |
| Ground points within 0.15 m | 83% |
| Footprints the LiDAR shows as built (median share) | 99% |
| Footprints likely misplaced or demolished (<50% raised) | 18 |
| Photo match, mean score (0–1, higher is closer) | 0.67 |

## Worst roofs (model minus LiDAR, median per building)

| Building | Error |
|---|---|
| Doc Hudson Field House | -6.62 m |
| w470796262 | -6.01 m |
| Earl F. Cheit Hall | -5.24 m |
| w309025792 | +4.43 m |
| Anchor House | +4.38 m |
| w431330556 | -3.75 m |
| w315996252 | -3.6 m |
| Berkeley Art Museum - Pacific Film Archive | -3.29 m |
| w431330555 | -3.29 m |
| w431122982 | -3.1 m |
| w473598407 | -3.06 m |
| Hesse Hall | +2.96 m |
| The Standard | -2.81 m |
| Campbell Hall | +2.79 m |
| Student Services Building | -2.6 m |
| Morrison Hall | -2.53 m |
| Ida Louise Jackson Graduate House | -2.33 m |
| Haviland Hall | -2.32 m |
| Gerson Bakar Faculty Building | -2.22 m |
| South Gate Apartments | +2.11 m |

## Worst ground points

| x, z | Error |
|---|---|
| 655.4, 12.62 | +4.78 m |
| 19.25, -388.59 | +4.65 m |
| 655.49, -339.7 | +3.27 m |
| 679.82, -322.17 | +3.15 m |
| 705.17, -307.54 | +2.64 m |
| 654.35, -334.47 | +2.52 m |
| 664.47, -581.54 | -2.23 m |
| -575.09, -470.59 | +2.14 m |
| 848.27, -627.81 | -2 m |
| 670.01, 96.59 | +1.94 m |
| 645.89, -343.72 | +1.94 m |
| 35.65, 68.01 | +1.76 m |
| 647.53, -599.76 | +1.76 m |
| 847.95, -628.72 | -1.71 m |
| 665.2, -576.34 | -1.68 m |
| 676.08, 102.66 | +1.62 m |
| 853.15, -622.93 | -1.57 m |
| 520.27, -264.87 | +1.53 m |
| 657.33, 71.95 | -1.52 m |
| 663.21, -329.49 | +1.47 m |

## Footprints the LiDAR does not support

| Building | Share raised |
|---|---|
| w1013182108 | 3% |
| Hearst Greek Theatre | 7% |
| w418454544 | 10% |
| The Gateway | 12% |
| w1545606703 | 16% |
| w109189907 | 17% |
| w826209392 | 23% |
| Undergraduate Academic Building | 24% |
| w431330592 | 33% |
| w473598451 | 33% |
| 2176 Kittredge Street | 37% |
| Spieker Aquatics Complex | 39% |
| 50F | 44% |
| 50E | 46% |
| w42638911 | 46% |
| The Law Building South | 49% |
| w431328517 | 50% |
| Bancroft Fulton Student Housing | 50% |

## Photo match per preset

| Preset | Score | Colour | Edges | Skyline |
|---|---|---|---|---|
| sather-gate-from-sproul | 0.76 | 0.768 | 0.904 | 0.606 |
| upper-sproul | 0.735 | 0.556 | 0.952 | 0.697 |
| sproul-hall | 0.511 | 0.18 | 0.921 | 0.433 |
| campanile-from-campanile-way | 0.689 | 0.253 | 0.825 | 0.99 |
| campanile-from-memorial-glade | 0.45 | 0.453 | 0.898 | 0 |
| doe-from-memorial-glade | 0.659 | 0.569 | 0.927 | 0.48 |
| wheeler-hall | 0.7 | 0.353 | 0.827 | 0.921 |
| south-hall | 0.746 | 0.655 | 0.893 | 0.691 |
| sproul-plaza-fountain | 0.759 | 0.416 | 0.862 | 1 |
| bancroft-library | 0.688 | 0.513 | 0.903 | 0.646 |
