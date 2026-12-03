-- ============================================================================
-- Kasa Shop — MySQL 8 Database Modification Script
-- Nâng cấp sang mô hình nhiều màu sản phẩm (`product_colors`) & ENUM chất liệu tán / khung
-- Lưu ý: Tệp này áp dụng cho cơ sở dữ liệu đang được chọn (hãy chọn DB mục tiêu
-- trong HeidiSQL / phpMyAdmin hoặc chạy:
--   mysql --default-character-set=utf8mb4 -u root <tên_db> < database/modify_product_multi_colors_and_materials.sql
-- An toàn khi chạy trên DB cũ (cả khi `products.color` còn là VARCHAR hoặc đã là ENUM)
-- và an toàn khi chạy lặp lại nhiều lần (idempotent). Không chứa dữ liệu mẫu.
-- ============================================================================

SET NAMES utf8mb4;

-- 1. Tạo bảng `product_colors` nếu chưa tồn tại
CREATE TABLE IF NOT EXISTS `product_colors` (
    `productId` VARCHAR(64) NOT NULL,
    `color` ENUM('BLACK', 'WHITE', 'PINK', 'RED', 'BLUE', 'NAVY', 'GREEN', 'YELLOW', 'BEIGE', 'GRAY', 'PURPLE', 'BROWN', 'TRANSPARENT', 'MULTICOLOR') NOT NULL,

    INDEX `product_colors_color_idx`(`color`),
    PRIMARY KEY (`productId`, `color`),
    CONSTRAINT `product_colors_productId_fkey`
        FOREIGN KEY (`productId`) REFERENCES `products`(`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 2. Nếu cột `products.color` vẫn còn tồn tại, chuyển dữ liệu màu sang `product_colors`
SET @kasa_col_color_exists := (
  SELECT COUNT(*)
  FROM `information_schema`.`COLUMNS`
  WHERE `TABLE_SCHEMA` = DATABASE()
    AND `TABLE_NAME` = 'products'
    AND `COLUMN_NAME` = 'color'
);

SET @kasa_copy_colors_sql := IF(
  @kasa_col_color_exists > 0,
  'INSERT IGNORE INTO `product_colors` (`productId`, `color`)
   SELECT `id`, CASE
     WHEN UPPER(TRIM(CAST(`color` AS CHAR))) IN (''BLACK'', ''WHITE'', ''PINK'', ''RED'', ''BLUE'', ''NAVY'', ''GREEN'', ''YELLOW'', ''BEIGE'', ''GRAY'', ''PURPLE'', ''BROWN'', ''TRANSPARENT'', ''MULTICOLOR'')
       THEN UPPER(TRIM(CAST(`color` AS CHAR)))
     WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%trong su%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%transparent%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%clear%'' THEN ''TRANSPARENT''
     WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%nhiều màu%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%nhieu mau%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%họa tiết%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%hoa tiet%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%multi%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%rainbow%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%caro%'' THEN ''MULTICOLOR''
     WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%navy%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%xanh than%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%xanh đậm%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%xanh dam%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%tím than%'' THEN ''NAVY''
     WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%xanh lá%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%xanh la%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%xanh rêu%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%xanh ngọc%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%mint%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%olive%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%green%'' THEN ''GREEN''
     WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%xanh%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%blue%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%cyan%'' THEN ''BLUE''
     WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%hồng%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%hong%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%pink%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%sakura%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%rose%'' THEN ''PINK''
     WHEN LOWER(TRIM(CAST(`color` AS CHAR))) COLLATE utf8mb4_bin LIKE ''%đỏ%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) = ''do'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%red%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%burgundy%'' THEN ''RED''
     WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%vàng%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%vang%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%yellow%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%gold%'' THEN ''YELLOW''
     WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%kem%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%cream%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%beige%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%ivory%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) = ''be'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''be %'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''% be'' THEN ''BEIGE''
     WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%tím%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%tim%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%purple%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%lavender%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%violet%'' THEN ''PURPLE''
     WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%nâu%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%nau%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%brown%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%cafe%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%cà phê%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%coffee%'' THEN ''BROWN''
     WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%xám%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%xam%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%ghi%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%gray%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%grey%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%bạc%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%silver%'' THEN ''GRAY''
     WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%trắng%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%trang%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%white%'' THEN ''WHITE''
     WHEN LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%đen%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%den%'' OR LOWER(TRIM(CAST(`color` AS CHAR))) LIKE ''%black%'' THEN ''BLACK''
     ELSE ''BLACK''
   END
   FROM `products`',
  'SELECT 1'
);

PREPARE kasa_stmt_copy_colors FROM @kasa_copy_colors_sql;
EXECUTE kasa_stmt_copy_colors;
DEALLOCATE PREPARE kasa_stmt_copy_colors;

-- 3. Đảm bảo mọi sản phẩm hiện có đều có ít nhất 1 màu trong `product_colors` (mặc định 'BLACK')
INSERT IGNORE INTO `product_colors` (`productId`, `color`)
SELECT `p`.`id`, 'BLACK'
FROM `products` `p`
LEFT JOIN `product_colors` `pc` ON `pc`.`productId` = `p`.`id`
WHERE `pc`.`productId` IS NULL;

-- 4. Gỡ chỉ mục `products_color_idx` và xóa cột `products.color` nếu còn tồn tại
SET @kasa_old_color_idx_exists := (
  SELECT COUNT(*)
  FROM `information_schema`.`STATISTICS`
  WHERE `TABLE_SCHEMA` = DATABASE()
    AND `TABLE_NAME` = 'products'
    AND `INDEX_NAME` = 'products_color_idx'
);

SET @kasa_drop_old_color_idx_sql := IF(
  @kasa_old_color_idx_exists > 0,
  'DROP INDEX `products_color_idx` ON `products`',
  'SELECT 1'
);

PREPARE kasa_stmt_drop_old_color_idx FROM @kasa_drop_old_color_idx_sql;
EXECUTE kasa_stmt_drop_old_color_idx;
DEALLOCATE PREPARE kasa_stmt_drop_old_color_idx;

SET @kasa_drop_color_col_exists := (
  SELECT COUNT(*)
  FROM `information_schema`.`COLUMNS`
  WHERE `TABLE_SCHEMA` = DATABASE()
    AND `TABLE_NAME` = 'products'
    AND `COLUMN_NAME` = 'color'
);

SET @kasa_drop_color_col_sql := IF(
  @kasa_drop_color_col_exists > 0,
  'ALTER TABLE `products` DROP COLUMN `color`',
  'SELECT 1'
);

PREPARE kasa_stmt_drop_color_col FROM @kasa_drop_color_col_sql;
EXECUTE kasa_stmt_drop_color_col;
DEALLOCATE PREPARE kasa_stmt_drop_color_col;

-- 5. Chuẩn hóa dữ liệu `canopyMaterial` cũ & chuyển sang ENUM(CanopyMaterial)
UPDATE `products`
SET `canopyMaterial` = CASE
  WHEN UPPER(TRIM(CAST(`canopyMaterial` AS CHAR))) IN ('PONGEE', 'PONGEE_UV', 'POLYESTER', 'NYLON', 'VINYL_BLACK', 'PVC_TRANSPARENT', 'OILED_PAPER', 'SILK_LACE')
    THEN UPPER(TRIM(CAST(`canopyMaterial` AS CHAR)))
  WHEN LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%vinyl%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%phủ đen%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%phu den%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%black coating%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%cản nắng%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%can nang%'
    THEN 'VINYL_BLACK'
  WHEN LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%pvc%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%poe%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%trong su%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%nhựa%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%nhua%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%transparent%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%clear%'
    THEN 'PVC_TRANSPARENT'
  WHEN LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%giấy dầu%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%giay dau%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%wagasa%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%oiled paper%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%paper%'
    THEN 'OILED_PAPER'
  WHEN LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) COLLATE utf8mb4_bin LIKE '%lụa%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%silk%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%lace%' OR CONCAT(' ', LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))), ' ') LIKE '% ren %'
    THEN 'SILK_LACE'
  WHEN LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%upf%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%uv%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%chống nắng%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%chong nang%' OR LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%sunscreen%'
    THEN 'PONGEE_UV'
  WHEN LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%polyester%'
    THEN 'POLYESTER'
  WHEN LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%nylon%'
    THEN 'NYLON'
  WHEN LOWER(TRIM(CAST(`canopyMaterial` AS CHAR))) LIKE '%pongee%'
    THEN 'PONGEE'
  ELSE 'PONGEE'
END
WHERE `id` <> ''
  AND CAST(`canopyMaterial` AS CHAR) NOT IN ('PONGEE', 'PONGEE_UV', 'POLYESTER', 'NYLON', 'VINYL_BLACK', 'PVC_TRANSPARENT', 'OILED_PAPER', 'SILK_LACE');

-- 6. Chuẩn hóa dữ liệu `frameMaterial` cũ & chuyển sang ENUM(FrameMaterial)
UPDATE `products`
SET `frameMaterial` = CASE
  WHEN UPPER(TRIM(CAST(`frameMaterial` AS CHAR))) IN ('ALUMINUM_ALLOY', 'CARBON_FIBER', 'FIBERGLASS', 'STAINLESS_STEEL', 'IRON_STEEL', 'WOOD', 'BAMBOO', 'MIXED_COMPOSITE')
    THEN UPPER(TRIM(CAST(`frameMaterial` AS CHAR)))
  WHEN LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%composite%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%kết hợp%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%ket hop%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%mixed%' OR CAST(`frameMaterial` AS CHAR) LIKE '%&%' OR CAST(`frameMaterial` AS CHAR) LIKE '%+%' OR CAST(`frameMaterial` AS CHAR) LIKE '%,%'
    THEN 'MIXED_COMPOSITE'
  WHEN LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%carbon%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%cacbon%'
    THEN 'CARBON_FIBER'
  WHEN LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%thủy tinh%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%thuy tinh%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%fiberglass%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%fiber glass%'
    THEN 'FIBERGLASS'
  WHEN LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%bamboo%' OR CONCAT(' ', LOWER(TRIM(CAST(`frameMaterial` AS CHAR))), ' ') COLLATE utf8mb4_bin LIKE '% tre %'
    THEN 'BAMBOO'
  WHEN LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) COLLATE utf8mb4_bin LIKE '%gỗ%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%wood%'
    THEN 'WOOD'
  WHEN LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%không gỉ%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%khong gi%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%inox%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%stainless%'
    THEN 'STAINLESS_STEEL'
  WHEN LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%thép%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%thep%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) COLLATE utf8mb4_bin LIKE '%sắt%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%steel%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%iron%'
    THEN 'IRON_STEEL'
  WHEN LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%nhôm%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%nhom%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%aluminum%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%aluminium%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%hợp kim%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%hop kim%' OR LOWER(TRIM(CAST(`frameMaterial` AS CHAR))) LIKE '%alloy%'
    THEN 'ALUMINUM_ALLOY'
  ELSE 'ALUMINUM_ALLOY'
END
WHERE `id` <> ''
  AND CAST(`frameMaterial` AS CHAR) NOT IN ('ALUMINUM_ALLOY', 'CARBON_FIBER', 'FIBERGLASS', 'STAINLESS_STEEL', 'IRON_STEEL', 'WOOD', 'BAMBOO', 'MIXED_COMPOSITE');

ALTER TABLE `products`
    MODIFY COLUMN `canopyMaterial` ENUM('PONGEE', 'PONGEE_UV', 'POLYESTER', 'NYLON', 'VINYL_BLACK', 'PVC_TRANSPARENT', 'OILED_PAPER', 'SILK_LACE') NOT NULL DEFAULT 'PONGEE',
    MODIFY COLUMN `frameMaterial` ENUM('ALUMINUM_ALLOY', 'CARBON_FIBER', 'FIBERGLASS', 'STAINLESS_STEEL', 'IRON_STEEL', 'WOOD', 'BAMBOO', 'MIXED_COMPOSITE') NOT NULL DEFAULT 'ALUMINUM_ALLOY';

-- 7. Tạo chỉ mục `products_canopyMaterial_idx` và `products_frameMaterial_idx` nếu chưa tồn tại
SET @kasa_canopy_idx_exists := (
  SELECT COUNT(*)
  FROM `information_schema`.`STATISTICS`
  WHERE `TABLE_SCHEMA` = DATABASE()
    AND `TABLE_NAME` = 'products'
    AND `INDEX_NAME` = 'products_canopyMaterial_idx'
);

SET @kasa_canopy_idx_sql := IF(
  @kasa_canopy_idx_exists = 0,
  'CREATE INDEX `products_canopyMaterial_idx` ON `products`(`canopyMaterial`)',
  'SELECT 1'
);

PREPARE kasa_stmt_create_canopy_idx FROM @kasa_canopy_idx_sql;
EXECUTE kasa_stmt_create_canopy_idx;
DEALLOCATE PREPARE kasa_stmt_create_canopy_idx;

SET @kasa_frame_idx_exists := (
  SELECT COUNT(*)
  FROM `information_schema`.`STATISTICS`
  WHERE `TABLE_SCHEMA` = DATABASE()
    AND `TABLE_NAME` = 'products'
    AND `INDEX_NAME` = 'products_frameMaterial_idx'
);

SET @kasa_frame_idx_sql := IF(
  @kasa_frame_idx_exists = 0,
  'CREATE INDEX `products_frameMaterial_idx` ON `products`(`frameMaterial`)',
  'SELECT 1'
);

PREPARE kasa_stmt_create_frame_idx FROM @kasa_frame_idx_sql;
EXECUTE kasa_stmt_create_frame_idx;
DEALLOCATE PREPARE kasa_stmt_create_frame_idx;
