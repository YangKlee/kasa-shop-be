export const PRODUCT_COLORS = [
  'BLACK',
  'WHITE',
  'PINK',
  'RED',
  'BLUE',
  'NAVY',
  'GREEN',
  'YELLOW',
  'BEIGE',
  'GRAY',
  'PURPLE',
  'BROWN',
  'TRANSPARENT',
  'MULTICOLOR',
] as const;

export type ProductColorValue = (typeof PRODUCT_COLORS)[number];
