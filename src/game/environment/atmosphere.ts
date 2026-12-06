import * as THREE from 'three';

/**
 * One place for the look of the sky and light, so fog, sky dome, sun and
 * backdrop always agree with each other.
 */
export const ATMOSPHERE = {
  /** Unit vector pointing from the ground towards the sun: a warm mid-afternoon sun in the south-west. */
  sunDirection: new THREE.Vector3(-0.5, 0.74, 0.44).normalize(),
  sunColor: '#fff0d6',
  sunIntensity: 3.4,
  skyZenith: '#2f6fd0',
  skyMid: '#74aeea',
  /** Colour of the sky at the horizon; distance fog uses the same colour so far objects melt into it. */
  horizon: '#cfe3f2',
  /** The sky as a light source (see Sky.tsx): paler than the sky as seen. */
  skyLightZenith: '#9db9de',
  skyLightMid: '#c3d5ea',
  skyLightHorizon: '#e6ebee',
  /** Colour of light bounced up from sunlit ground, as seen in the environment map. */
  groundBounce: '#a39c86',
  /** Strength of the sky's environment lighting on physically based materials. */
  environmentIntensity: 0.95,
  /** A little flat sky light for the few materials that ignore the environment map. */
  hemisphereSky: '#d3e7ff',
  hemisphereGround: '#8a9668',
  hemisphereIntensity: 0.22,
} as const;
