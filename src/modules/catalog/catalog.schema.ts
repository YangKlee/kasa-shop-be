import { z } from 'zod';
import { PRODUCT_COLORS } from '../../utils/productColors';

const optionalNonNegInt = z.preprocess(
  (val) => {
    if (val === '' || val === null || val === undefined) return undefined;
    const num = Number(val);
    return Number.isNaN(num) ? val : num;
  },
  z.number().int('Giá phải là số nguyên.').min(0, 'Giá không được âm.').optional(),
);

const optionalProductColor = z.preprocess(
  (val) => {
    if (val === '' || val === null || val === undefined) return undefined;
    return typeof val === 'string' ? val.trim().toUpperCase() : val;
  },
  z
    .enum(PRODUCT_COLORS, {
      errorMap: () => ({ message: 'Màu sắc lọc không hợp lệ.' }),
    })
    .optional(),
);

const optionalProductColors = z.preprocess(
  (val) => {
    if (val === '' || val === null || val === undefined) return undefined;
    const rawList = Array.isArray(val) ? val : String(val).split(',');
    const normalized = Array.from(
      new Set(
        rawList
          .flatMap((entry) => String(entry).split(','))
          .map((item) => item.trim().toUpperCase())
          .filter(Boolean),
      ),
    );
    return normalized.length > 0 ? normalized : undefined;
  },
  z
    .array(
      z.enum(PRODUCT_COLORS, {
        errorMap: () => ({ message: 'Màu sắc lọc không hợp lệ.' }),
      }),
    )
    .optional(),
);

export const productQuerySchema = z
  .object({
    keyword: z.string().trim().optional(),
    category: z.string().trim().optional(),
    color: optionalProductColor,
    colors: optionalProductColors,
    minPrice: optionalNonNegInt,
    maxPrice: optionalNonNegInt,
    sort: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.enum(['newest', 'price_asc', 'price_desc']).default('newest'),
    ),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
  })
  .refine(
    (q) =>
      q.minPrice === undefined ||
      q.maxPrice === undefined ||
      q.minPrice <= q.maxPrice,
    {
      path: ['minPrice'],
      message: 'Giá tối thiểu không được lớn hơn giá tối đa.',
    },
  );

export type ProductQueryInput = z.output<typeof productQuerySchema>;
