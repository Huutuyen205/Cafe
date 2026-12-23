import { readStore } from '@/modules/store/service';
import { AppError } from '@/server/errors';
import { catalog } from './service';

// Only what a walk-in guest may see. Never spread catalog rows here: staff fields would leak.
export type PublicMenuDto = {
  store: { name: string; address: string };
  categories: { id: string; name: string; items: {
    id: string; name: string; basePrice: number; imageUrl?: string; available: boolean;
    sizes: { id: string; name: string; extraPrice: number }[];
  }[] }[];
  toppings: { id: string; name: string; price: number; available: boolean }[];
};

const SHARE_MS = 5_000; // One read serves every guest for this long.
const REST_MS = 2_000; // Pause after a failure, so guests retrying do not add load.
const QUERY_MS = 3_000; // PostgreSQL itself stops a stuck query and frees the connection.
const ANSWER_MS = 6_000; // A guest gets an answer by then, even if the connection is dead.
const ABANDON_MS = 15_000; // A read that never settles must not block the menu for good.

async function load(): Promise<PublicMenuDto> {
  const { categories, modifiers } = await catalog(false, QUERY_MS);
  const { name, address } = readStore();
  return {
    store: { name, address },
    categories: categories.filter(c => c.items.length).map(c => ({ id: c.id, name: c.name, items: c.items.map(i => ({
      id: i.id, name: i.name, ...(i.imageUrl && { imageUrl: i.imageUrl }), basePrice: i.basePrice, available: i.status === 'AVAILABLE',
      sizes: i.sizes.map(s => ({ id: s.id, name: s.name, extraPrice: s.extraPrice })),
    })) })),
    toppings: modifiers.map(m => ({ id: m.id, name: m.name, price: m.price, available: m.status === 'AVAILABLE' })),
  };
}

let latest: { menu: Promise<PublicMenuDto>; reuseUntil: number } | undefined;

// Open to anyone, so at most one read runs at a time and guests cannot take the till's connections.
function shared() {
  const startedAt = Date.now();
  if (latest && startedAt < latest.reuseUntil) return latest.menu;
  const entry = { menu: load(), reuseUntil: startedAt + ABANDON_MS };
  latest = entry;
  entry.menu.then(
    () => { entry.reuseUntil = startedAt + SHARE_MS; },
    () => { entry.reuseUntil = Date.now() + REST_MS; },
  );
  return entry.menu;
}

export async function publicMenu(answerMs = ANSWER_MS): Promise<PublicMenuDto> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(
    new AppError(503, 'MENU_BUSY', 'Thực đơn đang tải chậm. Vui lòng thử lại sau ít giây.')), answerMs); });
  try { return await Promise.race([shared(), late]); }
  finally { clearTimeout(timer); }
}
