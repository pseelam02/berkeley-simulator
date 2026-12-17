from lid import *
import numpy as np
print('== stair strip z 60..69 dtm/dsm_last');
for z in np.arange(60,69.6,1):
  print(z,'dtm',' '.join(f'{g("dtm",x,z):.2f}' for x in np.arange(-40,-19.9,1)))
  print(z,'dl ',' '.join(f'{g("dsm_last",x,z):.2f}' for x in np.arange(-40,-19.9,1)))
print('== cafe canopy dsm z 24..68 x -50..-14 step2'); grid('dsm',-50,-14,24,68,2); grid('dtm',-50,-14,24,68,4)
