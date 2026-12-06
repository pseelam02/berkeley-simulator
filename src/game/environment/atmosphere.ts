import * as THREE from 'three';

/**
 * One place for the look of the sky and light, so fog, sky dome, sun and
 * backdrop always agree with each other.
 */
export const ATMOSPHERE = {
  /** Unit vector pointing from the ground towards the sun: a warm mid-afternoon sun in the south-west. */
  sunDirection: new THREE.Vector3(-0.5, 0.74, 0.44).normalize(),
  sunColor: '#fff0d6',
  sunIntensity: 3.0,
  skyZenith: '#2f6fd0',
  skyMid: '#74aeea',
  /** Colour of the sky at the horizon; distance fog uses the same colour so far objects melt into it. */
  horizon: '#cfe3f2',
  hemisphereSky: '#d3e7ff',
  hemisphereGround: '#8a9668',
  hemisphereIntensity: 1.2,
  /** Sky light bouncing in from the north-east, opposite the sun. */
  fillDirection: new THREE.Vector3(0.45, 0.5, -0.74).normalize(),
  fillColor: '#cfe0ff',
  fillIntensity: 0.55,
} as const;
