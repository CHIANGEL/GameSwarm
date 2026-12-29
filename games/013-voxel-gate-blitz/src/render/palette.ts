/** S018 colors in sRGB. Keep the order in sync with the core's voxel color IDs. */
export const VOXEL_COLORS = [
  0x2164d6, 0xffd230, 0xf44d59, 0x2196ff,
  0x9b5de5, 0xff8a2b, 0x3b4a66, 0x38d9ff,
] as const;

export const [cobalt, lemon, coral, blue, violet, orange, slate, cyan] = VOXEL_COLORS;
export const white = 0xffffff;
export const armor = 0x2a6fe8;
export const navy = 0x193460;
export const steel = 0x94b4d9;
export const gold = 0xffb800;
export const ice = 0xbfffff;
export const PRISM = [0xff4b86, 0xffac33, 0xfff884, 0x5affc3, cyan, 0x956bff] as const;

export const GLASS = {
  red:   { body: coral,  edge: 0xffa89d, ink: '#a92543', tint: '#ff4254' },
  blue:  { body: blue,   edge: cyan,     ink: '#124788', tint: '#0abaff' },
  bonus: { body: violet, edge: gold,     ink: '#602599', tint: '#b16aff' },
} as const;
export type GlassColor = keyof typeof GLASS;

/** Zenith and sunlit horizon for each five-level Solar Soda act. */
export const SKY_THEMES = [
  { top: '#48B4FF', horizon: '#C2ECFF' },
  { top: '#3DA9FC', horizon: '#FFF0C4' },
  { top: '#4B8BF5', horizon: '#FFD6B0' },
  { top: '#3B66E8', horizon: '#E5C7FF' },
] as const;
