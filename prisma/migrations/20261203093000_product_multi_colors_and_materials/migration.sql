-- CreateTable
CREATE TABLE `product_colors` (
    `productId` VARCHAR(64) NOT NULL,
    `color` ENUM('BLACK', 'WHITE', 'PINK', 'RED', 'BLUE', 'NAVY', 'GREEN', 'YELLOW', 'BEIGE', 'GRAY', 'PURPLE', 'BROWN', 'TRANSPARENT', 'MULTICOLOR') NOT NULL,

    INDEX `product_colors_color_idx`(`color`),
    PRIMARY KEY (`productId`, `color`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `product_colors` ADD CONSTRAINT `product_colors_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Migrate existing single product color into product_colors
INSERT IGNORE INTO `product_colors` (`productId`, `color`)
SELECT `id`, `color`
FROM `products`;

-- DropIndex
DROP INDEX `products_color_idx` ON `products`;

-- DropColumn
ALTER TABLE `products` DROP COLUMN `color`;

-- Normalize existing canopyMaterial text values to CanopyMaterial ENUM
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

-- Normalize existing frameMaterial text values to FrameMaterial ENUM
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

-- AlterTable
ALTER TABLE `products`
    MODIFY COLUMN `canopyMaterial` ENUM('PONGEE', 'PONGEE_UV', 'POLYESTER', 'NYLON', 'VINYL_BLACK', 'PVC_TRANSPARENT', 'OILED_PAPER', 'SILK_LACE') NOT NULL DEFAULT 'PONGEE',
    MODIFY COLUMN `frameMaterial` ENUM('ALUMINUM_ALLOY', 'CARBON_FIBER', 'FIBERGLASS', 'STAINLESS_STEEL', 'IRON_STEEL', 'WOOD', 'BAMBOO', 'MIXED_COMPOSITE') NOT NULL DEFAULT 'ALUMINUM_ALLOY';

-- CreateIndex
CREATE INDEX `products_canopyMaterial_idx` ON `products`(`canopyMaterial`);

-- CreateIndex
CREATE INDEX `products_frameMaterial_idx` ON `products`(`frameMaterial`);
