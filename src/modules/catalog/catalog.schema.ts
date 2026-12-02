import { z } from 'zod';

const optionalNonNegInt = z.preprocess(
  (val) => {
    if (val === '' || val === null || val === undefined) return undefined;
    const num = Number(val);
    return Number.isNaN(num) ? val : num;
  },
  z.number().int('Giá phải là số nguyên.').min(0, 'Giá không được âm.').optional(),
);

export const productQuerySchema = z
  .object({
    keyword: z.string().trim().optional(),
    category: z.string().trim().optional(),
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
