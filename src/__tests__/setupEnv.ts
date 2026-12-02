import dotenv from 'dotenv';

dotenv.config();

const testUrl =
  process.env.TEST_DATABASE_URL || 'mysql://root:@localhost:3306/kasa_shop_test';

if (!testUrl.includes('test')) {
  throw new Error(
    `Unsafe TEST_DATABASE_URL (${testUrl}): refusing to run integration tests against non-test DB.`,
  );
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = testUrl;
