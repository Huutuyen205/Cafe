import { pathToFileURL } from 'node:url';
import { Client } from 'pg';

// Only expired technical rows. Orders, money, shifts and the audit log are never touched. Neither are
// idempotency keys: BR-18 has no age limit, and an old request sent again must not take money twice.
const jobs = {
  sessions: `DELETE FROM sessions WHERE least(expires_at, revoked_at) < (now() AT TIME ZONE 'UTC') - interval '7 days'`,
  // An expired lock already counts as a fresh start. A running count of a real account is kept.
  loginAttempts: `DELETE FROM login_attempt_lockouts l WHERE locked_until < (now() AT TIME ZONE 'UTC') - interval '1 day'
    OR (locked_until IS NULL AND updated_at < (now() AT TIME ZONE 'UTC') - interval '30 days'
      AND NOT EXISTS (SELECT FROM users u WHERE u.username=l.username))`,
};

export async function cleanup(url: string) {
  const db = new Client({ connectionString: url });
  await db.connect();
  try {
    const removed = {} as Record<keyof typeof jobs, number>;
    for (const [name, sql] of Object.entries(jobs)) removed[name as keyof typeof jobs] = (await db.query(sql)).rowCount ?? 0;
    return removed;
  } finally { await db.end(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
  if (!url) throw new Error('Thiếu DATABASE_URL.');
  cleanup(url).then(
    r => console.log(`Đã dọn ${r.sessions} phiên cũ, ${r.loginAttempts} lần đăng nhập sai cũ.`),
    () => { console.error('Không dọn được. Kiểm tra kết nối database.'); process.exitCode = 1; });
}
