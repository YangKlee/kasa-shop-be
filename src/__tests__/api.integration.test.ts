import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { prisma } from '../config/prisma';
import * as adminUsersService from '../modules/admin/adminUsers.service';

const app = createApp();
const uploadedTestFiles: string[] = [];
const UPPERCASE_UUID_V4_REGEX =
  /^[0-9A-F]{8}-[0-9A-F]{4}-4[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/;

// Minimal valid 1x1 transparent PNG buffer
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

async function resetTestDatabase() {
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.productColorItem.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
}

async function seedAdminForTest(email = 'admin.test@kasashop.vn') {
  const passwordHash = await bcrypt.hash('Admin123!', 10);
  return prisma.user.create({
    data: {
      email,
      passwordHash,
      fullName: 'Quản trị Test',
      phone: '0909998888',
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  });
}

async function loginAs(email: string, password: string) {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password });
  expect(res.status).toBe(200);
  return res.body.data as {
    user: { id: string; email: string; role: string };
    accessToken: string;
    refreshToken: string;
  };
}

describe('Kasa Shop Backend Integration Tests (kasa_shop_test)', () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await resetTestDatabase();
    for (const filePath of uploadedTestFiles) {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    await prisma.$disconnect();
  });

  it('returns empty catalog cleanly on fresh DB without seed data and validates price range', async () => {
    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body.success).toBe(true);

    const cats = await request(app).get('/api/v1/categories');
    expect(cats.status).toBe(200);
    expect(cats.body.data).toEqual([]);

    const prods = await request(app).get('/api/v1/products');
    expect(prods.status).toBe(200);
    expect(prods.body.data.items).toEqual([]);
    expect(prods.body.data.pagination.totalItems).toBe(0);
    expect(prods.body.data.priceRange).toEqual({ min: 0, max: 1_000_000 });

    const badPrice = await request(app).get(
      '/api/v1/products?minPrice=500000&maxPrice=100000',
    );
    expect(badPrice.status).toBe(400);
    expect(badPrice.body.success).toBe(false);
  });

  it('handles register (CUSTOMER only), login, refresh token rotation, profile update, password change, and logout', async () => {
    const regRes = await request(app).post('/api/v1/auth/register').send({
      email: 'Customer1@KasaShop.vn',
      password: 'Password1',
      confirmPassword: 'Password1',
      fullName: 'Nguyễn Minh Anh',
      phone: '0912345678',
      role: 'ADMIN', // must be ignored
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.email).toBe('customer1@kasashop.vn');
    expect(regRes.body.data.user.role).toBe('CUSTOMER');
    expect(regRes.body.data.user.passwordHash).toBeUndefined();

    const dupRes = await request(app).post('/api/v1/auth/register').send({
      email: 'customer1@kasashop.vn',
      password: 'Password1',
      confirmPassword: 'Password1',
      fullName: 'Trùng Email',
      phone: '0912345679',
    });
    expect(dupRes.status).toBe(409);

    const refresh1 = regRes.body.data.refreshToken as string;
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refresh1 });
    expect(refreshRes.status).toBe(200);
    const access2 = refreshRes.body.data.accessToken as string;
    const refresh2 = refreshRes.body.data.refreshToken as string;
    expect(refresh2).not.toBe(refresh1);

    // Reusing rotated token must fail
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refresh1 });
    expect(replayRes.status).toBe(401);

    // Update profile
    const patchProfile = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${access2}`)
      .send({
        fullName: 'Nguyễn Minh Anh Updated',
        phone: '0987654321',
        defaultAddress: '128 Nguyễn Trãi, Thanh Xuân, Hà Nội',
      });
    expect(patchProfile.status).toBe(200);
    expect(patchProfile.body.data.defaultAddress).toContain('128 Nguyễn Trãi');

    // Change password revokes old refresh token & issues fresh pair
    const pwdRes = await request(app)
      .patch('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${access2}`)
      .send({
        currentPassword: 'Password1',
        newPassword: 'Password2',
        confirmNewPassword: 'Password2',
      });
    expect(pwdRes.status).toBe(200);

    const revokedAfterPwd = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refresh2 });
    expect(revokedAfterPwd.status).toBe(401);

    // Login with new password & logout
    const relogin = await loginAs('customer1@kasashop.vn', 'Password2');
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .send({ refreshToken: relogin.refreshToken });
    expect(logoutRes.status).toBe(200);

    const afterLogoutRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: relogin.refreshToken });
    expect(afterLogoutRefresh.status).toBe(401);
  });

  it('enforces RBAC, uploads product images, performs admin goods CRUD + soft-deactivate, and supports Vietnamese catalog search/filter/detail', async () => {
    await request(app).post('/api/v1/auth/register').send({
      email: 'cust@kasashop.vn',
      password: 'Password1',
      confirmPassword: 'Password1',
      fullName: 'Khách Thường',
      phone: '0911112222',
    });
    const custAuth = await loginAs('cust@kasashop.vn', 'Password1');

    await seedAdminForTest();
    const adminAuth = await loginAs('admin.test@kasashop.vn', 'Admin123!');

    // RBAC checks
    const guestAdmin = await request(app).get('/api/v1/admin/categories');
    expect(guestAdmin.status).toBe(401);
    const custAdmin = await request(app)
      .get('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${custAuth.accessToken}`);
    expect(custAdmin.status).toBe(403);

    // Upload image
    const badUpload = await request(app)
      .post('/api/v1/admin/uploads/products')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .attach('image', Buffer.from('not-an-image'), {
        filename: 'test.txt',
        contentType: 'text/plain',
      });
    expect(badUpload.status).toBe(400);

    const goodUpload = await request(app)
      .post('/api/v1/admin/uploads/products')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .attach('image', TINY_PNG, {
        filename: 'umbrella.png',
        contentType: 'image/png',
      });
    expect(goodUpload.status).toBe(201);
    expect(goodUpload.body.data.imageUrl).toMatch(/^\/uploads\/products\/.+\.png$/);
    uploadedTestFiles.push(
      path.resolve(process.cwd(), goodUpload.body.data.imageUrl.replace(/^\//, '')),
    );

    // Create categories
    const cat1 = await request(app)
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        name: 'Ô gấp gọn',
        description: 'Gấp 3 nhỏ gọn bỏ túi.',
      });
    expect(cat1.status).toBe(201);
    expect(cat1.body.data.code).toMatch(UPPERCASE_UUID_V4_REGEX);

    const catEmpty = await request(app)
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        name: 'Danh mục tạm',
        description: 'Sẽ xóa cứng',
      });
    expect(catEmpty.status).toBe(201);
    expect(catEmpty.body.data.code).toMatch(UPPERCASE_UUID_V4_REGEX);

    // Hard delete empty category
    const delEmpty = await request(app)
      .delete(`/api/v1/admin/categories/${catEmpty.body.data.id}`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`);
    expect(delEmpty.status).toBe(200);
    expect(delEmpty.body.data.mode).toBe('DELETED');

    // Create products under cat1 (mixing uploaded image & URL)
    const p1 = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        categoryId: cat1.body.data.id,
        name: 'Ô Gấp Gọn Hoa Anh Đào',
        price: 250000,
        stock: 10,
        description: 'Ô gấp 3 tự động chống thấm tốt.',
        colors: ['PINK', 'WHITE'],
        canopyMaterial: 'PONGEE',
        frameMaterial: 'ALUMINUM_ALLOY',
        dimensions: 'Mở 98cm, gấp 28cm',
        weightGrams: 320,
        images: [
          {
            imageUrl: goodUpload.body.data.imageUrl,
            isThumbnail: true,
            sortOrder: 0,
          },
          {
            imageUrl: 'https://example.com/umbrella-detail.png',
            isThumbnail: false,
            sortOrder: 1,
          },
        ],
      });
    expect(p1.status).toBe(201);
    expect(p1.body.data.skuCode).toMatch(UPPERCASE_UUID_V4_REGEX);

    const p2 = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        categoryId: cat1.body.data.id,
        name: 'Ô Chống Nắng UV Pro',
        price: 550000,
        stock: 5,
        description: 'Chống nắng UPF 50+.',
        colors: ['BEIGE'],
        canopyMaterial: 'VINYL_BLACK',
        frameMaterial: 'CARBON_FIBER',
        dimensions: 'Mở 105cm',
        weightGrams: 380,
      });
    expect(p2.status).toBe(201);
    expect(p2.body.data.skuCode).toMatch(UPPERCASE_UUID_V4_REGEX);

    // Quick stock update
    const stockRes = await request(app)
      .patch(`/api/v1/admin/products/${p1.body.data.id}/stock`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({ stock: 12 });
    expect(stockRes.status).toBe(200);
    expect(stockRes.body.data.stock).toBe(12);

    // Public catalog Vietnamese search & sort
    const searchRes = await request(app).get(
      '/api/v1/products?keyword=anh%20đào&sort=price_asc',
    );
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.items).toHaveLength(1);
    expect(searchRes.body.data.items[0].skuCode).toBe(p1.body.data.skuCode);

    // Product detail + related
    const detailRes = await request(app).get(
      `/api/v1/products/${p1.body.data.slug}`,
    );
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.product.colors).toEqual(['WHITE', 'PINK']);
    expect(detailRes.body.data.product.images).toHaveLength(2);
    expect(detailRes.body.data.relatedProducts).toHaveLength(1);
    expect(detailRes.body.data.relatedProducts[0].colors).toEqual(['BEIGE']);

    // Soft-deactivate category with products (BR-007)
    const softCat = await request(app)
      .delete(`/api/v1/admin/categories/${cat1.body.data.id}`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`);
    expect(softCat.status).toBe(200);
    expect(softCat.body.data.mode).toBe('DEACTIVATED');

    // Inactive category hides its products from storefront
    const hiddenProds = await request(app).get('/api/v1/products');
    expect(hiddenProds.body.data.items).toEqual([]);
  });

  it('merges guest cart with stock clamping, enforces atomic checkout stock & rollback, snapshot preservation, mock transfer, anti-IDOR, and order cancellation', async () => {
    await seedAdminForTest();
    const adminAuth = await loginAs('admin.test@kasashop.vn', 'Admin123!');

    const cat = (
      await request(app)
        .post('/api/v1/admin/categories')
        .set('Authorization', `Bearer ${adminAuth.accessToken}`)
        .send({
          name: 'Ô chống nắng',
          description: 'Chống tia UV',
        })
    ).body.data;

    const pLow = (
      await request(app)
        .post('/api/v1/admin/products')
        .set('Authorization', `Bearer ${adminAuth.accessToken}`)
        .send({
          categoryId: cat.id,
          name: 'Ô UV Nhỏ',
          price: 200000,
          stock: 3,
          description: 'Mô tả',
          colors: ['PINK'],
          canopyMaterial: 'PONGEE',
          frameMaterial: 'ALUMINUM_ALLOY',
          dimensions: '95cm',
          weightGrams: 290,
        })
    ).body.data;

    const pHigh = (
      await request(app)
        .post('/api/v1/admin/products')
        .set('Authorization', `Bearer ${adminAuth.accessToken}`)
        .send({
          categoryId: cat.id,
          name: 'Ô UV Cao Cấp',
          price: 550000,
          stock: 4,
          description: 'Mô tả',
          colors: ['BEIGE'],
          canopyMaterial: 'PONGEE_UV',
          frameMaterial: 'CARBON_FIBER',
          dimensions: '110cm',
          weightGrams: 400,
        })
    ).body.data;

    const pOos = (
      await request(app)
        .post('/api/v1/admin/products')
        .set('Authorization', `Bearer ${adminAuth.accessToken}`)
        .send({
          categoryId: cat.id,
          name: 'Ô Hết Hàng',
          price: 150000,
          stock: 0,
          description: 'Mô tả',
          colors: ['BLACK'],
          canopyMaterial: 'NYLON',
          frameMaterial: 'IRON_STEEL',
          dimensions: '90cm',
          weightGrams: 250,
        })
    ).body.data;

    await request(app).post('/api/v1/auth/register').send({
      email: 'buyer1@kasashop.vn',
      password: 'Password1',
      confirmPassword: 'Password1',
      fullName: 'Người Mua 1',
      phone: '0912000111',
    });
    const buyer1 = await loginAs('buyer1@kasashop.vn', 'Password1');

    await request(app).post('/api/v1/auth/register').send({
      email: 'buyer2@kasashop.vn',
      password: 'Password1',
      confirmPassword: 'Password1',
      fullName: 'Người Mua 2',
      phone: '0912000222',
    });
    const buyer2 = await loginAs('buyer2@kasashop.vn', 'Password1');

    // Merge guest cart (clamp pLow qty 10 -> 3, skip OOS)
    const mergeRes = await request(app)
      .post('/api/v1/cart/merge')
      .set('Authorization', `Bearer ${buyer1.accessToken}`)
      .send({
        items: [
          { productId: pLow.id, quantity: 10 },
          { productId: pOos.id, quantity: 1 },
        ],
      });
    expect(mergeRes.status).toBe(200);
    expect(mergeRes.body.data.warnings.length).toBeGreaterThanOrEqual(2);
    expect(mergeRes.body.data.cart.items).toHaveLength(1);
    expect(mergeRes.body.data.cart.items[0].quantity).toBe(3);

    // Clear and test shipping fee < 500k (30k) + atomic rollback when another item drops stock
    await request(app)
      .delete('/api/v1/cart')
      .set('Authorization', `Bearer ${buyer1.accessToken}`);

    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${buyer1.accessToken}`)
      .send({ productId: pLow.id, quantity: 2 }); // 400k -> ship 30k

    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${buyer1.accessToken}`)
      .send({ productId: pHigh.id, quantity: 2 });

    // Admin reduces pHigh stock to 1 behind buyer1's back
    await request(app)
      .patch(`/api/v1/admin/products/${pHigh.id}/stock`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({ stock: 1 });

    // Checkout must fail 409 & NOT deduct pLow stock (still 3)
    const failOrder = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${buyer1.accessToken}`)
      .send({
        recipientName: 'Người Mua 1',
        recipientPhone: '0912000111',
        shippingAddress: '128 Nguyễn Trãi, Hà Nội',
        paymentMethod: 'COD',
      });
    expect(failOrder.status).toBe(409);

    const pLowCheck = await prisma.product.findUniqueOrThrow({
      where: { id: pLow.id },
    });
    expect(pLowCheck.stock).toBe(3);

    // Remove pHigh so cart has 1x pLow (200k -> shipping 30k -> total 230k)
    await request(app)
      .delete(`/api/v1/cart/items/${pHigh.id}`)
      .set('Authorization', `Bearer ${buyer1.accessToken}`);
    await request(app)
      .patch(`/api/v1/cart/items/${pLow.id}`)
      .set('Authorization', `Bearer ${buyer1.accessToken}`)
      .send({ quantity: 1 });

    const preview = await request(app)
      .get('/api/v1/orders/preview')
      .set('Authorization', `Bearer ${buyer1.accessToken}`);
    expect(preview.status).toBe(200);
    expect(preview.body.data.shippingFee).toBe(30000);
    expect(preview.body.data.totalAmount).toBe(230000);

    // Place BANK_TRANSFER order
    const orderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${buyer1.accessToken}`)
      .send({
        recipientName: 'Người Mua 1',
        recipientPhone: '0912000111',
        shippingAddress: '128 Nguyễn Trãi, Hà Nội',
        paymentMethod: 'BANK_TRANSFER',
      });
    expect(orderRes.status).toBe(201);
    const createdOrder = orderRes.body.data;
    expect(createdOrder.status).toBe('PENDING');
    expect(createdOrder.payment.status).toBe('UNPAID');
    expect(createdOrder.bankTransferInfo.transferContent).toBe(
      `KASA ${createdOrder.orderCode}`,
    );

    // Stock deducted from 3 -> 2
    const afterOrderProduct = await prisma.product.findUniqueOrThrow({
      where: { id: pLow.id },
    });
    expect(afterOrderProduct.stock).toBe(2);

    // Admin updates product price/name; snapshot must stay untouched (BR-002)
    await request(app)
      .patch(`/api/v1/admin/products/${pLow.id}`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({ name: 'Ô UV Đổi Tên', price: 999000 });

    // Also deleting ordered product soft-deactivates (BR-007)
    const delOrdered = await request(app)
      .delete(`/api/v1/admin/products/${pLow.id}`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`);
    expect(delOrdered.status).toBe(200);
    expect(delOrdered.body.data.mode).toBe('DEACTIVATED');

    // Anti-IDOR check for buyer2
    const idorGet = await request(app)
      .get(`/api/v1/orders/${createdOrder.id}`)
      .set('Authorization', `Bearer ${buyer2.accessToken}`);
    expect(idorGet.status).toBe(404);

    // Buyer1 confirms bank transfer
    const confirmRes = await request(app)
      .post(`/api/v1/orders/${createdOrder.id}/confirm-transfer`)
      .set('Authorization', `Bearer ${buyer1.accessToken}`);
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.payment.status).toBe('PENDING_VERIFICATION');
    expect(confirmRes.body.data.items[0].productNameSnapshot).toBe('Ô UV Nhỏ');
    expect(confirmRes.body.data.items[0].unitPriceSnapshot).toBe(200000);

    // Duplicate confirm fails 409
    const dupConfirm = await request(app)
      .post(`/api/v1/orders/${createdOrder.id}/confirm-transfer`)
      .set('Authorization', `Bearer ${buyer1.accessToken}`);
    expect(dupConfirm.status).toBe(409);

    // Buyer1 cancels PENDING order -> stock restored from 2 -> 3
    const cancelRes = await request(app)
      .post(`/api/v1/orders/${createdOrder.id}/cancel`)
      .set('Authorization', `Bearer ${buyer1.accessToken}`)
      .send({ reason: 'Đổi ý' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('CANCELLED');

    const afterCancelProduct = await prisma.product.findUniqueOrThrow({
      where: { id: pLow.id },
    });
    expect(afterCancelProduct.stock).toBe(3);

    // Freeship >= 500k order check with pHigh (price 550k, stock 1)
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${buyer2.accessToken}`)
      .send({ productId: pHigh.id, quantity: 1 });
    const freeOrder = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${buyer2.accessToken}`)
      .send({
        recipientName: 'Người Mua 2',
        recipientPhone: '0912000222',
        shippingAddress: '45 Lê Lợi, Quy Nhơn',
        paymentMethod: 'COD',
      });
    expect(freeOrder.status).toBe(201);
    expect(freeOrder.body.data.shippingFee).toBe(0);
    expect(freeOrder.body.data.totalAmount).toBe(550000);
  });

  it('enforces admin order transitions, mock payment approvals, user lock immediate rejection, and BR-008 last-admin protection', async () => {
    const admin1 = await seedAdminForTest('admin1@kasashop.vn');
    const admin1Auth = await loginAs('admin1@kasashop.vn', 'Admin123!');

    // Create second admin + customer via adminUsers API
    const createAdmin2 = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({
        email: 'admin2@kasashop.vn',
        password: 'Password1',
        confirmPassword: 'Password1',
        fullName: 'Admin Phụ',
        phone: '0901112222',
        role: 'ADMIN',
      });
    expect(createAdmin2.status).toBe(201);
    const admin2Id = createAdmin2.body.data.id as string;

    const createCust = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({
        email: 'locked.cust@kasashop.vn',
        password: 'Password1',
        confirmPassword: 'Password1',
        fullName: 'Khách Sẽ Khóa',
        phone: '0903334444',
        role: 'CUSTOMER',
      });
    expect(createCust.status).toBe(201);
    const custId = createCust.body.data.id as string;
    const custAuth = await loginAs('locked.cust@kasashop.vn', 'Password1');

    // Lock customer -> existing access token immediately rejected 403!
    const lockCust = await request(app)
      .patch(`/api/v1/admin/users/${custId}/status`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ status: 'LOCKED' });
    expect(lockCust.status).toBe(200);

    const custMeAfterLock = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${custAuth.accessToken}`);
    expect(custMeAfterLock.status).toBe(403);

    // Self-lock and self-demote blocked (BR-008)
    const selfLock = await request(app)
      .patch(`/api/v1/admin/users/${admin1.id}/status`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ status: 'LOCKED' });
    expect(selfLock.status).toBe(400);

    const selfDemote = await request(app)
      .patch(`/api/v1/admin/users/${admin1.id}/role`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ role: 'CUSTOMER' });
    expect(selfDemote.status).toBe(400);

    // Demote admin2 succeeds because admin1 remains active
    const demoteAdmin2 = await request(app)
      .patch(`/api/v1/admin/users/${admin2Id}/role`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ role: 'CUSTOMER' });
    expect(demoteAdmin2.status).toBe(200);

    // Last active admin protection (BR-008): cannot lock or demote sole active admin1
    await expect(
      adminUsersService.updateAdminUserStatus('system-actor', admin1.id, 'LOCKED'),
    ).rejects.toThrow(/quản trị viên đang hoạt động cuối cùng/);
    await expect(
      adminUsersService.updateAdminUserRole('system-actor', admin1.id, 'CUSTOMER'),
    ).rejects.toThrow(/quản trị viên đang hoạt động cuối cùng/);

    // Unlock customer and verify BANK_TRANSFER + full SHIPPING -> COMPLETED + Admin approval
    await request(app)
      .patch(`/api/v1/admin/users/${custId}/status`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ status: 'ACTIVE' });
    const unlockedCust = await loginAs('locked.cust@kasashop.vn', 'Password1');

    const cat = (
      await request(app)
        .post('/api/v1/admin/categories')
        .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
        .send({ name: 'Ô Cán Dài', description: 'Cổ điển' })
    ).body.data;
    const prod = (
      await request(app)
        .post('/api/v1/admin/products')
        .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
        .send({
          categoryId: cat.id,
          name: 'Ô Cán Dài Gỗ',
          price: 520000,
          stock: 5,
          description: 'Mô tả',
          colors: ['BROWN'],
          canopyMaterial: 'PONGEE',
          frameMaterial: 'MIXED_COMPOSITE',
          dimensions: '112cm',
          weightGrams: 480,
        })
    ).body.data;

    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${unlockedCust.accessToken}`)
      .send({ productId: prod.id, quantity: 2 });
    const ord = (
      await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${unlockedCust.accessToken}`)
        .send({
          recipientName: 'Khách A',
          recipientPhone: '0903334444',
          shippingAddress: '10 Lê Duẩn, Quy Nhơn',
          paymentMethod: 'COD',
        })
    ).body.data;

    // Invalid jump PENDING -> COMPLETED must fail
    const badJump = await request(app)
      .patch(`/api/v1/admin/orders/${ord.id}/status`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ status: 'COMPLETED' });
    expect(badJump.status).toBe(400);

    // PENDING -> CONFIRMED
    const conf = await request(app)
      .patch(`/api/v1/admin/orders/${ord.id}/status`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ status: 'CONFIRMED' });
    expect(conf.status).toBe(200);

    // Customer cannot cancel CONFIRMED order
    const custCancelConfirmed = await request(app)
      .post(`/api/v1/orders/${ord.id}/cancel`)
      .set('Authorization', `Bearer ${unlockedCust.accessToken}`);
    expect(custCancelConfirmed.status).toBe(400);

    // Confirm COD payment (UNPAID -> PAID)
    const payCod = await request(app)
      .patch(`/api/v1/admin/orders/${ord.id}/payment`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ status: 'PAID' });
    expect(payCod.status).toBe(200);
    expect(payCod.body.data.payment.status).toBe('PAID');

    // Admin cancels CONFIRMED -> restores stock 3 -> 5, then marks REFUNDED
    const adminCancel = await request(app)
      .patch(`/api/v1/admin/orders/${ord.id}/status`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ status: 'CANCELLED', cancelReason: 'Khách đổi địa chỉ' });
    expect(adminCancel.status).toBe(200);
    const restoredProd = await prisma.product.findUniqueOrThrow({
      where: { id: prod.id },
    });
    expect(restoredProd.stock).toBe(5);

    const refundRes = await request(app)
      .patch(`/api/v1/admin/orders/${ord.id}/payment`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ status: 'REFUNDED' });
    expect(refundRes.status).toBe(200);
    expect(refundRes.body.data.payment.status).toBe('REFUNDED');

    // BANK_TRANSFER flow: UNPAID cannot skip to PAID, must confirm transfer first, then CONFIRMED -> SHIPPING -> COMPLETED
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${unlockedCust.accessToken}`)
      .send({ productId: prod.id, quantity: 1 });
    const btOrd = (
      await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${unlockedCust.accessToken}`)
        .send({
          recipientName: 'Khách A',
          recipientPhone: '0903334444',
          shippingAddress: '10 Lê Duẩn, Quy Nhơn',
          paymentMethod: 'BANK_TRANSFER',
        })
    ).body.data;

    const skipPaid = await request(app)
      .patch(`/api/v1/admin/orders/${btOrd.id}/payment`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ status: 'PAID' });
    expect(skipPaid.status).toBe(400);

    await request(app)
      .post(`/api/v1/orders/${btOrd.id}/confirm-transfer`)
      .set('Authorization', `Bearer ${unlockedCust.accessToken}`);

    const approveBt = await request(app)
      .patch(`/api/v1/admin/orders/${btOrd.id}/payment`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ status: 'PAID' });
    expect(approveBt.status).toBe(200);
    expect(approveBt.body.data.payment.status).toBe('PAID');

    await request(app)
      .patch(`/api/v1/admin/orders/${btOrd.id}/status`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ status: 'CONFIRMED' });
    await request(app)
      .patch(`/api/v1/admin/orders/${btOrd.id}/status`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ status: 'SHIPPING' });
    const completeRes = await request(app)
      .patch(`/api/v1/admin/orders/${btOrd.id}/status`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ status: 'COMPLETED' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe('COMPLETED');
  });

  it('allows admin to update another user profile (keeping email immutable) and reset passwords with refresh token revocation while blocking self-reset', async () => {
    const admin1 = await seedAdminForTest('admin.main@kasashop.vn');
    const admin1Auth = await loginAs('admin.main@kasashop.vn', 'Admin123!');

    const admin2Res = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({
        email: 'admin.sub@kasashop.vn',
        password: 'OldPassword1',
        confirmPassword: 'OldPassword1',
        fullName: 'Admin Phụ',
        phone: '0901112233',
        role: 'ADMIN',
      });
    expect(admin2Res.status).toBe(201);
    const admin2Id = admin2Res.body.data.id as string;

    const custReg = await request(app).post('/api/v1/auth/register').send({
      email: 'target.cust@kasashop.vn',
      password: 'CustOld123',
      confirmPassword: 'CustOld123',
      fullName: 'Khách Gốc',
      phone: '0912345670',
    });
    expect(custReg.status).toBe(201);
    const custId = custReg.body.data.user.id as string;
    const custAccess = custReg.body.data.accessToken as string;
    const custRefresh = custReg.body.data.refreshToken as string;

    // Customer cannot call admin profile update or password reset
    const forbiddenProfile = await request(app)
      .patch(`/api/v1/admin/users/${custId}`)
      .set('Authorization', `Bearer ${custAccess}`)
      .send({ fullName: 'Hacked', phone: '0912345670' });
    expect(forbiddenProfile.status).toBe(403);

    const forbiddenReset = await request(app)
      .patch(`/api/v1/admin/users/${custId}/password`)
      .set('Authorization', `Bearer ${custAccess}`)
      .send({ newPassword: 'NewPassword1', confirmNewPassword: 'NewPassword1' });
    expect(forbiddenReset.status).toBe(403);

    // Admin updates customer profile & attempts to pass email (must be ignored)
    const editRes = await request(app)
      .patch(`/api/v1/admin/users/${custId}`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({
        email: 'changed@example.com',
        fullName: 'Khách Đã Sửa',
        phone: '0988777666',
        defaultAddress: '200 Quang Trung, Quy Nhơn',
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.email).toBe('target.cust@kasashop.vn');
    expect(editRes.body.data.fullName).toBe('Khách Đã Sửa');
    expect(editRes.body.data.phone).toBe('0988777666');
    expect(editRes.body.data.defaultAddress).toBe('200 Quang Trung, Quy Nhơn');
    expect(editRes.body.data.passwordHash).toBeUndefined();

    // Missing user -> 404; bad phone -> 400
    const missingEdit = await request(app)
      .patch('/api/v1/admin/users/non-existent-id')
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ fullName: 'Valid Name', phone: '0988777666' });
    expect(missingEdit.status).toBe(404);

    const badPhoneEdit = await request(app)
      .patch(`/api/v1/admin/users/${custId}`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ fullName: 'Valid Name', phone: '12345' });
    expect(badPhoneEdit.status).toBe(400);

    // Self password reset on admin endpoint blocked (400)
    const selfReset = await request(app)
      .patch(`/api/v1/admin/users/${admin1.id}/password`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ newPassword: 'NewAdmin123', confirmNewPassword: 'NewAdmin123' });
    expect(selfReset.status).toBe(400);

    // Mismatched confirm password -> 400
    const mismatchReset = await request(app)
      .patch(`/api/v1/admin/users/${custId}/password`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ newPassword: 'CustNew123', confirmNewPassword: 'Different123' });
    expect(mismatchReset.status).toBe(400);

    // Admin resets customer password -> revokes old refresh token & new password works
    const resetCust = await request(app)
      .patch(`/api/v1/admin/users/${custId}/password`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ newPassword: 'CustNew123', confirmNewPassword: 'CustNew123' });
    expect(resetCust.status).toBe(200);
    expect(resetCust.body.data.passwordHash).toBeUndefined();

    const refreshAfterReset = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: custRefresh });
    expect(refreshAfterReset.status).toBe(401);

    const oldLoginFail = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'target.cust@kasashop.vn', password: 'CustOld123' });
    expect(oldLoginFail.status).toBe(401);

    await loginAs('target.cust@kasashop.vn', 'CustNew123');

    // Admin resets another ADMIN's password
    const resetAdmin2 = await request(app)
      .patch(`/api/v1/admin/users/${admin2Id}/password`)
      .set('Authorization', `Bearer ${admin1Auth.accessToken}`)
      .send({ newPassword: 'AdminNew123', confirmNewPassword: 'AdminNew123' });
    expect(resetAdmin2.status).toBe(200);
    await loginAs('admin.sub@kasashop.vn', 'AdminNew123');
  });

  it('requires confirmPassword when creating admin users and returns accurate dashboard summary stats', async () => {
    await seedAdminForTest('admin.dash@kasashop.vn');
    const adminAuth = await loginAs('admin.dash@kasashop.vn', 'Admin123!');

    // Missing confirmPassword -> 400
    const missingConfirm = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        email: 'missing.confirm@kasashop.vn',
        password: 'Password1',
        fullName: 'Thiếu Xác Nhận',
        phone: '0901234001',
        role: 'CUSTOMER',
      });
    expect(missingConfirm.status).toBe(400);

    // Mismatched confirmPassword -> 400
    const mismatchConfirm = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        email: 'mismatch.confirm@kasashop.vn',
        password: 'Password1',
        confirmPassword: 'Password2',
        fullName: 'Sai Xác Nhận',
        phone: '0901234002',
        role: 'CUSTOMER',
      });
    expect(mismatchConfirm.status).toBe(400);

    // Matching confirmPassword -> 201
    const createdCust = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        email: 'cust.dash@kasashop.vn',
        password: 'Password1',
        confirmPassword: 'Password1',
        fullName: 'Khách Dashboard',
        phone: '0901234003',
        role: 'CUSTOMER',
      });
    expect(createdCust.status).toBe(201);
    expect(createdCust.body.data.passwordHash).toBeUndefined();
    const custId = createdCust.body.data.id as string;
    const custAuth = await loginAs('cust.dash@kasashop.vn', 'Password1');

    // Also create one locked customer
    const lockedHash = await bcrypt.hash('Password1', 10);
    await prisma.user.create({
      data: {
        email: 'locked.dash@kasashop.vn',
        passwordHash: lockedHash,
        fullName: 'Khách Bị Khóa',
        phone: '0901234004',
        role: 'CUSTOMER',
        status: 'LOCKED',
      },
    });

    // Dashboard authorization checks: 401 unauthenticated, 403 customer
    const unauthDash = await request(app).get('/api/v1/admin/dashboard');
    expect(unauthDash.status).toBe(401);

    const custDash = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${custAuth.accessToken}`);
    expect(custDash.status).toBe(403);

    // Seed categories, products (including low-stock ACTIVE, high-stock ACTIVE, and low-stock INACTIVE), and orders
    const activeCat = await prisma.category.create({
      data: {
        code: 'CAT-DASH-1',
        name: 'Ô Gấp Dashboard',
        slug: 'o-gap-dashboard',
        description: 'Danh mục đang hoạt động',
        status: 'ACTIVE',
      },
    });
    await prisma.category.create({
      data: {
        code: 'CAT-DASH-2',
        name: 'Ô Ẩn Dashboard',
        slug: 'o-an-dashboard',
        description: 'Danh mục ngừng bán',
        status: 'INACTIVE',
      },
    });

    const lowStockActiveProd = await prisma.product.create({
      data: {
        categoryId: activeCat.id,
        skuCode: 'SKU-LOW-1',
        name: 'Ô Sắp Hết Hàng',
        slug: 'o-sap-het-hang',
        price: 250000,
        stock: 3,
        description: 'Sắp hết',
        canopyMaterial: 'PONGEE',
        frameMaterial: 'ALUMINUM_ALLOY',
        dimensions: '98cm',
        weightGrams: 300,
        status: 'ACTIVE',
        colors: {
          create: [{ color: 'PINK' }],
        },
        images: {
          create: [
            {
              imageUrl: '/uploads/products/low.png',
              isThumbnail: true,
              sortOrder: 0,
            },
          ],
        },
      },
    });

    await prisma.product.create({
      data: {
        categoryId: activeCat.id,
        skuCode: 'SKU-HIGH-1',
        name: 'Ô Tồn Kho Nhiều',
        slug: 'o-ton-kho-nhieu',
        price: 300000,
        stock: 20,
        description: 'Còn nhiều',
        canopyMaterial: 'PONGEE',
        frameMaterial: 'IRON_STEEL',
        dimensions: '105cm',
        weightGrams: 380,
        status: 'ACTIVE',
        colors: {
          create: [{ color: 'BEIGE' }],
        },
      },
    });

    await prisma.product.create({
      data: {
        categoryId: activeCat.id,
        skuCode: 'SKU-INACT-1',
        name: 'Ô Ngừng Bán Ít Tồn',
        slug: 'o-ngung-ban-it-ton',
        price: 180000,
        stock: 1,
        description: 'Ngừng bán',
        canopyMaterial: 'PONGEE',
        frameMaterial: 'ALUMINUM_ALLOY',
        dimensions: '95cm',
        weightGrams: 280,
        status: 'INACTIVE',
        colors: {
          create: [{ color: 'GRAY' }],
        },
      },
    });

    const t0 = new Date('2026-01-01T10:00:00.000Z');
    const t1 = new Date('2026-01-02T10:00:00.000Z');
    const t2 = new Date('2026-01-03T10:00:00.000Z');
    const t3 = new Date('2026-01-04T10:00:00.000Z');

    // 1. CONFIRMED + PAID -> counted in revenue (300,000)
    await prisma.order.create({
      data: {
        orderCode: 'KS-DASH-001',
        userId: custId,
        recipientName: 'Khách 1',
        recipientPhone: '0901234003',
        shippingAddress: 'Hà Nội',
        subtotalAmount: 270000,
        shippingFee: 30000,
        totalAmount: 300000,
        status: 'CONFIRMED',
        createdAt: t0,
        payment: {
          create: {
            method: 'BANK_TRANSFER',
            status: 'PAID',
            amount: 300000,
          },
        },
      },
    });

    // 2. COMPLETED + UNPAID (COD) -> counted in revenue (200,000)
    await prisma.order.create({
      data: {
        orderCode: 'KS-DASH-002',
        userId: custId,
        recipientName: 'Khách 2',
        recipientPhone: '0901234003',
        shippingAddress: 'Hà Nội',
        subtotalAmount: 170000,
        shippingFee: 30000,
        totalAmount: 200000,
        status: 'COMPLETED',
        createdAt: t1,
        payment: {
          create: {
            method: 'COD',
            status: 'UNPAID',
            amount: 200000,
          },
        },
      },
    });

    // 3. PENDING + UNPAID -> NOT counted in revenue
    await prisma.order.create({
      data: {
        orderCode: 'KS-DASH-003',
        userId: custId,
        recipientName: 'Khách 3',
        recipientPhone: '0901234003',
        shippingAddress: 'Hà Nội',
        subtotalAmount: 120000,
        shippingFee: 30000,
        totalAmount: 150000,
        status: 'PENDING',
        createdAt: t2,
        payment: {
          create: {
            method: 'COD',
            status: 'UNPAID',
            amount: 150000,
          },
        },
      },
    });

    // 4. CANCELLED + PAID -> NOT counted in revenue (cancelled)
    await prisma.order.create({
      data: {
        orderCode: 'KS-DASH-004',
        userId: custId,
        recipientName: 'Khách 4',
        recipientPhone: '0901234003',
        shippingAddress: 'Hà Nội',
        subtotalAmount: 500000,
        shippingFee: 0,
        totalAmount: 500000,
        status: 'CANCELLED',
        createdAt: t3,
        payment: {
          create: {
            method: 'BANK_TRANSFER',
            status: 'PAID',
            amount: 500000,
          },
        },
      },
    });

    const dashRes = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`);
    expect(dashRes.status).toBe(200);

    const summary = dashRes.body.data;
    expect(summary.revenue).toBe(500000);
    expect(summary.orders).toEqual({
      total: 4,
      pending: 1,
      confirmed: 1,
      shipping: 0,
      completed: 1,
      cancelled: 1,
    });
    expect(summary.products).toEqual({
      total: 3,
      active: 2,
      inactive: 1,
      lowStockCount: 1,
      lowStockThreshold: 5,
    });
    expect(summary.categories).toEqual({
      total: 2,
      active: 1,
    });
    expect(summary.users).toEqual({
      total: 3,
      active: 2,
      locked: 1,
      admins: 1,
      customers: 2,
    });
    expect(summary.recentOrders).toHaveLength(4);
    expect(summary.recentOrders[0].orderCode).toBe('KS-DASH-004');
    expect(summary.recentOrders[3].orderCode).toBe('KS-DASH-001');
    expect(summary.lowStockProducts).toHaveLength(1);
    expect(summary.lowStockProducts[0]).toMatchObject({
      id: lowStockActiveProd.id,
      skuCode: 'SKU-LOW-1',
      stock: 3,
      thumbnailUrl: '/uploads/products/low.png',
    });
  });

  it('auto-generates uppercase GUID codes/SKUs (immutable on update), generates unique slugs on create/rename, and sorts categories cleanly', async () => {
    await seedAdminForTest('admin.guid@kasashop.vn');
    const adminAuth = await loginAs('admin.guid@kasashop.vn', 'Admin123!');

    // 1. Category create without code/slug -> uppercase UUID v4 + Vietnamese slug
    const catCreate1 = await request(app)
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        name: 'Ô gấp gọn',
        description: 'Gấp 3 tiện lợi',
      });
    expect(catCreate1.status).toBe(201);
    const cat1 = catCreate1.body.data;
    expect(cat1.code).toMatch(UPPERCASE_UUID_V4_REGEX);
    expect(cat1.slug).toBe('o-gap-gon');

    // 2. Category create with client-supplied code/slug -> ignored by backend
    const catCreate2 = await request(app)
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        code: 'CUSTOM-CAT',
        name: 'Ô trong suốt',
        slug: 'custom-slug',
        description: 'Trong suốt thời trang',
      });
    expect(catCreate2.status).toBe(201);
    const cat2 = catCreate2.body.data;
    expect(cat2.code).toMatch(UPPERCASE_UUID_V4_REGEX);
    expect(cat2.code).not.toBe('CUSTOM-CAT');
    expect(cat2.slug).toBe('o-trong-suot');

    // 3. Duplicate exact category name -> 409
    const dupCatName = await request(app)
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        name: 'Ô gấp gọn',
        description: 'Trùng tên',
      });
    expect(dupCatName.status).toBe(409);

    // 4. Different category name producing colliding slug -> auto suffix -2
    const catSlugCollide = await request(app)
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        name: 'Ô gấp gọn!',
        description: 'Khác tên nhưng trùng slug gốc',
      });
    expect(catSlugCollide.status).toBe(201);
    expect(catSlugCollide.body.data.slug).toBe('o-gap-gon-2');

    // 5. Symbol-only category name -> 400
    const badCatName = await request(app)
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        name: '!!!',
        description: 'Tên không hợp lệ',
      });
    expect(badCatName.status).toBe(400);

    // 6. PATCH category with only code/slug -> 400
    const emptyCatPatch = await request(app)
      .patch(`/api/v1/admin/categories/${cat1.id}`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        code: 'HACK-CODE',
        slug: 'hack-slug',
      });
    expect(emptyCatPatch.status).toBe(400);

    // 7. PATCH category with unchanged name + client code/slug -> code & slug stay immutable
    const keepCatPatch = await request(app)
      .patch(`/api/v1/admin/categories/${cat1.id}`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        code: 'HACK-CODE',
        slug: 'hack-slug',
        name: 'Ô gấp gọn',
        description: 'Mô tả mới',
      });
    expect(keepCatPatch.status).toBe(200);
    expect(keepCatPatch.body.data.code).toBe(cat1.code);
    expect(keepCatPatch.body.data.slug).toBe('o-gap-gon');

    // 8. PATCH category renaming -> code immutable, slug regenerated (with suffix on collision)
    const renameCatPatch = await request(app)
      .patch(`/api/v1/admin/categories/${cat1.id}`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        code: 'HACK-CODE',
        slug: 'hack-slug',
        name: 'Ô trong suốt!',
      });
    expect(renameCatPatch.status).toBe(200);
    expect(renameCatPatch.body.data.code).toBe(cat1.code);
    expect(renameCatPatch.body.data.slug).toBe('o-trong-suot-2');

    // 9. Product create without skuCode/slug & duplicate names -> distinct GUIDs & -2/-3 slugs
    const baseProdPayload = {
      categoryId: cat1.id,
      name: 'Ô Hoa Anh Đào',
      price: 290000,
      stock: 8,
      description: 'Thiết kế hoa anh đào.',
      colors: ['PINK'],
      canopyMaterial: 'PONGEE',
      frameMaterial: 'ALUMINUM_ALLOY',
      dimensions: '98cm',
      weightGrams: 310,
    };

    const prod1Res = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send(baseProdPayload);
    expect(prod1Res.status).toBe(201);
    const prod1 = prod1Res.body.data;
    expect(prod1.skuCode).toMatch(UPPERCASE_UUID_V4_REGEX);
    expect(prod1.slug).toBe('o-hoa-anh-dao');

    const prod2Res = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        ...baseProdPayload,
        skuCode: 'CUSTOM-SKU',
        slug: 'custom-prod-slug',
      });
    expect(prod2Res.status).toBe(201);
    const prod2 = prod2Res.body.data;
    expect(prod2.skuCode).toMatch(UPPERCASE_UUID_V4_REGEX);
    expect(prod2.skuCode).not.toBe('CUSTOM-SKU');
    expect(prod2.skuCode).not.toBe(prod1.skuCode);
    expect(prod2.slug).toBe('o-hoa-anh-dao-2');

    const prod3Res = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send(baseProdPayload);
    expect(prod3Res.status).toBe(201);
    expect(prod3Res.body.data.skuCode).toMatch(UPPERCASE_UUID_V4_REGEX);
    expect(prod3Res.body.data.slug).toBe('o-hoa-anh-dao-3');

    // 10. PATCH product with only skuCode/slug -> 400
    const emptyProdPatch = await request(app)
      .patch(`/api/v1/admin/products/${prod2.id}`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        skuCode: 'HACK-SKU',
        slug: 'hack-prod-slug',
      });
    expect(emptyProdPatch.status).toBe(400);

    // 11. PATCH product changing only price (unchanged name + skuCode/slug sent) -> skuCode & slug unchanged
    const keepProdPatch = await request(app)
      .patch(`/api/v1/admin/products/${prod2.id}`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        skuCode: 'HACK-SKU',
        slug: 'hack-prod-slug',
        name: 'Ô Hoa Anh Đào',
        price: 310000,
      });
    expect(keepProdPatch.status).toBe(200);
    expect(keepProdPatch.body.data.skuCode).toBe(prod2.skuCode);
    expect(keepProdPatch.body.data.slug).toBe('o-hoa-anh-dao-2');

    // 12. PATCH product renaming -> skuCode immutable, slug regenerated
    const renameProdPatch = await request(app)
      .patch(`/api/v1/admin/products/${prod2.id}`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        skuCode: 'HACK-SKU',
        slug: 'hack-prod-slug',
        name: 'Ô Hoa Anh Đào Phiên Bản Mới',
      });
    expect(renameProdPatch.status).toBe(200);
    expect(renameProdPatch.body.data.skuCode).toBe(prod2.skuCode);
    expect(renameProdPatch.body.data.slug).toBe('o-hoa-anh-dao-phien-ban-moi');

    // 13. Category sorting: Admin createdAt DESC vs Storefront name ASC
    await prisma.category.update({
      where: { id: cat2.id },
      data: { createdAt: new Date('2025-01-01T00:00:00.000Z') },
    });
    await prisma.category.update({
      where: { id: cat1.id },
      data: { createdAt: new Date('2025-02-01T00:00:00.000Z') },
    });
    await prisma.category.update({
      where: { id: catSlugCollide.body.data.id },
      data: {
        name: 'Ô Cán Dài',
        slug: 'o-can-dai',
        createdAt: new Date('2025-03-01T00:00:00.000Z'),
      },
    });

    const adminCatsRes = await request(app)
      .get('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`);
    expect(adminCatsRes.status).toBe(200);
    expect(adminCatsRes.body.data.map((c: { name: string }) => c.name)).toEqual([
      'Ô Cán Dài',
      'Ô trong suốt!',
      'Ô trong suốt',
    ]);

    const publicCatsRes = await request(app).get('/api/v1/categories');
    expect(publicCatsRes.status).toBe(200);
    expect(publicCatsRes.body.data.map((c: { name: string }) => c.name)).toEqual([
      'Ô Cán Dài',
      'Ô trong suốt',
      'Ô trong suốt!',
    ]);
  });

  it('supports multi-color 1-SKU products (AND filter), Canopy/Frame material ENUMs (OR filter), dynamic priceRange, and no-image.svg fallback', async () => {
    await seedAdminForTest();
    const adminAuth = await loginAs('admin.test@kasashop.vn', 'Admin123!');

    const cat = (
      await request(app)
        .post('/api/v1/admin/categories')
        .set('Authorization', `Bearer ${adminAuth.accessToken}`)
        .send({ name: 'Ô Màu Sắc', description: 'Danh mục kiểm thử màu & chất liệu' })
    ).body.data;

    // 1. Reject empty colors, invalid color ENUM, and invalid canopyMaterial/frameMaterial ENUM on POST
    const emptyColorsCreate = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        categoryId: cat.id,
        name: 'Ô Thiếu Màu',
        price: 250000,
        stock: 5,
        description: 'Mô tả',
        colors: [],
        canopyMaterial: 'PONGEE',
        frameMaterial: 'ALUMINUM_ALLOY',
        dimensions: '98cm',
        weightGrams: 300,
      });
    expect(emptyColorsCreate.status).toBe(400);

    const badColorCreate = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        categoryId: cat.id,
        name: 'Ô Màu Lỗi',
        price: 250000,
        stock: 5,
        description: 'Mô tả',
        colors: ['Hồng phấn'],
        canopyMaterial: 'PONGEE',
        frameMaterial: 'ALUMINUM_ALLOY',
        dimensions: '98cm',
        weightGrams: 300,
      });
    expect(badColorCreate.status).toBe(400);

    const badCanopyCreate = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        categoryId: cat.id,
        name: 'Ô Chất Liệu Tán Lỗi',
        price: 250000,
        stock: 5,
        description: 'Mô tả',
        colors: ['BLACK'],
        canopyMaterial: 'Vải lạ',
        frameMaterial: 'ALUMINUM_ALLOY',
        dimensions: '98cm',
        weightGrams: 300,
      });
    expect(badCanopyCreate.status).toBe(400);

    const badFrameCreate = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        categoryId: cat.id,
        name: 'Ô Chất Liệu Khung Lỗi',
        price: 250000,
        stock: 5,
        description: 'Mô tả',
        colors: ['BLACK'],
        canopyMaterial: 'PONGEE',
        frameMaterial: 'Nhựa dẻo',
        dimensions: '98cm',
        weightGrams: 300,
      });
    expect(badFrameCreate.status).toBe(400);

    // 2. Create multi-color and single-color products under 1,000,000 VND (images empty -> no-image.svg)
    const prodPinkWhiteRes = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({
        categoryId: cat.id,
        name: 'Ô Phối Hồng Trắng',
        price: 250000,
        stock: 6,
        description: 'Ô phối 2 màu hồng và trắng',
        colors: ['PINK', 'WHITE', 'PINK'],
        canopyMaterial: 'PONGEE_UV',
        frameMaterial: 'CARBON_FIBER',
        dimensions: '98cm',
        weightGrams: 290,
        images: [],
      });
    expect(prodPinkWhiteRes.status).toBe(201);
    const prodPinkWhite = prodPinkWhiteRes.body.data;
    expect(prodPinkWhite.colors).toEqual(['WHITE', 'PINK']);
    expect(prodPinkWhite.canopyMaterial).toBe('PONGEE_UV');
    expect(prodPinkWhite.frameMaterial).toBe('CARBON_FIBER');

    const prodPinkOnly = (
      await request(app)
        .post('/api/v1/admin/products')
        .set('Authorization', `Bearer ${adminAuth.accessToken}`)
        .send({
          categoryId: cat.id,
          name: 'Ô Hồng Đơn Sắc',
          price: 350000,
          stock: 4,
          description: 'Ô màu hồng cổ điển',
          colors: ['PINK'],
          canopyMaterial: 'PONGEE',
          frameMaterial: 'WOOD',
          dimensions: '105cm',
          weightGrams: 390,
          images: [],
        })
    ).body.data;
    expect(prodPinkOnly.colors).toEqual(['PINK']);

    const prodWhiteBlack = (
      await request(app)
        .post('/api/v1/admin/products')
        .set('Authorization', `Bearer ${adminAuth.accessToken}`)
        .send({
          categoryId: cat.id,
          name: 'Ô Phối Đen Trắng',
          price: 420000,
          stock: 5,
          description: 'Ô đen trắng tối giản',
          colors: ['WHITE', 'BLACK'],
          canopyMaterial: 'VINYL_BLACK',
          frameMaterial: 'IRON_STEEL',
          dimensions: '102cm',
          weightGrams: 360,
          images: [],
        })
    ).body.data;
    expect(prodWhiteBlack.colors).toEqual(['BLACK', 'WHITE']);

    // PATCH validation: reject empty colors, invalid ENUMs; replace colors & materials cleanly
    const emptyPatch = await request(app)
      .patch(`/api/v1/admin/products/${prodPinkOnly.id}`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({ colors: [] });
    expect(emptyPatch.status).toBe(400);

    const badMaterialPatch = await request(app)
      .patch(`/api/v1/admin/products/${prodPinkOnly.id}`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({ canopyMaterial: 'INVALID_CANOPY' });
    expect(badMaterialPatch.status).toBe(400);

    const replaceColorPatch = await request(app)
      .patch(`/api/v1/admin/products/${prodPinkOnly.id}`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({ colors: ['PINK', 'BEIGE'] });
    expect(replaceColorPatch.status).toBe(200);
    expect(replaceColorPatch.body.data.colors).toEqual(['PINK', 'BEIGE']);

    // Reset back to PINK only for clean AND filter assertions below
    const revertPatch = await request(app)
      .patch(`/api/v1/admin/products/${prodPinkOnly.id}`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .send({ colors: ['PINK'] });
    expect(revertPatch.status).toBe(200);
    expect(revertPatch.body.data.colors).toEqual(['PINK']);

    // Admin list filter by color returns multi-color products containing that color
    const adminPinkRes = await request(app)
      .get('/api/v1/admin/products?color=PINK')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`);
    expect(adminPinkRes.status).toBe(200);
    expect(
      adminPinkRes.body.data.items.map((p: { id: string }) => p.id).sort(),
    ).toEqual([prodPinkOnly.id, prodPinkWhite.id].sort());

    // Default floor priceRange = { min: 0, max: 1_000_000 } when max <= 1,000,000
    const floorRangeRes = await request(app).get('/api/v1/products');
    expect(floorRangeRes.status).toBe(200);
    expect(floorRangeRes.body.data.priceRange).toEqual({
      min: 0,
      max: 1_000_000,
    });

    // 3. Create BLACK high-priced product (1,250,000 VND) -> priceRange.max rounds up to 1,300,000
    const prodBlackLuxury = (
      await request(app)
        .post('/api/v1/admin/products')
        .set('Authorization', `Bearer ${adminAuth.accessToken}`)
        .send({
          categoryId: cat.id,
          name: 'Ô Đen Cao Cấp',
          price: 1250000,
          stock: 3,
          description: 'Ô đen cao cấp',
          colors: ['BLACK'],
          canopyMaterial: 'VINYL_BLACK',
          frameMaterial: 'CARBON_FIBER',
          dimensions: '110cm',
          weightGrams: 420,
          images: [],
        })
    ).body.data;
    expect(prodBlackLuxury.colors).toEqual(['BLACK']);

    const dynamicRangeRes = await request(app).get('/api/v1/products');
    expect(dynamicRangeRes.status).toBe(200);
    expect(dynamicRangeRes.body.data.priceRange).toEqual({
      min: 0,
      max: 1_300_000,
    });

    // 4a. Multi-color filter uses AND logic (product must contain ALL selected colors)
    const andColorsRes = await request(app).get(
      '/api/v1/products?colors=PINK,WHITE&sort=price_asc',
    );
    expect(andColorsRes.status).toBe(200);
    expect(
      andColorsRes.body.data.items.map((p: { id: string }) => p.id),
    ).toEqual([prodPinkWhite.id]);

    const singleColorPinkRes = await request(app).get(
      '/api/v1/products?colors=PINK&sort=price_asc',
    );
    expect(singleColorPinkRes.status).toBe(200);
    expect(
      singleColorPinkRes.body.data.items.map((p: { id: string }) => p.id),
    ).toEqual([prodPinkWhite.id, prodPinkOnly.id]);

    const singleColorBlackRes = await request(app).get(
      '/api/v1/products?color=BLACK&sort=price_asc',
    );
    expect(singleColorBlackRes.status).toBe(200);
    expect(
      singleColorBlackRes.body.data.items.map((p: { id: string }) => p.id),
    ).toEqual([prodWhiteBlack.id, prodBlackLuxury.id]);

    const badColorQuery = await request(app).get(
      '/api/v1/products?colors=BLACK,INVALID',
    );
    expect(badColorQuery.status).toBe(400);

    // 4b. Material filters use OR logic within each group + combine cleanly with color AND filter
    const canopyOrRes = await request(app).get(
      '/api/v1/products?canopyMaterials=PONGEE_UV,VINYL_BLACK&sort=price_asc',
    );
    expect(canopyOrRes.status).toBe(200);
    expect(
      canopyOrRes.body.data.items.map((p: { id: string }) => p.id),
    ).toEqual([prodPinkWhite.id, prodWhiteBlack.id, prodBlackLuxury.id]);

    const frameOrRes = await request(app).get(
      '/api/v1/products?frameMaterials=CARBON_FIBER,WOOD&sort=price_asc',
    );
    expect(frameOrRes.status).toBe(200);
    expect(
      frameOrRes.body.data.items.map((p: { id: string }) => p.id),
    ).toEqual([prodPinkWhite.id, prodPinkOnly.id, prodBlackLuxury.id]);

    const combinedRes = await request(app).get(
      '/api/v1/products?colors=PINK,WHITE&canopyMaterials=PONGEE_UV&frameMaterials=CARBON_FIBER',
    );
    expect(combinedRes.status).toBe(200);
    expect(
      combinedRes.body.data.items.map((p: { id: string }) => p.id),
    ).toEqual([prodPinkWhite.id]);

    const badCanopyQuery = await request(app).get(
      '/api/v1/products?canopyMaterials=PONGEE,UNKNOWN',
    );
    expect(badCanopyQuery.status).toBe(400);

    const badFrameQuery = await request(app).get(
      '/api/v1/products?frameMaterials=WOOD,UNKNOWN',
    );
    expect(badFrameQuery.status).toBe(400);

    // Product detail returns colors[] on both product and relatedProducts
    const slugDetailRes = await request(app).get(
      `/api/v1/products/${prodPinkWhite.slug}`,
    );
    expect(slugDetailRes.status).toBe(200);
    expect(slugDetailRes.body.data.product.colors).toEqual(['WHITE', 'PINK']);
    expect(
      slugDetailRes.body.data.relatedProducts.every((item: { colors: string[] }) =>
        Array.isArray(item.colors),
      ),
    ).toBe(true);

    // 5. Product without images defaults to /images/products/no-image.svg in cart & order snapshot
    await request(app).post('/api/v1/auth/register').send({
      email: 'color.buyer@kasashop.vn',
      password: 'Password1',
      confirmPassword: 'Password1',
      fullName: 'Khách Kiểm Thử',
      phone: '0911223344',
    });
    const buyer = await loginAs('color.buyer@kasashop.vn', 'Password1');

    const cartRes = await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${buyer.accessToken}`)
      .send({ productId: prodPinkWhite.id, quantity: 1 });
    expect(cartRes.status).toBe(200);
    expect(cartRes.body.data.items[0].product.thumbnailUrl).toBe(
      '/images/products/no-image.svg',
    );

    const orderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${buyer.accessToken}`)
      .send({
        recipientName: 'Khách Kiểm Thử',
        recipientPhone: '0911223344',
        shippingAddress: '123 Nguyễn Trãi, Hà Nội',
        paymentMethod: 'COD',
      });
    expect(orderRes.status).toBe(201);
    expect(orderRes.body.data.items[0].thumbnailSnapshot).toBe(
      '/images/products/no-image.svg',
    );
  });
});
