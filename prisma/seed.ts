import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { CreateUserSchema, PinCodeSchema } from '../src/modules/auth/schemas';
import { seedUsers } from './seed-data';

async function main() {
  const connectionString = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
  const parsed = CreateUserSchema.extend({ approvalPin: PinCodeSchema }).safeParse({
    username: process.env.BOOTSTRAP_OWNER_USERNAME,
    fullName: process.env.BOOTSTRAP_OWNER_FULL_NAME,
    password: process.env.BOOTSTRAP_OWNER_PASSWORD,
    approvalPin: process.env.BOOTSTRAP_OWNER_PIN,
    role: 'OWNER',
  });
  if (!parsed.success || !connectionString) {
    console.error('Thiếu hoặc sai cấu hình DATABASE_URL và BOOTSTRAP_OWNER_USERNAME, FULL_NAME, PASSWORD, PIN.');
    process.exitCode = 1;
    return;
  }
  const { approvalPin, ...owner } = parsed.data;
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    await seedUsers(db, [{ ...owner, pin: approvalPin }]);
  } finally {
    await db.$disconnect();
  }
}
main().catch(() => {
  console.error('Không thể tạo chủ quán. Kiểm tra kết nối và migration.');
  process.exitCode = 1;
});
