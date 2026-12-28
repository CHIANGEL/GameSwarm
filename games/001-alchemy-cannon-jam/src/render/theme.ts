export type ThemeColorKey = 'red' | 'green' | 'blue' | 'amber';

export interface AlchemyPalette {
  main: string;
  light: string;
  dark: string;
  deep: string;
  glow: string;
  rune: 'diamond' | 'leaf' | 'droplet' | 'star';
}

export const WORKSHOP = {
  background: ['#0B1322', '#132038', '#0A101E'],
  grid: 'rgba(56, 189, 248, 0.045)',
  brass: ['#E8C57B', '#D4A359', '#9C7133', '#5B3E16'],
  floor: '#182336',
  tile: '#1F2D45',
  bevel: '#2A3B58',
} as const;

export const ALCHEMY_PALETTE: Record<ThemeColorKey, AlchemyPalette> = {
  red: {
    main: '#FF4D6D', light: '#FF8FA3', dark: '#A4133C', deep: '#590D22',
    glow: 'rgba(255, 77, 109, 0.65)', rune: 'diamond',
  },
  green: {
    main: '#2EE59D', light: '#7BF4C2', dark: '#0E8F5B', deep: '#064E3B',
    glow: 'rgba(46, 229, 157, 0.65)', rune: 'leaf',
  },
  blue: {
    main: '#38BDF8', light: '#93DFFF', dark: '#0284C7', deep: '#0C4A6E',
    glow: 'rgba(56, 189, 248, 0.65)', rune: 'droplet',
  },
  amber: {
    main: '#FBBF24', light: '#FDE68A', dark: '#B45309', deep: '#78350F',
    glow: 'rgba(251, 191, 36, 0.65)', rune: 'star',
  },
};
