export type ThemeColorKey = 'red' | 'green' | 'blue' | 'amber' | 'purple' | 'cocoa';

// Shared by the stage buffers and the per-level ammo label cache.
export const MAX_VOXELS = 1300;

export interface AlchemyPalette {
  main: string;
  light: string;
  dark: string;
  deep: string;
  glow: string;
  rune: 'diamond' | 'leaf' | 'droplet' | 'star' | 'grape' | 'cocoa';
}

export const WOOD = ['#F3D3A6', '#E0B078', '#C48A52', '#8E5A31'] as const;

export const CAFE = {
  background: ['#FFF8EC', '#FFF1D9', '#FFE3BE'],
  grid: 'rgba(142, 90, 49, 0.045)',
  ink: '#4A2C2A',
  inkSoft: '#7A503C',
  wood: WOOD,
  brass: WOOD,
  floor: '#EED4B1',
  tile: '#FFF6E6',
  tileAlt: '#F7E7CE',
  bevel: '#DFC19A',
  card: '#FFFDF7',
  border: '#D7A46E',
} as const;

export const WORKSHOP = CAFE;

export const ALCHEMY_PALETTE: Record<ThemeColorKey, AlchemyPalette> = {
  red: {
    main: '#FF4D6D', light: '#FF9AB0', dark: '#D9264B', deep: '#881337',
    glow: 'rgba(255, 77, 109, 0.55)', rune: 'diamond',
  },
  green: {
    main: '#22C55E', light: '#86EFAC', dark: '#15803D', deep: '#14532D',
    glow: 'rgba(34, 197, 94, 0.55)', rune: 'leaf',
  },
  blue: {
    main: '#3B82F6', light: '#93C5FD', dark: '#1D4ED8', deep: '#1E3A8A',
    glow: 'rgba(59, 130, 246, 0.55)', rune: 'droplet',
  },
  amber: {
    main: '#F59E0B', light: '#FDE68A', dark: '#D97706', deep: '#92400E',
    glow: 'rgba(245, 158, 11, 0.55)', rune: 'star',
  },
  purple: {
    main: '#9B5DE5', light: '#D8B4FE', dark: '#7C3AED', deep: '#4C1D95',
    glow: 'rgba(155, 93, 229, 0.58)', rune: 'grape',
  },
  cocoa: {
    main: '#5E3828', light: '#B07D62', dark: '#3D2217', deep: '#23110B',
    glow: 'rgba(138, 86, 58, 0.56)', rune: 'cocoa',
  },
};

export const THEME_COLORS = Object.keys(ALCHEMY_PALETTE) as readonly ThemeColorKey[];
