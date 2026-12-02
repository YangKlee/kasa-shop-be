# Kasa Shop — Backend RESTful API (`kasa-shop-be`)

Backend API cho hệ thống thương mại điện tử bán ô **Kasa Shop**, xây dựng bằng **Node.js + TypeScript + Express + Prisma ORM + MySQL 8** (chạy trực tiếp với MySQL Laragon cục bộ, không dùng Docker và không chứa dữ liệu mẫu).

## Yêu cầu môi trường

- **Node.js** `>= 20`
- **MySQL 8.x** (ví dụ Laragon MySQL tại `localhost:3306`)

## Cài đặt & Khởi chạy (Không dùng Docker)

1. Tạo bản sao cấu hình môi trường:
   ```bash
   cp .env.example .env
   ```
   Cập nhật `DATABASE_URL`, `TEST_DATABASE_URL`, các khóa `JWT_*`, thông tin ngân hàng mock (`BANK_*`) và thông tin tạo Admin đầu tiên (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FULL_NAME`, `ADMIN_PHONE`).

2. Tạo hai cơ sở dữ liệu trống trên MySQL:
   ```sql
   CREATE DATABASE IF NOT EXISTS kasa_shop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE DATABASE IF NOT EXISTS kasa_shop_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

3. Cài đặt phụ thuộc và chạy migration:
   ```bash
   npm install
   npm run prisma:generate
   npm run prisma:deploy
   ```

4. Tạo tài khoản Admin đầu tiên (hệ thống hoàn toàn không có dữ liệu mẫu):
   ```bash
   npm run create-admin
   ```

5. Chạy máy chủ phát triển:
   ```bash
   npm run dev
   ```

## Kiểm tra chất lượng

```bash
npm run typecheck
npm run test
npm run build
```
