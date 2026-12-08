// ============ Supabase Edge Function: цены магазинов (шаблон) ============
// Серверный прокси для реальных каталогов/API магазинов. Ключи API хранятся
// в секретах Supabase и НЕ попадают на клиент.
// ВАЖНО: используйте только легальные источники: официальные каталоги,
// публичные API или партнёрские фиды. Ниже — заглушки с чёткой структурой,
// которую заполняет интеграция конкретной сети.

interface Item {
  name: string;
  category: string;
  quantity: number;
  unit: string;
}

const STORE_CONFIG = {
  // Пример конфигурации будущих интеграций:
  // pyaterochka:  { apiBase: Deno.env.get('PYATEROCHKA_API'),   key: Deno.env.get('PYATEROCHKA_KEY') },
  // magnit:       { apiBase: Deno.env.get('MAGNIT_API'),        key: Deno.env.get('MAGNIT_KEY') },
  // lenta:        { apiBase: Deno.env.get('LENTA_API'),         key: Deno.env.get('LENTA_KEY') },
  // chizhik:      { apiBase: Deno.env.get('CHIZHIK_API'),       key: Deno.env.get('CHIZHIK_KEY') },
} as const;

async function fetchStorePrices(storeId: string, items: Item[]) {
  // Заглушка: здесь выполняется запрос к официальному каталогу магазина,
  // сопоставление товаров (название/категория → SKU) и расчёт цен.
  // Пока интеграции нет — функция возвращает ошибку, фронтенд переключается
  // на демо-данные с пометкой DEMO.
  throw new Error(`Интеграция с магазином «${storeId}» ещё не подключена — используются демо-данные`);
}

const handler = async (req: Request): Promise<Response> => {
  const cors = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  };
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { items, opts } = await req.json();
    if (req.url.includes('/compare-single')) {
      const baskets = await Promise.all(
        Object.keys(STORE_CONFIG).map(async (storeId) => ({
          storeId,
          offers: await fetchStorePrices(storeId, items),
          dataSource: 'real',
        })),
      );
      return new Response(JSON.stringify(baskets), { headers: cors });
    }
    // /compare-split: та же логика распределения, что в src/lib/prices.ts,
    // но на реальных ценах из fetchStorePrices.
    return new Response(JSON.stringify({ allocation: [], totalCost: 0, storesUsed: 0, extraCosts: 0 }), { headers: cors });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'Ошибка' }), { status: 500, headers: cors });
  }
};

Deno.serve(handler);
