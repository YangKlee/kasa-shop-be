import { z } from 'zod';
import {
  CANOPY_MATERIALS,
  FRAME_MATERIALS,
  PRODUCT_COLORS,
} from '../../utils/productColors';

const imageUrlValidator = z
  .string()
  .trim()
  .min(1, 'Đường dẫn ảnh không được để trống.')
  .max(500, 'Đường dẫn ảnh tối đa 500 ký tự.')
  .refine(
    (url) =>
      url.startsWith('/uploads/') ||
      url.startsWith('http://') ||
      url.startsWith('https://'),
    {
      message:
        'Đường dẫn ảnh phải là ảnh đã tải lên (/uploads/...) hoặc URL http(s):// hợp lệ.',
    },
  );

export const productImageInputSchema = z.object({
  imageUrl: imageUrlValidator,
  isThumbnail: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export const adminCategoryQuerySchema = z.object({
  keyword: z.string().trim().optional(),
  status: z.enum(['ALL', 'ACTIVE', 'INACTIVE']).default('ALL'),
});

export const createCategorySchema = z.object({
  name: z
    .string({ required_error: 'Vui lòng nhập tên danh mục.' })
    .trim()
    .min(2, 'Tên danh mục phải có từ 2 đến 191 ký tự.')
    .max(191, 'Tên danh mục tối đa 191 ký tự.'),
  description: z
    .string({ required_error: 'Vui lòng nhập mô tả danh mục.' })
    .trim()
    .min(1, 'Vui lòng nhập mô tả danh mục.')
    .max(2000, 'Mô tả danh mục tối đa 2000 ký tự.'),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
});

export const updateCategorySchema = createCategorySchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Không có dữ liệu nào để cập nhật.',
  });

export const adminProductQuerySchema = z.object({
  keyword: z.string().trim().optional(),
  categoryId: z.string().trim().optional(),
  color: z.preprocess(
    (val) => (val === '' || val === 'ALL' ? undefined : val),
    z
      .enum(PRODUCT_COLORS, {
        errorMap: () => ({ message: 'Màu sắc lọc không hợp lệ.' }),
      })
      .optional(),
  ),
  status: z.enum(['ALL', 'ACTIVE', 'INACTIVE']).default('ALL'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const createProductSchema = z.object({
  categoryId: z
    .string({ required_error: 'Vui lòng chọn danh mục.' })
    .trim()
    .min(1, 'Vui lòng chọn danh mục.'),
  name: z
    .string({ required_error: 'Vui lòng nhập tên sản phẩm.' })
    .trim()
    .min(2, 'Tên sản phẩm phải có từ 2 đến 191 ký tự.')
    .max(191, 'Tên sản phẩm tối đa 191 ký tự.'),
  price: z.coerce
    .number({ required_error: 'Vui lòng nhập giá bán.' })
    .int('Giá bán phải là số nguyên VND.')
    .positive('Giá bán phải lớn hơn 0.'),
  stock: z.coerce
    .number({ required_error: 'Vui lòng nhập tồn kho.' })
    .int('Tồn kho phải là số nguyên.')
    .min(0, 'Tồn kho không được nhỏ hơn 0.'),
  description: z
    .string({ required_error: 'Vui lòng nhập mô tả sản phẩm.' })
    .trim()
    .min(1, 'Vui lòng nhập mô tả sản phẩm.')
    .max(5000, 'Mô tả sản phẩm tối đa 5000 ký tự.'),
  colors: z
    .array(
      z.enum(PRODUCT_COLORS, {
        errorMap: () => ({
          message:
            'Màu sắc không hợp lệ. Vui lòng chọn màu trong danh sách cho phép.',
        }),
      }),
      {
        required_error: 'Vui lòng chọn ít nhất 1 màu sắc.',
        invalid_type_error: 'Danh sách màu sắc không hợp lệ.',
      },
    )
    .min(1, 'Vui lòng chọn ít nhất 1 màu sắc.')
    .transform((list) => Array.from(new Set(list))),
  canopyMaterial: z.enum(CANOPY_MATERIALS, {
    errorMap: () => ({
      message:
        'Chất liệu tán không hợp lệ. Vui lòng chọn trong danh sách cho phép.',
    }),
  }),
  frameMaterial: z.enum(FRAME_MATERIALS, {
    errorMap: () => ({
      message:
        'Chất liệu khung không hợp lệ. Vui lòng chọn trong danh sách cho phép.',
    }),
  }),
  dimensions: z
    .string({ required_error: 'Vui lòng nhập kích thước.' })
    .trim()
    .min(1, 'Vui lòng nhập kích thước.')
    .max(150, 'Kích thước tối đa 150 ký tự.'),
  weightGrams: z.coerce
    .number({ required_error: 'Vui lòng nhập trọng lượng (gram).' })
    .int('Trọng lượng phải là số nguyên (gram).')
    .positive('Trọng lượng phải lớn hơn 0.'),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
  images: z.array(productImageInputSchema).max(12).default([]),
});

export const updateProductSchema = createProductSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Không có dữ liệu nào để cập nhật.',
  });

export const updateProductStockSchema = z.object({
  stock: z.coerce
    .number({ required_error: 'Vui lòng nhập tồn kho.' })
    .int('Tồn kho phải là số nguyên.')
    .min(0, 'Tồn kho không được âm.'),
});

export type AdminCategoryQueryInput = z.output<typeof adminCategoryQuerySchema>;
export type CreateCategoryInput = z.output<typeof createCategorySchema>;
export type UpdateCategoryInput = z.output<typeof updateCategorySchema>;
export type AdminProductQueryInput = z.output<typeof adminProductQuerySchema>;
export type CreateProductInput = z.output<typeof createProductSchema>;
export type UpdateProductInput = z.output<typeof updateProductSchema>;
export type ProductImageInput = z.output<typeof productImageInputSchema>;
