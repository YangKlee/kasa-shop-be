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
   Hoặc tạo riêng tệp `.env.development` (đã được `.gitignore` bỏ qua) cho môi trường phát triển cục bộ. Khi chạy `npm run dev` hoặc `npm run create-admin:dev` (truyền `--env=development` hoặc đặt `APP_ENV=development`), hệ thống sẽ ưu tiên nạp `.env.development` trước rồi mới fallback sang `.env`; khi chạy `npm start` hoặc `npm run create-admin` ở chế độ production, hệ thống chỉ nạp `.env`.
   Cập nhật `DATABASE_URL`, `TEST_DATABASE_URL`, các khóa `JWT_*`, thông tin ngân hàng mock (`BANK_*`) và thông tin tạo Admin đầu tiên (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FULL_NAME`, `ADMIN_PHONE`).

2. Cài đặt phụ thuộc và tạo Prisma Client:
   ```bash
   npm install
   npm run prisma:generate
   ```

3. Khởi tạo cơ sở dữ liệu trống (chọn 1 trong 2 cách):

   - **Cách 1 (Khuyến nghị — Prisma Migration):**
     Tạo hai cơ sở dữ liệu trống trên MySQL rồi chạy migration:
     ```sql
     CREATE DATABASE IF NOT EXISTS kasa_shop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
     CREATE DATABASE IF NOT EXISTS kasa_shop_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
     ```
     ```bash
     npm run prisma:deploy
     ```

   - **Cách 2 (Import trực tiếp tệp SQL thuần):**
     Sử dụng tệp [`database/kasa_shop.sql`](./database/kasa_shop.sql) (đã bao gồm `CREATE DATABASE IF NOT EXISTS kasa_shop`, `USE kasa_shop` và đủ 11 bảng + khóa ngoại, không chứa dữ liệu mẫu):
     - **HeidiSQL / phpMyAdmin / MySQL Workbench:** Mở và chạy trực tiếp tệp `database/kasa_shop.sql`.
     - **MySQL CLI:**
       ```bash
       mysql -u root < database/kasa_shop.sql
       ```

   - **Cập nhật cơ sở dữ liệu đã tồn tại lên bản nhiều màu (`product_colors`) & ENUM chất liệu tán / khung:**
     Nếu bạn đang dùng cơ sở dữ liệu đã khởi tạo trước đó (kể cả bản cũ dùng `products.color` dạng `VARCHAR` hoặc bản đã nâng cấp `products.color` sang `ENUM`), hãy chọn đúng tên database của bạn (ví dụ `kasa_shop`) và chạy tệp [`database/modify_product_multi_colors_and_materials.sql`](./database/modify_product_multi_colors_and_materials.sql) (hoặc chạy `npm run prisma:deploy` nếu quản lý bằng Prisma Migration):
     ```bash
     mysql --default-character-set=utf8mb4 -u root kasa_shop < database/modify_product_multi_colors_and_materials.sql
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
