// The straits and canals most seaborne oil passes through. Volumes are
// approximate million barrels per day, based on EIA data.

export interface Chokepoint {
  id: string;
  name: string;
  volumeMbd: number;
  coordinates: [number, number]; // [Longitude, Latitude] for D3.js
  description: string;
}

export const GLOBAL_CHOKEPOINTS: Chokepoint[] = [
  {
    id: 'hormuz',
    name: 'Strait of Hormuz',
    volumeMbd: 21.0,
    coordinates: [56.25, 26.56], 
    description: 'The world\'s most critical oil transit chokepoint between Oman and Iran.',
  },
  {
    id: 'malacca',
    name: 'Strait of Malacca',
    volumeMbd: 16.0,
    coordinates: [100.0, 4.0],
    description: 'Key bottleneck linking the Indian Ocean to the South China Sea and Pacific.',
  },
  {
    id: 'suez',
    name: 'Suez Canal & SUMED',
    volumeMbd: 9.0,
    coordinates: [32.3, 30.6],
    description: 'Crucial transit route between the Red Sea and the Mediterranean.',
  },
  {
    id: 'bab-el-mandeb',
    name: 'Bab el-Mandeb',
    volumeMbd: 7.0,
    coordinates: [43.3, 12.6],
    description: 'Chokepoint between the Horn of Africa and the Middle East connecting to the Red Sea.',
  },
  {
    id: 'panama',
    name: 'Panama Canal',
    volumeMbd: 1.2,
    coordinates: [-79.9, 9.1],
    description: 'Important for petroleum products connecting the Pacific and Atlantic.',
  },
];
