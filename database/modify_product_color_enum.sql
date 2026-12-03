-- ============================================================================
-- Kasa Shop — MySQL 8 Database Modification Script
-- Chuyển cột `products.color` sang ENUM (ProductColor) & thêm chỉ mục màu
-- Lưu ý: Tệp này áp dụng cho cơ sở dữ liệu đang được chọn (hãy chọn DB mục tiêu
-- trong HeidiSQL / phpMyAdmin hoặc chạy `mysql -u root <tên_db> < database/modify_product_color_enum.sql`).
-- ============================================================================

SET NAMES utf8mb4;

-- 1. Chuẩn hóa dữ liệu màu dạng chữ tự do hiện có sang giá trị ENUM hợp lệ (fallback 'BLACK')
UPDATE `products`
SET `color` = CASE
  WHEN UPPER(TRIM(CAST(`color` AS CHAR))) IN ('BLACK', 'WHITE', 'PINK', 'RED', 'BLUE', 'NAVY', 'GREEN', 'YELLOW', 'BEIGE', 'GRAY', 'PURPLE', 'BROWN', 'TRANSPARENT', 'MULTICOLOR')
    THEN UPPER(TRIM(CAST(`color` AS CHAR)))
  WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%trong su%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%transparent%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%clear%' THEN 'TRANSPARENT'
  WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%nhiều màu%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%nhieu mau%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%họa tiết%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%hoa tiet%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%multi%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%rainbow%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%caro%' THEN 'MULTICOLOR'
  WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%navy%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%xanh than%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%xanh đậm%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%xanh dam%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%tím than%' THEN 'NAVY'
  WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%xanh lá%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%xanh la%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%xanh rêu%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%xanh ngọc%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%mint%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%olive%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%green%' THEN 'GREEN'
  WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%xanh%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%blue%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%cyan%' THEN 'BLUE'
  WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%hồng%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%hong%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%pink%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%sakura%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%rose%' THEN 'PINK'
  WHEN LOWER(TRIM(CAST(`color` AS CHAR))) COLLATE utf8mb4_bin LIKE '%đỏ%' OR LOWER(TRIM(CAST(`color` AS CHAR))) = 'do' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%red%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%burgundy%' THEN 'RED'
  WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%vàng%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%vang%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%yellow%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%gold%' THEN 'YELLOW'
  WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%kem%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%cream%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%beige%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%ivory%' OR LOWER(TRIM(CAST(`color` AS CHAR))) = 'be' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE 'be %' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '% be' THEN 'BEIGE'
  WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%tím%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%tim%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%purple%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%lavender%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%violet%' THEN 'PURPLE'
  WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%nâu%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%nau%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%brown%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%cafe%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%cà phê%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%coffee%' THEN 'BROWN'
  WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%xám%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%xam%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%ghi%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%gray%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%grey%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%bạc%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%silver%' THEN 'GRAY'
  WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%trắng%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%trang%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%white%' THEN 'WHITE'
  WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%đen%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%den%' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE '%black%' THEN 'BLACK'
  ELSE 'BLACK'
END
WHERE `id` <> '' AND CAST(`color` AS CHAR) NOT IN ('BLACK', 'WHITE', 'PINK', 'RED', 'BLUE', 'NAVY', 'GREEN', 'YELLOW', 'BEIGE', 'GRAY', 'PURPLE', 'BROWN', 'TRANSPARENT', 'MULTICOLOR');

-- 2. Chuyển đổi kiểu cột `color` sang ENUM
ALTER TABLE `products`
    MODIFY COLUMN `color` ENUM('BLACK', 'WHITE', 'PINK', 'RED', 'BLUE', 'NAVY', 'GREEN', 'YELLOW', 'BEIGE', 'GRAY', 'PURPLE', 'BROWN', 'TRANSPARENT', 'MULTICOLOR') NOT NULL DEFAULT 'BLACK';

-- 3. Tạo chỉ mục `products_color_idx` nếu chưa tồn tại (an toàn khi chạy lại nhiều lần)
SET @kasa_color_idx_exists := (
  SELECT COUNT(*)
  FROM `information_schema`.`STATISTICS`
  WHERE `TABLE_SCHEMA` = DATABASE()
    AND `TABLE_NAME` = 'products'
    AND `INDEX_NAME` = 'products_color_idx'
);

SET @kasa_color_idx_sql := IF(
  @kasa_color_idx_exists = 0,
  'CREATE INDEX `products_color_idx` ON `products`(`color`)',
  'SELECT 1'
);

PREPARE kasa_stmt_create_color_idx FROM @kasa_color_idx_sql;
EXECUTE kasa_stmt_create_color_idx;
DEALLOCATE PREPARE kasa_stmt_create_color_idx;
