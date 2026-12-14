import { describe, expect, it } from 'vitest';
import { aggregateIngredients, buildShoppingItems, canonicalProductName, shoppingKey } from './shopping';
import type { PlanVariant, Recipe, WizardSettings } from './types';
import { DEFAULT_SETTINGS } from './types';
import { RECIPES } from './recipesData';
import { buildMagnitTransfer } from './magnitTransfer';

function makeRecipe(id: string, ingredients: Recipe['ingredients'], servings = 1): Recipe {
  return {
    id,
    title: id,
    cuisines: ['russian'],
    description: '',
    image: '',
    timeMinutes: 20,
    difficulty: 1,
    servings,
    mealSlots: ['lunch'],
    tags: [],
    dietFlags: { highProtein: false, lowCalorie: false, lowCarb: false, lowFat: false, highFiber: false, vegetarian: false, vegan: false, glutenFree: true, lactoseFree: true },
    ingredients,
    steps: ['шаг'],
  };
}

function oneDayVariant(recipeIds: string[]): PlanVariant {
  return {
    id: 'v1',
    title: 't',
    subtitle: '',
    badge: '',
    strategy: 'balanced',
    source: 'demo',
    generatedAt: '',
    days: [{ dayIndex: 0, date: '2026-01-01', meals: recipeIds.map((recipeId) => ({ slot: 'lunch' as const, recipeId })) }],
  };
}

const PERSONS_1: WizardSettings = { ...DEFAULT_SETTINGS, persons: 1 };

it('для одной порции тыквенного супа требует 5 г корня имбиря и переносит именно корень',()=>{
  const soup=RECIPES.find(r=>r.title.startsWith('Тыквенный суп'))!;
  const items=buildShoppingItems(oneDayVariant([soup.id]),PERSONS_1,new Map([[soup.id,soup]]));
  const ginger=items.find(i=>i.name==='имбирь')!;
  expect(ginger).toMatchObject({quantity:5,unit:'г',optional:false});
  const selectedProduct={sku:'12345',name:'Корень имбиря',brand:'',price:450,packSize:1000,packUnit:'г' as const,
    kind:'weight' as const,url:'https://magnit.ru/product/12345',rating:null,reviewCount:0,inStock:true,
    updatedAt:new Date().toISOString(),city:'Ульяновск',storeCode:'997309'};
  const list=buildMagnitTransfer([{...ginger,selectedProduct}],selectedProduct.city,selectedProduct.storeCode);
  expect(list.items).toEqual([{sku:'12345',name:'Корень имбиря',kind:'weight',quantity:5}]);
});

describe('объединение одинаковых продуктов с разным написанием', () => {
  it('«куриная грудка» + «куриное филе» → одна позиция с суммарным весом', () => {
    const r1 = makeRecipe('r1', [{ name: 'куриная грудка', quantity: 300, unit: 'г', category: 'poultry' }]);
    const r2 = makeRecipe('r2', [{ name: 'куриное филе', quantity: 450, unit: 'г', category: 'poultry' }]);
    const r3 = makeRecipe('r3', [{ name: 'куриное филе', quantity: 200, unit: 'г', category: 'poultry' }]);
    const agg = aggregateIngredients(oneDayVariant(['r1', 'r2', 'r3']), PERSONS_1, new Map([['r1', r1], ['r2', r2], ['r3', r3]]));
    const chicken = agg.filter((a) => a.name === 'куриное филе');
    expect(chicken).toHaveLength(1);
    expect(chicken[0].quantity).toBe(950);
    expect(chicken[0].recipeRefs).toHaveLength(3);
  });

  it('«томаты» + «помидоры» объединяются', () => {
    const r1 = makeRecipe('r1', [{ name: 'томаты', quantity: 200, unit: 'г', category: 'vegetables' }]);
    const r2 = makeRecipe('r2', [{ name: 'помидоры', quantity: 100, unit: 'г', category: 'vegetables' }]);
    const agg = aggregateIngredients(oneDayVariant(['r1', 'r2']), PERSONS_1, new Map([['r1', r1], ['r2', r2]]));
    expect(agg.filter((a) => a.name === 'помидоры')).toHaveLength(1);
    expect(agg.find((a) => a.name === 'помидоры')!.quantity).toBe(300);
  });

  it('«лук» + «лук репчатый» объединяются', () => {
    const r1 = makeRecipe('r1', [{ name: 'лук', quantity: 1, unit: 'шт', category: 'vegetables' }]);
    const r2 = makeRecipe('r2', [{ name: 'лук репчатый', quantity: 2, unit: 'шт', category: 'vegetables' }]);
    const agg = aggregateIngredients(oneDayVariant(['r1', 'r2']), PERSONS_1, new Map([['r1', r1], ['r2', r2]]));
    const onion = agg.filter((a) => a.name === 'лук репчатый');
    expect(onion).toHaveLength(1);
    expect(onion[0].quantity).toBe(300);
    expect(onion[0].unit).toBe('г');
  });

  it('кг и г складываются с приведением к граммам', () => {
    const r1 = makeRecipe('r1', [{ name: 'куриное филе', quantity: 0.45, unit: 'кг', category: 'poultry' }]);
    const r2 = makeRecipe('r2', [{ name: 'куриное филе', quantity: 200, unit: 'г', category: 'poultry' }]);
    const agg = aggregateIngredients(oneDayVariant(['r1', 'r2']), PERSONS_1, new Map([['r1', r1], ['r2', r2]]));
    const chicken = agg.find((a) => a.name === 'куриное филе');
    expect(chicken!.quantity).toBe(650);
    expect(chicken!.unit).toBe('г');
  });

  it('похожие, но разные товары НЕ объединяются', () => {
    const r1 = makeRecipe('r1', [
      { name: 'сливочное масло', quantity: 50, unit: 'г', category: 'dairy' },
      { name: 'подсолнечное масло', quantity: 50, unit: 'г', category: 'oils' },
      { name: 'сахар', quantity: 100, unit: 'г', category: 'grains' },
      { name: 'сахарная пудра', quantity: 30, unit: 'г', category: 'grains' },
      { name: 'соевый соус', quantity: 30, unit: 'мл', category: 'sauces' },
      { name: 'устричный соус', quantity: 15, unit: 'мл', category: 'sauces' },
    ]);
    const agg = aggregateIngredients(oneDayVariant(['r1']), PERSONS_1, new Map([['r1', r1]]));
    const names = agg.map((a) => a.name);
    expect(names).toContain('сливочное масло');
    expect(names).toContain('подсолнечное масло');
    expect(names).toContain('сахар');
    expect(names).toContain('сахарная пудра');
    expect(names).toContain('соевый соус');
    expect(names).toContain('устричный соус');
    expect(agg).toHaveLength(6);
  });
});

describe('классификация: основные и опциональные товары', () => {
  it('редкие ингредиенты попадают в «Опционально» с причиной и аналогом', () => {
    const r1 = makeRecipe('r1', [
      { name: 'куриное филе', quantity: 800, unit: 'г', category: 'poultry' },
      { name: 'сакэ', quantity: 50, unit: 'мл', category: 'beverages' },
      { name: 'мирин', quantity: 30, unit: 'мл', category: 'sauces' },
      { name: 'устричный соус', quantity: 15, unit: 'мл', category: 'sauces' },
      { name: 'рисовый уксус', quantity: 20, unit: 'мл', category: 'sauces' },
    ]);
    const agg = aggregateIngredients(oneDayVariant(['r1']), PERSONS_1, new Map([['r1', r1]]));
    for (const a of agg.filter(i=>i.name!=='куриное филе')) {
      expect(a.optional).toBe(true);
      expect(a.optionalReason.length).toBeGreaterThan(5);
    }
    const mirin = agg.find((a) => a.name === 'мирин');
    expect(mirin!.optionalAnalog).toBeTruthy();
  });

  it('соль, масло и обычные соусы в малых дозах остаются основными', () => {
    const r1 = makeRecipe('r1', [
      { name: 'соль', quantity: 1, unit: 'щепотка', category: 'spices' },
      { name: 'оливковое масло', quantity: 1, unit: 'ст. л.', category: 'oils' },
      { name: 'соевый соус', quantity: 2, unit: 'ст. л.', category: 'sauces' },
      { name: 'томатная паста', quantity: 1, unit: 'ст. л.', category: 'sauces' },
    ]);
    const agg = aggregateIngredients(oneDayVariant(['r1']), PERSONS_1, new Map([['r1', r1]]));
    for (const a of agg) expect(a.optional).toBe(false);
  });

  it('вино, составляющее весь рецепт, нельзя автоматически исключать', () => {
    const r1 = makeRecipe('r1', [{ name: 'вино красное сухое', quantity: 150, unit: 'мл', category: 'beverages' }]);
    const agg = aggregateIngredients(oneDayVariant(['r1']), PERSONS_1, new Map([['r1', r1]]));
    expect(agg[0].optional).toBe(false);
  });
});

describe('canonicalProductName и ключи', () => {
  it('канонизирует известные варианты названий', () => {
    expect(canonicalProductName('куриная грудка', 'poultry')).toBe('куриное филе');
    expect(canonicalProductName('томаты', 'vegetables')).toBe('помидоры');
    expect(canonicalProductName('лук', 'vegetables')).toBe('лук репчатый');
  });

  it('не склеивает разные товары', () => {
    expect(canonicalProductName('сахарная пудра', 'grains')).toBe('сахарная пудра');
    expect(canonicalProductName('устричный соус', 'sauces')).toBe('устричный соус');
    expect(canonicalProductName('подсолнечное масло', 'oils')).toBe('подсолнечное масло');
  });

  it('ключ нормализует регистр и пробелы', () => {
    expect(shoppingKey('Куриное филе', 'г')).toBe(shoppingKey(' куриное филе ', 'г'));
    expect(shoppingKey('куриное филе', 'г')).not.toBe(shoppingKey('куриное филе', 'шт'));
  });
});

describe('buildShoppingItems', () => {
  it('создаёт элементы с корректными полями', () => {
    const r1 = makeRecipe('r1', [{ name: 'куриное филе', quantity: 300, unit: 'г', category: 'poultry' }]);
    const items = buildShoppingItems(oneDayVariant(['r1']), PERSONS_1, new Map([['r1', r1]]));
    expect(items.every((i) => !i.checked && !i.haveAtHome && !i.manual)).toBe(true);
    expect(items.every((i) => i.id.length > 0)).toBe(true);
  });

  it('применяет замену ингредиента из плана', () => {
    const r1 = makeRecipe('r1', [{ name: 'куриное филе', quantity: 300, unit: 'г', category: 'poultry' }]);
    const variant: PlanVariant = {
      ...oneDayVariant(['r1']),
      days: [
        {
          dayIndex: 0,
          date: '2026-01-01',
          meals: [{ slot: 'lunch', recipeId: 'r1', swap: { original: 'куриное филе', replacement: 'тофу' } }],
        },
      ],
    };
    const agg = aggregateIngredients(variant, PERSONS_1, new Map([['r1', r1]]));
    expect(agg.some((a) => a.name === 'тофу')).toBe(true);
    expect(agg.some((a) => a.name === 'куриное филе')).toBe(false);
  });
});
