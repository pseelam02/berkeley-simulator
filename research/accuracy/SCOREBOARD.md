# Accuracy scoreboard

Measured 2026-12-13T00:36:00.557Z against http://localhost:5173 by `npm run accuracy`. Ground truth: USGS 3DEP 2021 LiDAR (0.5 m), see `scripts/accuracy/truth.py`.

| Metric | Value |
|---|---|
| Roof height, median building error | 0.07 m |
| Roof height, 95th percentile building error | 1.35 m |
| Buildings within 0.5 m / 1 m | 84% / 92% |
| Roof shape (RMS over the roof), median / 95th percentile building | 0.82 m / 3.41 m |
| Roof sample points with nothing drawn | 82 of 24876 |
| Walkable ground, median error | 0.05 m |
| Walkable ground, 95th percentile error | 0.31 m |
| Ground points within 0.15 m | 86% |
| Footpaths, 95th percentile error / within 0.15 m | 0.27 m / 88% |
| Footprints the LiDAR shows as built (median share) | 99% |
| Footprints likely misplaced or demolished (<50% raised) | 18 |
| Photo match, mean score (0–1, higher is closer) | 0.669 |

## Worst roofs (model minus LiDAR, median per building)

| Building | Error |
|---|---|
| Doc Hudson Field House | -7.96 m |
| w470796262 | -6.01 m |
| Earl F. Cheit Hall | -5.12 m |
| w309025792 | +4.41 m |
| w431330556 | -3.68 m |
| The Standard | -3.56 m |
| Hesse Hall | +3.14 m |
| w473598407 | -3.04 m |
| International House | -2.75 m |
| Morrison Hall | -2.63 m |
| w315996252 | -2.58 m |
| Stadium Place | -2.43 m |
| Gerson Bakar Faculty Building | -2.42 m |
| Student Services Building | -2.23 m |
| w473598460 | -2.12 m |
| w826209414 | -2.08 m |
| w826209416 | -2.06 m |
| w431330555 | -2.02 m |
| w826209378 | -1.97 m |
| Ida Louise Jackson Graduate House | -1.91 m |

## Worst roof shapes (RMS of model minus LiDAR over the roof)

| Building | RMS | Median |
|---|---|---|
| Residence Inn by Marriott Berkeley | 19.21 m | -0.61 m |
| Anchor House | 10.37 m | +0.59 m |
| Acheson Commons Walnut Building | 8.34 m | -1.44 m |
| w431122964 | 7.98 m | -1.08 m |
| Doc Hudson Field House | 7.56 m | -7.96 m |
| w470796262 | 6.48 m | -6.01 m |
| w1410826283 | 6.09 m | 0 m |
| w826209275 | 6.07 m | -0.33 m |
| r1734979 | 5.87 m | +1.25 m |
| w431122982 | 5.03 m | -0.12 m |
| International House | 5 m | -2.75 m |
| Earl F. Cheit Hall | 4.78 m | -5.12 m |
| Foothill Hillside 5 | 4.74 m | +0.18 m |
| The Standard | 4.53 m | -3.56 m |
| w309025792 | 4.41 m | +4.41 m |
| The Metropolitan | 4.34 m | +0.15 m |
| w124123320 | 4.26 m | +0.07 m |
| Minor Hall Addition | 4.21 m | 0 m |
| w826209373 | 4.08 m | -0.07 m |
| Simon Hall | 4.06 m | +0.01 m |

## Worst ground points

| x, z | Error |
|---|---|
| 655.46, 13.78 | +4.81 m |
| 296.15, -475.17 | +4.68 m |
| 296.93, -470.63 | +3.78 m |
| 294.88, -471.15 | +3.28 m |
| 649.08, -342.68 | +2.95 m |
| 641.39, 55.19 | +2.59 m |
| 655.97, -582.92 | +2.57 m |
| -438.33, -436.16 | +2.38 m |
| 654.8, -587.27 | +2.35 m |
| 385.12, -545.24 | +2.32 m |
| -574.71, -471.28 | +2.23 m |
| 486.41, -326.46 | +2.23 m |
| 741.25, -446.87 | +2.21 m |
| 101.58, -51.58 | +2.14 m |
| 678.66, -572.24 | -2.06 m |
| 670.96, -89.81 | +2.04 m |
| 297.71, -466.09 | +1.98 m |
| 636.81, 15.12 | +1.98 m |
| 656.47, 84.38 | +1.94 m |
| 658.94, 88.1 | +1.89 m |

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
| south-hall | 0.74 | 0.64 | 0.873 | 0.707 |
| sproul-plaza-fountain | 0.759 | 0.416 | 0.862 | 1 |
| bancroft-library | 0.688 | 0.513 | 0.903 | 0.646 |
