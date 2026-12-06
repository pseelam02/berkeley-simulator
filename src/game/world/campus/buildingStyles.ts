/**
 * How each building footprint from the map is dressed: wall colour, window
 * pattern, roof type and height. A handful of presets cover the campus's
 * architectural families; a table assigns well-known buildings to them and
 * everything else falls back on the building type recorded in the map data.
 *
 * To restyle a building, add its name to BY_NAME. To add a new look, add a
 * preset to STYLES.
 */
import type { CampusBuilding } from '../data/types';
import { hash2 } from '../geo';
import type { BaySpec } from './bayTextures';
import type { FacadeKind } from './facadeTextures';

export type RoofKind = 'flat' | 'tile' | 'mansard';

export interface BuildingStyle {
  /** Candidate wall colours; one is picked per building. */
  walls: string[];
  trim: string;
  facade: FacadeKind;
  /** Use shopfronts on the ground floor. */
  shopfront?: boolean;
  roof: RoofKind;
  roofColor: string;
  /** Storey height in metres. */
  floor: number;
  /** Structural bay (window spacing) in metres. */
  bay: number;
  /** Height of the parapet above a flat roof. */
  parapet: number;
}

export const STYLES = {
  /** Beaux-Arts core: pale granite and red clay tile. */
  classical: { walls: ['#e6e1d4', '#e9e4d8', '#dfdacb'], trim: '#f1ede2', facade: 'classical', roof: 'tile', roofColor: '#b8563f', floor: 4.5, bay: 4.2, parapet: 0 },
  /** Same family but with a flat roof (large concrete classical blocks). */
  classicalFlat: { walls: ['#dcd7ca', '#d6d1c4'], trim: '#ece8dc', facade: 'classical', roof: 'flat', roofColor: '#9a968c', floor: 4.6, bay: 4.4, parapet: 1.0 },
  /** Cream stucco with tile roofs. */
  stucco: { walls: ['#e7dcc2', '#eadfc8', '#e2d5b8'], trim: '#f2ead6', facade: 'punched', roof: 'tile', roofColor: '#b25a41', floor: 3.9, bay: 3.8, parapet: 0 },
  /** South Hall: red brick under a slate mansard. */
  brick: { walls: ['#9a4b3a'], trim: '#ddd5c2', facade: 'classical', roof: 'mansard', roofColor: '#505862', floor: 4.2, bay: 3.8, parapet: 0 },
  brickTile: { walls: ['#a35541', '#96503f'], trim: '#d8cfbb', facade: 'punched', roof: 'tile', roofColor: '#a9533c', floor: 4.0, bay: 3.8, parapet: 0 },
  /** Post-war concrete with strip windows. */
  modern: { walls: ['#d3ccbc', '#cdc7b9', '#d8d2c5'], trim: '#bdb6a6', facade: 'ribbon', roof: 'flat', roofColor: '#8f8c84', floor: 4.0, bay: 5.2, parapet: 0.9 },
  /** Heavy raw concrete. */
  brutalist: { walls: ['#bcb6a8', '#b3ad9f'], trim: '#a59f91', facade: 'ribbon', roof: 'flat', roofColor: '#85827a', floor: 4.1, bay: 4.6, parapet: 1.4 },
  /** Glassy pavilions and recent buildings. */
  glass: { walls: ['#cfd8de', '#c4d0d8', '#d8dcd9'], trim: '#e6e9ea', facade: 'grid', roof: 'flat', roofColor: '#8b8f92', floor: 4.2, bay: 4.0, parapet: 0.8 },
  /** Windowless mass (theatres, gyms). */
  hall: { walls: ['#cfc8b8', '#c6bfb0'], trim: '#b5ae9f', facade: 'ribbon', roof: 'flat', roofColor: '#8b887f', floor: 6.0, bay: 9.0, parapet: 1.0 },
  dorm: { walls: ['#d9cdb6', '#c9d2d6', '#d8c3a8', '#cfcabf'], trim: '#efe9dc', facade: 'punched', roof: 'flat', roofColor: '#8d8a83', floor: 3.1, bay: 3.4, parapet: 0.8 },
  /** Telegraph Avenue blocks: colourful, shops at street level. */
  commercial: { walls: ['#d9b48a', '#c98f73', '#e2d3b0', '#b9c6c2', '#d8c9c0', '#c7a58a', '#e6dcc6'], trim: '#f1eadb', facade: 'punched', shopfront: true, roof: 'flat', roofColor: '#8a877f', floor: 3.4, bay: 3.6, parapet: 0.9 },
  church: { walls: ['#d2c3a6', '#c8b99d'], trim: '#e9dfc9', facade: 'classical', roof: 'tile', roofColor: '#8f5a44', floor: 6.0, bay: 4.5, parapet: 0 },
  garage: { walls: ['#c4beb1'], trim: '#aaa497', facade: 'garage', roof: 'flat', roofColor: '#7f7d77', floor: 3.0, bay: 6.0, parapet: 1.0 },
  /** Small wooden or utility structures. */
  cottage: { walls: ['#8f6f55', '#a08469'], trim: '#e6dcc8', facade: 'punched', roof: 'tile', roofColor: '#6f6258', floor: 3.2, bay: 3.2, parapet: 0 },
} satisfies Record<string, BuildingStyle>;

export type StyleKey = keyof typeof STYLES;

/** Style and, where known, real height to the cornice in metres. */
const BY_NAME: Record<string, { style: StyleKey; height?: number }> = {
  'Sproul Hall': { style: 'classical', height: 19 },
  'Doe Memorial Library': { style: 'classicalFlat', height: 22 },
  'Wheeler Hall': { style: 'classical', height: 21 },
  'Bancroft Library': { style: 'classical', height: 21 },
  'California Hall': { style: 'classical', height: 13.5 },
  'Durant Hall': { style: 'classical', height: 12.5 },
  'South Hall': { style: 'brick', height: 15 },
  'Stephens Hall': { style: 'stucco', height: 14 },
  'Moses Hall': { style: 'stucco', height: 13.5 },
  'Philosophy Hall': { style: 'stucco', height: 13.5 },
  'Dwinelle Hall': { style: 'stucco', height: 17 },
  'Old Art Gallery': { style: 'brickTile', height: 8 },
  'Anthony Hall': { style: 'cottage', height: 5.5 },
  'Physics North & Physics South': { style: 'classical', height: 19 },
  'Hearst Memorial Mining Building': { style: 'classical', height: 19 },
  'Haviland Hall': { style: 'classical', height: 15 },
  'Wellman Hall': { style: 'classical', height: 15 },
  'Giannini Hall': { style: 'classicalFlat', height: 16 },
  'Valley Life Sciences Building': { style: 'classicalFlat', height: 27 },
  'Hearst Memorial Gymnasium': { style: 'classicalFlat', height: 12 },
  'Senior Hall': { style: 'cottage', height: 6 },
  'Faculty Club': { style: 'cottage', height: 8 },
  'Evans Hall': { style: 'brutalist', height: 47 },
  'Social Sciences Building': { style: 'brutalist', height: 33 },
  'Bakar BioEnginuity Hub': { style: 'brutalist', height: 17 },
  'Moffitt Undergraduate Library': { style: 'modern', height: 16 },
  'Birge Hall': { style: 'modern', height: 27 },
  'Campbell Hall': { style: 'glass', height: 27 },
  'McCone Hall': { style: 'modern', height: 26 },
  'McLaughlin Hall': { style: 'modern', height: 19 },
  "O'Brien Hall": { style: 'modern', height: 14 },
  'Davis Hall': { style: 'glass', height: 27 },
  'Hesse Hall': { style: 'modern', height: 8 },
  'Tan Hall': { style: 'modern', height: 30 },
  'C V Starr East Asian Library': { style: 'stucco', height: 16 },
  'Martin Luther King Jr. Student Union': { style: 'glass', height: 19 },
  'César E. Chavez Student Center': { style: 'modern', height: 11.5 },
  'Eshleman Hall': { style: 'glass', height: 23 },
  'Zellerbach Hall': { style: 'hall', height: 25 },
  'Zellerbach Playhouse': { style: 'hall', height: 14 },
  'Haas Pavilion': { style: 'hall', height: 23 },
  'Alumni House': { style: 'modern', height: 7 },
  'Creekside Center': { style: 'modern', height: 8 },
  'Undergraduate Academic Building': { style: 'glass', height: 21 },
  'Hearst Field Annex': { style: 'modern', height: 5 },
  'Architects & Engineers': { style: 'cottage', height: 5.5 },
  'Press Coffee': { style: 'cottage', height: 3.6 },
  'Morrison Hall': { style: 'modern', height: 10 },
  'Hargrove Music Library': { style: 'glass', height: 12 },
  'The Gateway': { style: 'glass', height: 24 },
  'David Blackwell Hall': { style: 'dorm', height: 27 },
  'The Standard': { style: 'dorm', height: 29 },
  'Hub Bancroft': { style: 'dorm', height: 27 },
  'The Edge': { style: 'dorm', height: 26 },
  'Bancroft Dance Studio': { style: 'cottage', height: 6 },
  "O'Brien Breezeway": { style: 'modern', height: 7 },
};

/**
 * Buildings whose walls are described individually, in their real colours: one storey of one
 * bay, and the ground storey where it differs. Window shapes, rhythms and materials follow the
 * photographs and notes in research/buildings/<name>; bay widths are the wall length divided by
 * the bay count where a count is recorded there, otherwise estimated from photographs.
 */
export interface AuthoredFacade {
  storey: BaySpec;
  ground?: BaySpec;
  /** Colour of walls too short to carry a bay (returns, plant rooms), where it is not the storey's wall colour. */
  plain?: string;
}

const GRANITE = '#d9d5ca';
export const AUTHORED: Record<string, AuthoredFacade> = {
  // DeMars & Hardison, 1961: thin full-height concrete piers, terracotta panels and glass between, a balcony band at each floor.
  'Martin Luther King Jr. Student Union': {
    storey: { width: 4.5, height: 4.7, wall: '#a9614b', pier: 0.5, pierColor: '#d6d1c4', frame: '#4b5053', openings: [{ sill: 1.45, width: 3.7, height: 2.75, panes: [3, 1] }], bands: [{ y: 0, height: 0.4, color: '#cfc9bb' }] },
    ground: { width: 4.5, height: 4.2, wall: '#cfc9bb', curtain: true, pier: 0.5, pierColor: '#d6d1c4', openings: [], bands: [{ y: 3.85, height: 0.35, color: '#cfc9bb' }, { y: 2.3, height: 0.07, color: '#8d9396' }] },
    plain: '#d0cabd',
  },
  // Arthur Brown Jr., 1949: a flat granite wall with a plain grid of tall windows; no columns or arches.
  'Bancroft Library': {
    storey: { width: 3.45, height: 5.4, wall: GRANITE, courses: 0.52, frame: '#3d4343', openings: [{ sill: 1.15, width: 1.55, height: 3.3, panes: [3, 6] }], bands: [{ y: 0, height: 0.22 }] },
  },
  // David Farquharson, 1873: red brick with stone-coloured dressings over a grey stone basement; round-arched upper windows.
  'South Hall': {
    storey: { width: 3.3, height: 4.9, wall: '#8c4a39', brick: true, trim: '#cfc6b3', frame: '#e9e4d6', openings: [{ sill: 1.15, width: 1.15, height: 2.85, arch: true, panes: [2, 4], surround: true }], bands: [{ y: 0, height: 0.28 }] },
    ground: { width: 3.3, height: 3.1, wall: '#9b978f', courses: 0.45, frame: '#e9e4d6', openings: [{ sill: 1.0, width: 1.1, height: 1.5, panes: [2, 2] }], bands: [{ y: 2.85, height: 0.25, color: '#cfc6b3' }] },
  },
  // John Galen Howard, 1917: granite; a rusticated, arcaded ground storey under two storeys of tall windows.
  'Wheeler Hall': {
    storey: { width: 4.4, height: 4.7, wall: GRANITE, courses: 0.52, frame: '#3d4343', openings: [{ sill: 1.05, width: 1.6, height: 3.0, panes: [3, 5], surround: true }], bands: [{ y: 0, height: 0.2 }] },
    ground: { width: 4.4, height: 5.0, wall: '#d2cec3', rustication: 5.0, frame: '#3d4343', openings: [{ sill: 0.9, width: 1.9, height: 3.3, arch: true, panes: [2, 4] }], bands: [{ y: 4.7, height: 0.3 }] },
  },
  // John Galen Howard, 1911: granite; a full basement storey under the main floor's tall windows.
  'Doe Memorial Library': {
    storey: { width: 5.2, height: 6.2, wall: GRANITE, courses: 0.52, frame: '#3d4343', openings: [{ sill: 1.2, width: 2.3, height: 4.1, panes: [4, 6], surround: true }], bands: [{ y: 0, height: 0.25 }] },
    ground: { width: 5.2, height: 5.4, wall: '#d2cec3', rustication: 5.4, frame: '#3d4343', openings: [{ sill: 1.6, width: 1.6, height: 2.0, panes: [3, 3] }], bands: [{ y: 5.1, height: 0.3 }] },
  },
  // Weihe, Frick & Kruse, 1952: cream-painted concrete with wide metal windows and no classical detail.
  'Dwinelle Hall': {
    storey: { width: 4.3, height: 3.9, wall: '#e2d8be', frame: '#5c6366', openings: [{ sill: 1.0, width: 3.0, height: 1.95, panes: [4, 2] }], bands: [{ y: 0, height: 0.14 }] },
  },
  // Moore Ruble Yudell, 2015: cream terracotta walls with long louvred window bands.
  'Eshleman Hall': {
    storey: { width: 4.2, height: 4.3, wall: '#e3dbc6', frame: '#70777a', openings: [{ sill: 0.95, width: 3.8, height: 2.3, panes: [3, 1] }], bands: [{ y: 0, height: 0.12, color: '#bdb6a4' }] },
  },
  // Vernon DeMars, 1968: board-marked concrete, almost windowless above the lobby.
  'Zellerbach Hall': {
    storey: { width: 6.0, height: 5.0, wall: '#b9b3a6', courses: 1.25, openings: [] },
    ground: { width: 6.0, height: 5.2, wall: '#b9b3a6', curtain: true, pier: 0.6, pierColor: '#c2bcae', openings: [], bands: [{ y: 4.8, height: 0.4, color: '#b9b3a6' }] },
  },
  // Gardner Dailey, 1971: a raw concrete slab with deep vertical fins and a grid of windows.
  'Evans Hall': {
    storey: { width: 3.2, height: 3.9, wall: '#b7b1a3', pier: 0.55, pierColor: '#c6c0b2', frame: '#3f4447', openings: [{ sill: 1.0, width: 2.1, height: 1.9, panes: [2, 1] }], bands: [{ y: 0, height: 0.5, color: '#aaa496' }] },
  },
  // Aleck Wilson, 1964 (formerly Barrows Hall): concrete with continuous window bands.
  'Social Sciences Building': {
    storey: { width: 4.6, height: 3.8, wall: '#cfc8b6', frame: '#555b5e', openings: [{ sill: 1.0, width: 4.3, height: 1.7, panes: [4, 1] }], bands: [{ y: 0, height: 0.2, color: '#bdb6a4' }] },
  },
  // John Carl Warnecke, 1970: concrete frame, deep-set glazing between heavy floor slabs.
  'Moffitt Undergraduate Library': {
    storey: { width: 5.4, height: 4.4, wall: '#c2bcae', pier: 0.6, pierColor: '#cbc5b7', frame: '#3f4447', openings: [{ sill: 0.4, width: 4.5, height: 3.0, panes: [3, 1] }], bands: [{ y: 0, height: 0.55, color: '#b3ad9f' }, { y: 3.9, height: 0.5, color: '#b3ad9f' }] },
  },
  // Hardison & DeMars, 1960: white concrete frame, glass walls.
  'César E. Chavez Student Center': {
    storey: { width: 4.6, height: 4.0, wall: '#e8e5dc', pier: 0.35, pierColor: '#efece4', frame: '#5c6366', openings: [{ sill: 0.9, width: 3.9, height: 2.5, panes: [3, 1] }], bands: [{ y: 0, height: 0.3, color: '#efece4' }] },
  },
};

function styleForType(b: CampusBuilding, area: number): StyleKey {
  switch (b.type) {
    case 'university':
    case 'college':
      return area > 1500 ? 'modern' : 'classicalFlat';
    case 'dormitory':
    case 'apartments':
    case 'residential':
    case 'hotel':
    case 'mixed_use':
      return 'dorm';
    case 'retail':
    case 'commercial':
      return 'commercial';
    case 'church':
    case 'chapel':
      return 'church';
    case 'parking':
      return 'garage';
    case 'museum':
    case 'theatre':
      return 'hall';
    default:
      return 'commercial';
  }
}

export interface ResolvedStyle {
  key: StyleKey;
  style: BuildingStyle;
  /** Height from the ground floor to the top of the wall, metres. */
  height: number;
  wall: string;
  /** 0..1, stable per building; used for small variations. */
  seed: number;
}

export function resolveStyle(b: CampusBuilding, area: number, cx: number, cz: number): ResolvedStyle {
  const named = b.name ? BY_NAME[b.name] : undefined;
  // South of Bancroft Way everything unnamed is a city block.
  const key: StyleKey = named?.style ?? (cz > 180 && b.type === 'yes' ? 'commercial' : styleForType(b, area));
  const style: BuildingStyle = STYLES[key];
  const seed = hash2(cx * 3.1 + 17, cz * 2.7 - 5);

  let height = named?.height ?? b.height;
  if (!height) {
    if (b.levels) height = b.levels * style.floor + 0.8;
    else if (key === 'commercial') height = area < 60 ? 4.2 : 7 + Math.floor(seed * 3) * style.floor;
    else if (key === 'dorm') height = 12 + Math.floor(seed * 3) * 3;
    else if (key === 'church') height = 13;
    else if (key === 'garage') height = 12;
    else height = area < 80 ? 4.5 : 12;
  }
  // Tiny footprints cannot be towers, whatever the tags say.
  if (area < 40) height = Math.min(height, 6);

  return { key, style, height, wall: style.walls[Math.floor(seed * style.walls.length) % style.walls.length], seed };
}
