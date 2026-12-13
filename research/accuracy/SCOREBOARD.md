# Accuracy scoreboard

Measured 2026-12-13T06:29:44.649Z against http://localhost:5173 by `npm run accuracy`. Ground truth: USGS 3DEP 2021 LiDAR (0.5 m), see `scripts/accuracy/truth.py`.

| Metric | Value |
|---|---|
| Roof height, median building error | 0.07 m |
| Roof height, 95th percentile building error | 1.43 m |
| Buildings within 0.5 m / 1 m | 84% / 91% |
| Roof shape (RMS over the roof), median / 95th percentile building | 0.85 m / 3.37 m |
| Roof sample points with nothing drawn | 80 of 24876 |
| Walkable ground, median error | 0.05 m |
| Walkable ground, 95th percentile error | 0.31 m |
| Ground points within 0.15 m | 86% |
| Footpaths, 95th percentile error / within 0.15 m | 0.27 m / 88% |
| Footprints the LiDAR shows as built (median share) | 99% |
| Footprints likely misplaced or demolished (<50% raised) | 17 |
| Photo match, mean score (0–1, higher is closer) | 0.721 |

## Worst roofs (model minus LiDAR, median per building)

| Building | Error |
|---|---|
| Doc Hudson Field House | -7.96 m |
| w470796262 | -6.02 m |
| Earl F. Cheit Hall | -5.2 m |
| w309025792 | +4.41 m |
| w431330556 | -3.68 m |
| The Standard | -3.58 m |
| w473598407 | -3.04 m |
| Hesse Hall | +2.67 m |
| International House | -2.66 m |
| Morrison Hall | -2.64 m |
| w315996252 | -2.58 m |
| Gerson Bakar Faculty Building | -2.38 m |
| Stadium Place | -2.35 m |
| Student Services Building | -2.21 m |
| w431330555 | -2.19 m |
| w473598460 | -2.12 m |
| w826209414 | -2.08 m |
| w826209416 | -2.06 m |
| w826209378 | -1.97 m |
| Ida Louise Jackson Graduate House | -1.89 m |

## Worst roof shapes (RMS of model minus LiDAR over the roof)

| Building | RMS | Median |
|---|---|---|
| Residence Inn by Marriott Berkeley | 17.13 m | -0.22 m |
| Anchor House | 9.91 m | +0.4 m |
| Acheson Commons Walnut Building | 8.89 m | -1.62 m |
| w431122964 | 7.98 m | -1.08 m |
| Doc Hudson Field House | 7.56 m | -7.96 m |
| w470796262 | 6.52 m | -6.02 m |
| w1410826283 | 6.49 m | 0 m |
| w826209275 | 6.07 m | -0.33 m |
| International House | 5.97 m | -2.66 m |
| The Standard | 5.8 m | -3.58 m |
| w431122982 | 5.03 m | -0.12 m |
| r1734979 | 5 m | +0.61 m |
| Earl F. Cheit Hall | 4.87 m | -5.2 m |
| Simon Hall | 4.87 m | +0.01 m |
| Foothill Hillside 5 | 4.74 m | +0.18 m |
| w309025792 | 4.41 m | +4.41 m |
| w124123320 | 4.26 m | +0.07 m |
| Latimer Hall | 4.15 m | -0.01 m |
| w826209373 | 4.08 m | -0.07 m |
| Martin Luther King Jr. Student Union | 3.95 m | -0.05 m |

## Worst ground points

| x, z | Error |
|---|---|
| 488.24, -304.82 | +12.39 m |
| 296.15, -475.17 | +4.68 m |
| 654.35, 16.94 | +4.04 m |
| 296.93, -470.63 | +3.78 m |
| 655.4, -336.26 | +3.66 m |
| 641.39, 55.19 | +2.59 m |
| 655.97, -582.92 | +2.57 m |
| 608.25, -611.39 | +2.36 m |
| 654.8, -587.27 | +2.35 m |
| 859.87, -622.9 | +2.29 m |
| -574.71, -471.28 | +2.23 m |
| 664.09, -332.3 | +2.17 m |
| -440.75, -437.49 | +2.15 m |
| 101.58, -51.58 | +2.14 m |
| 654.01, -334.98 | +2.13 m |
| 6.95, -271.84 | +2.06 m |
| 670.96, -89.81 | +2.04 m |
| 516.08, -277.24 | -1.99 m |
| 516.08, -277.24 | -1.99 m |
| 297.71, -466.09 | +1.98 m |

## Footprints the LiDAR does not support

| Building | Share raised |
|---|---|
| w1013182108 | 3% |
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
| sather-gate-from-sproul | 0.861 | 0.774 | 0.927 | 0.88 |
| upper-sproul | 0.742 | 0.565 | 0.955 | 0.705 |
| sproul-hall | 0.656 | 0.225 | 0.913 | 0.829 |
| campanile-from-campanile-way | 0.714 | 0.456 | 0.954 | 0.731 |
| campanile-from-memorial-glade | 0.753 | 0.643 | 0.849 | 0.765 |
| doe-from-memorial-glade | 0.786 | 0.617 | 0.836 | 0.904 |
| wheeler-hall | 0.797 | 0.59 | 0.914 | 0.888 |
| south-hall | 0.668 | 0.482 | 0.936 | 0.588 |
| sproul-plaza-fountain | 0.64 | 0.416 | 0.865 | 0.639 |
| bancroft-library | 0.482 | 0.394 | 0.751 | 0.301 |
| greek-theatre | 0.835 | 0.671 | 0.836 | 0.999 |
