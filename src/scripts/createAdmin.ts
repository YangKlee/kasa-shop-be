import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import {
  emailSchema,
  passwordSchema,
  phoneSchema,
} from '../utils/validation';

const createAdminSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  fullName: z
    .string({ required_error: 'Vui lòng nhập họ tên.' })
    .trim()
    .min(2, 'Họ tên phải có ít nhất 2 ký tự.')
    .max(100, 'Họ tên tối đa 100 ký tự.'),
  phone: phoneSchema,
});

async function main() {
  const parsed = createAdminSchema.safeParse({
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
    fullName: env.ADMIN_FULL_NAME,
    phone: env.ADMIN_PHONE,
  });

  if (!parsed.success) {
    console.error('Không thể tạo tài khoản Admin do thiếu hoặc sai biến môi trường:');
    for (const issue of parsed.error.issues) {
      console.error(`- ${issue.path.join('.')}: ${issue.message}`);
    }
    console.error(
      'Hãy cấu hình ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_FULL_NAME, ADMIN_PHONE hợp lệ trong tệp .env rồi chạy lại.',
    );
    process.exitCode = 1;
    return;
  }

  const { email, password, fullName, phone } = parsed.data;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(
      `Tài khoản với email "${email}" đã tồn tại (vai trò: ${existing.role}, trạng thái: ${existing.status}). Không thực hiện ghi đè.`,
    );
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const admin = await prisma.user.create({
    data: {
      email,
      passwordHash,
      fullName,
      phone,
      role: 'ADMIN',
      status: 'ACTIVE',
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      role: true,
      status: true,
      createdAt: true,
    },
  });

  console.log('Đã tạo tài khoản Admin đầu tiên thành công:', admin);
}

main()
  .catch((err) => {
    console.error('Lỗi khi khởi tạo tài khoản Admin:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
