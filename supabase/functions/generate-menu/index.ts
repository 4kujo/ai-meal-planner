// ============ Supabase Edge Function: генерация меню через LLM ============
// Секретный ключ ИИ хранится ТОЛЬКО на сервере (supabase secrets), на клиент
// не попадает. Деплой:
//   supabase secrets set OPENAI_API_KEY=sk-...
//   supabase functions deploy generate-menu --no-verify-jwt
// Полученный URL укажите во фронтенде как VITE_AI_ENDPOINT.

const SYSTEM_PROMPT = `Ты — шеф-повар и нутрициолог сервиса AI Meal Planner.
Составь план питания по настройкам пользователя (JSON). Правила:
1. Учитывай выбранные кухни (cuisines) и тематику (customTheme).
2. Исключённые продукты (excludedProducts) и категории (excludedCategories) — жёсткий запрет: они не должны встречаться ни в одном блюде.
3. Соблюдай режим питания (dietMode) и целевые КБЖУ (dailyKcal, macros).
4. Уложись в maxTimeMinutes и maxDifficulty, в бюджет (budget) и число персон (persons).
5. Верни ровно три варианта (strategies: balanced, budget, fast) на заданное число дней (days) и приёмов пищи (mealSlots).
6. Для каждого блюда: id, title, description, timeMinutes, difficulty (1-3), servings, mealSlots, tags, ingredients [{name, quantity, unit, category}], steps.
7. Ответ — ТОЛЬКО валидный JSON без пояснений.`;

const handler = async (req: Request): Promise<Response> => {
  const cors = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  };
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return new Response(JSON.stringify({ error: 'Метод не поддерживается' }), { status: 405, headers: cors });

  try {
    const { settings } = await req.json();
    const apiKey = Deno.env.get('OPENAI_API_KEY') ?? Deno.env.get('AI_API_KEY');
    const baseUrl = Deno.env.get('AI_API_BASE_URL') ?? 'https://api.openai.com/v1';
    const model = Deno.env.get('AI_MODEL') ?? 'gpt-4o-mini';
    if (!apiKey) throw new Error('Сервер не настроен: нет API-ключа ИИ');

    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0.7,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: JSON.stringify(settings) },
        ],
      }),
    });
    if (!res.ok) throw new Error(`LLM API: HTTP ${res.status}`);

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error('LLM вернул пустой ответ');

    const variants = JSON.parse(content).variants;
    if (!Array.isArray(variants) || variants.length === 0) throw new Error('Некорректный формат ответа LLM');

    return new Response(JSON.stringify({ variants }), { headers: cors });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'Ошибка генерации' }), {
      status: 500,
      headers: cors,
    });
  }
};

Deno.serve(handler);
