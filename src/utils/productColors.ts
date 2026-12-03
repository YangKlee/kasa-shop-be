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

export const CANOPY_MATERIALS = [
  'PONGEE',
  'PONGEE_UV',
  'POLYESTER',
  'NYLON',
  'VINYL_BLACK',
  'PVC_TRANSPARENT',
  'OILED_PAPER',
  'SILK_LACE',
] as const;

export type CanopyMaterialValue = (typeof CANOPY_MATERIALS)[number];

export const FRAME_MATERIALS = [
  'ALUMINUM_ALLOY',
  'CARBON_FIBER',
  'FIBERGLASS',
  'STAINLESS_STEEL',
  'IRON_STEEL',
  'WOOD',
  'BAMBOO',
  'MIXED_COMPOSITE',
] as const;

export type FrameMaterialValue = (typeof FRAME_MATERIALS)[number];

const COLOR_ORDER_MAP = new Map<ProductColorValue, number>(
  PRODUCT_COLORS.map((color, idx) => [color, idx]),
);

/**
 * Normalizes product color relation rows into a deduplicated array
 * ordered according to `PRODUCT_COLORS`.
 */
export function formatProductColors(
  items: ReadonlyArray<{ color: ProductColorValue }>,
): ProductColorValue[] {
  return Array.from(new Set(items.map((item) => item.color))).sort(
    (a, b) => (COLOR_ORDER_MAP.get(a) ?? 99) - (COLOR_ORDER_MAP.get(b) ?? 99),
  );
}
