// Vitest setupFile, run before each test file: points DATABASE_URL at this worker's scratch database (test-database.ts).
const scratch = process.env.MEERKO_TEST_DATABASES;
if (scratch) process.env.DATABASE_URL = `${scratch}_${process.env.VITEST_POOL_ID}`;
