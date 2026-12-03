-- ============================================================================
-- Kasa Shop — MySQL 8 Database Initialization Script
-- Khớp 100% lược đồ prisma/schema.prisma (không chứa dữ liệu mẫu)
-- ============================================================================

SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS `kasa_shop`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `kasa_shop`;

-- 1. Bảng người dùng (users)
CREATE TABLE IF NOT EXISTS `users` (
    `id` VARCHAR(64) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(255) NOT NULL,
    `fullName` VARCHAR(120) NOT NULL,
    `phone` VARCHAR(20) NOT NULL,
    `defaultAddress` VARCHAR(255) NULL,
    `role` ENUM('ADMIN', 'CUSTOMER') NOT NULL DEFAULT 'CUSTOMER',
    `status` ENUM('ACTIVE', 'LOCKED') NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `users_email_key`(`email`),
    INDEX `users_role_status_idx`(`role`, `status`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 2. Bảng phiên Refresh Token (refresh_tokens)
CREATE TABLE IF NOT EXISTS `refresh_tokens` (
    `id` VARCHAR(64) NOT NULL,
    `userId` VARCHAR(64) NOT NULL,
    `tokenHash` VARCHAR(191) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `revokedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `refresh_tokens_tokenHash_key`(`tokenHash`),
    INDEX `refresh_tokens_userId_idx`(`userId`),
    PRIMARY KEY (`id`),
    CONSTRAINT `refresh_tokens_userId_fkey`
        FOREIGN KEY (`userId`) REFERENCES `users`(`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 3. Bảng danh mục sản phẩm (categories)
CREATE TABLE IF NOT EXISTS `categories` (
    `id` VARCHAR(64) NOT NULL,
    `code` VARCHAR(64) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `categories_code_key`(`code`),
    UNIQUE INDEX `categories_name_key`(`name`),
    UNIQUE INDEX `categories_slug_key`(`slug`),
    INDEX `categories_status_idx`(`status`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 4. Bảng sản phẩm 1-SKU (products)
CREATE TABLE IF NOT EXISTS `products` (
    `id` VARCHAR(64) NOT NULL,
    `categoryId` VARCHAR(64) NOT NULL,
    `skuCode` VARCHAR(64) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `price` INTEGER NOT NULL,
    `stock` INTEGER NOT NULL DEFAULT 0,
    `description` TEXT NOT NULL,
    `canopyMaterial` ENUM('PONGEE', 'PONGEE_UV', 'POLYESTER', 'NYLON', 'VINYL_BLACK', 'PVC_TRANSPARENT', 'OILED_PAPER', 'SILK_LACE') NOT NULL DEFAULT 'PONGEE',
    `frameMaterial` ENUM('ALUMINUM_ALLOY', 'CARBON_FIBER', 'FIBERGLASS', 'STAINLESS_STEEL', 'IRON_STEEL', 'WOOD', 'BAMBOO', 'MIXED_COMPOSITE') NOT NULL DEFAULT 'ALUMINUM_ALLOY',
    `dimensions` VARCHAR(150) NOT NULL,
    `weightGrams` INTEGER NOT NULL,
    `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `products_skuCode_key`(`skuCode`),
    UNIQUE INDEX `products_slug_key`(`slug`),
    INDEX `products_categoryId_idx`(`categoryId`),
    INDEX `products_status_idx`(`status`),
    INDEX `products_canopyMaterial_idx`(`canopyMaterial`),
    INDEX `products_frameMaterial_idx`(`frameMaterial`),
    INDEX `products_price_idx`(`price`),
    INDEX `products_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`),
    CONSTRAINT `products_categoryId_fkey`
        FOREIGN KEY (`categoryId`) REFERENCES `categories`(`id`)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 5. Bảng màu phối của sản phẩm (product_colors)
CREATE TABLE IF NOT EXISTS `product_colors` (
    `productId` VARCHAR(64) NOT NULL,
    `color` ENUM('BLACK', 'WHITE', 'PINK', 'RED', 'BLUE', 'NAVY', 'GREEN', 'YELLOW', 'BEIGE', 'GRAY', 'PURPLE', 'BROWN', 'TRANSPARENT', 'MULTICOLOR') NOT NULL,

    INDEX `product_colors_color_idx`(`color`),
    PRIMARY KEY (`productId`, `color`),
    CONSTRAINT `product_colors_productId_fkey`
        FOREIGN KEY (`productId`) REFERENCES `products`(`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 6. Bảng hình ảnh sản phẩm (product_images)
CREATE TABLE IF NOT EXISTS `product_images` (
    `id` VARCHAR(64) NOT NULL,
    `productId` VARCHAR(64) NOT NULL,
    `imageUrl` VARCHAR(500) NOT NULL,
    `isThumbnail` BOOLEAN NOT NULL DEFAULT false,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    INDEX `product_images_productId_sortOrder_idx`(`productId`, `sortOrder`),
    PRIMARY KEY (`id`),
    CONSTRAINT `product_images_productId_fkey`
        FOREIGN KEY (`productId`) REFERENCES `products`(`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 7. Bảng giỏ hàng người dùng (carts)
CREATE TABLE IF NOT EXISTS `carts` (
    `id` VARCHAR(64) NOT NULL,
    `userId` VARCHAR(64) NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `carts_userId_key`(`userId`),
    PRIMARY KEY (`id`),
    CONSTRAINT `carts_userId_fkey`
        FOREIGN KEY (`userId`) REFERENCES `users`(`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 8. Bảng chi tiết giỏ hàng (cart_items)
CREATE TABLE IF NOT EXISTS `cart_items` (
    `id` VARCHAR(64) NOT NULL,
    `cartId` VARCHAR(64) NOT NULL,
    `productId` VARCHAR(64) NOT NULL,
    `quantity` INTEGER NOT NULL,
    `addedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `cart_items_productId_idx`(`productId`),
    UNIQUE INDEX `cart_items_cartId_productId_key`(`cartId`, `productId`),
    PRIMARY KEY (`id`),
    CONSTRAINT `cart_items_cartId_fkey`
        FOREIGN KEY (`cartId`) REFERENCES `carts`(`id`)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `cart_items_productId_fkey`
        FOREIGN KEY (`productId`) REFERENCES `products`(`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 9. Bảng đơn hàng (orders)
CREATE TABLE IF NOT EXISTS `orders` (
    `id` VARCHAR(64) NOT NULL,
    `orderCode` VARCHAR(64) NOT NULL,
    `userId` VARCHAR(64) NOT NULL,
    `recipientName` VARCHAR(120) NOT NULL,
    `recipientPhone` VARCHAR(20) NOT NULL,
    `shippingAddress` VARCHAR(255) NOT NULL,
    `note` TEXT NULL,
    `subtotalAmount` INTEGER NOT NULL,
    `shippingFee` INTEGER NOT NULL,
    `totalAmount` INTEGER NOT NULL,
    `status` ENUM('PENDING', 'CONFIRMED', 'SHIPPING', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `cancelReason` TEXT NULL,
    `cancelledAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `orders_orderCode_key`(`orderCode`),
    INDEX `orders_userId_idx`(`userId`),
    INDEX `orders_status_idx`(`status`),
    INDEX `orders_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`),
    CONSTRAINT `orders_userId_fkey`
        FOREIGN KEY (`userId`) REFERENCES `users`(`id`)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 10. Bảng chi tiết đơn hàng snapshot (order_items)
CREATE TABLE IF NOT EXISTS `order_items` (
    `id` VARCHAR(64) NOT NULL,
    `orderId` VARCHAR(64) NOT NULL,
    `productId` VARCHAR(64) NOT NULL,
    `productNameSnapshot` VARCHAR(191) NOT NULL,
    `thumbnailSnapshot` VARCHAR(500) NOT NULL,
    `unitPriceSnapshot` INTEGER NOT NULL,
    `quantity` INTEGER NOT NULL,
    `lineTotal` INTEGER NOT NULL,

    INDEX `order_items_orderId_idx`(`orderId`),
    INDEX `order_items_productId_idx`(`productId`),
    PRIMARY KEY (`id`),
    CONSTRAINT `order_items_orderId_fkey`
        FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `order_items_productId_fkey`
        FOREIGN KEY (`productId`) REFERENCES `products`(`id`)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 11. Bảng thanh toán đơn hàng (payments)
CREATE TABLE IF NOT EXISTS `payments` (
    `id` VARCHAR(64) NOT NULL,
    `orderId` VARCHAR(64) NOT NULL,
    `method` ENUM('COD', 'BANK_TRANSFER') NOT NULL,
    `status` ENUM('UNPAID', 'PENDING_VERIFICATION', 'PAID', 'REFUNDED') NOT NULL DEFAULT 'UNPAID',
    `amount` INTEGER NOT NULL,
    `transferReference` VARCHAR(120) NULL,
    `customerConfirmedAt` DATETIME(3) NULL,
    `paidAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `payments_orderId_key`(`orderId`),
    INDEX `payments_status_idx`(`status`),
    PRIMARY KEY (`id`),
    CONSTRAINT `payments_orderId_fkey`
        FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
