import { beforeEach, describe, expect, it } from 'vitest';
import { aggregateIngredients, buildShoppingItems } from './shopping';
import { classifyOptional } from './classifyOptional';
import { estimateConsumedCost, estimateItemTotal } from './prices';
import { getRecipe, RECIPES } from './recipesData';
import { DEFAULT_SETTINGS, type MealPlan, type PlanVariant, type Recipe, type ShoppingItem } from './types';
import { useAppStore } from './store';
import { generateVariants, regenerateDay } from './ai/demoGenerator';
import { planMetrics } from './planMetrics';
import { isCurrentProduct, purchaseForProduct } from './magnit';
import { normalizeShoppingItem, mergeShoppingRows } from './shoppingSync';

const settings={...DEFAULT_SETTINGS,days:1,persons:2};
const variant:PlanVariant={id:'v',title:'v',subtitle:'',badge:'',strategy:'balanced',source:'demo',generatedAt:'',days:[{dayIndex:0,date:'2026-12-10',meals:[{slot:'breakfast',recipeId:'cis-020'}]}]};
const plan:MealPlan={id:'plan',title:'План',createdAt:'',updatedAt:'',status:'draft',settings,variants:[variant],selectedVariantId:null};
const byId=new Map(RECIPES.map(r=>[r.id,r]));

describe('физические количества и две стоимости',()=>{
  it('пара лавровых листьев не превращается в 15 упаковок',()=>{
    const estimate=estimateItemTotal('лавровый лист','spices',2,'шт');
    expect(estimate.packsNeeded).toBe(1);
    expect(estimate.packSize).toBe(10);
  });
  it('три порции каши требуют тех же упаковок, но расход увеличивается',()=>{
    const ingredients=getRecipe('cis-020')!.ingredients;
    const scaled=ingredients.map(i=>({...i,quantity:i.quantity*1.5}));
    const purchase=ingredients.reduce((s,i)=>s+estimateItemTotal(i.name,i.category,i.quantity,i.unit).cost,0);
    const largerPurchase=scaled.reduce((s,i)=>s+estimateItemTotal(i.name,i.category,i.quantity,i.unit).cost,0);
    expect(largerPurchase).toBe(purchase);
    expect(estimateConsumedCost(scaled)).toBeCloseTo(estimateConsumedCost(ingredients)*1.5,1);
  });
  it('помидор в штуках и томаты в граммах дают одну позицию',()=>{
    const recipe:Recipe={...RECIPES[0],id:'tomato',servings:1,ingredients:[{name:'помидоры',quantity:1,unit:'шт',category:'vegetables'},{name:'томаты',quantity:120,unit:'г',category:'vegetables'}]};
    const v={...variant,days:[{...variant.days[0],meals:[{slot:'lunch' as const,recipeId:recipe.id}]}]};
    const result=aggregateIngredients(v,{...settings,persons:1},new Map([[recipe.id,recipe]]));
    expect(result).toHaveLength(1);expect(result[0].quantity).toBe(240);
  });
  it('промежуточное округление не теряет небольшие количества',()=>{
    const recipe:Recipe={...RECIPES[0],id:'salt',servings:1,ingredients:[{name:'соль',quantity:0.03,unit:'г',category:'spices'}]};
    const v={...variant,days:[{...variant.days[0],meals:[{slot:'lunch' as const,recipeId:'salt'},{slot:'dinner' as const,recipeId:'salt'}]}]};
    expect(aggregateIngredients(v,{...settings,persons:1},new Map([['salt',recipe]]))[0].quantity).toBe(0.06);
  });
});

describe('роль ингредиента в конкретном блюде',()=>{
  it('мисо-паста в мисо-супе и нори в роллах остаются основными',()=>{
    for(const [title,name]of [['Мисо-суп','мисо-паста'],['Роллы','нори']]){
      const ingredient={name,quantity:5,unit:'г',category:'sauces' as const};
      expect(classifyOptional(name,'sauces',{recipe:{title,steps:[],ingredients:[ingredient]},ingredient}).optional).toBe(false);
    }
  });
  it('явное указание роли рецептом сильнее списка редких продуктов',()=>{
    const ingredient={name:'сакэ',quantity:10,unit:'мл',category:'beverages' as const,role:'required' as const};
    expect(classifyOptional(ingredient.name,ingredient.category,{recipe:{title:'Соус',steps:[],ingredients:[ingredient]},ingredient}).optional).toBe(false);
  });
});

describe('согласованность меню и списка покупок',()=>{
  beforeEach(()=>useAppStore.setState({plans:[],shopping:{planId:null,items:[]}}));
  it('изменение порций автоматически пересчитывает покупки и сохраняет ручные товары и решения',()=>{
    const store=useAppStore.getState();store.addPlan(plan);store.confirmPlan(plan,variant);
    const milk=useAppStore.getState().shopping.items.find(i=>i.name==='молоко')!;
    const butter=useAppStore.getState().shopping.items.find(i=>i.name==='сливочное масло')!;
    store.toggleItemHome(milk.id);store.setItemOptional(butter.id,true);
    store.addManualItem({name:'Бумажные полотенца',quantity:1,unit:'шт',category:'other'});
    store.updateMeal('plan','v',0,'breakfast',{servings:3});
    const items=useAppStore.getState().shopping.items;
    expect(items.find(i=>i.name==='молоко')).toMatchObject({quantity:600,haveAtHome:true,id:milk.id});
    expect(items.find(i=>i.name==='сливочное масло')).toMatchObject({optional:true});
    expect(items.some(i=>i.manual&&i.name==='бумажные полотенца')).toBe(true);
    store.rebuildShopping();expect(useAppStore.getState().shopping.items.some(i=>i.manual)).toBe(true);
  });
  it('замена блюда удаляет старые ингредиенты и добавляет новые без ручной пересборки',()=>{
    const store=useAppStore.getState();store.addPlan(plan);store.confirmPlan(plan,variant);
    const replacement=RECIPES.find(r=>!r.ingredients.some(i=>i.name==='овсяные хлопья'))!;
    store.updateMeal('plan','v',0,'breakfast',{recipeId:replacement.id});
    expect(useAppStore.getState().shopping.items.some(i=>i.name==='овсяные хлопья')).toBe(false);
    expect(useAppStore.getState().shopping.items.every(i=>i.recipeRefs.includes(replacement.id))).toBe(true);
  });
  it('ручное удаление не отменяется пересборкой',()=>{
    const store=useAppStore.getState();store.addPlan(plan);store.confirmPlan(plan,variant);
    const item=useAppStore.getState().shopping.items[0];store.removeItem(item.id);store.rebuildShopping();
    expect(useAppStore.getState().shopping.items.some(i=>i.name===item.name)).toBe(false);
  });
  it('ручное добавление того же продукта не создаёт дубликат и сохраняет добавку',()=>{
    const store=useAppStore.getState();store.addPlan(plan);store.confirmPlan(plan,variant);
    store.addManualItem({name:'молоко',quantity:0.2,unit:'л',category:'dairy'});store.rebuildShopping();
    const milk=useAppStore.getState().shopping.items.filter(i=>i.name==='молоко');
    expect(milk).toHaveLength(1);expect(milk[0].quantity).toBe(600);
  });
  it('аналог объединяется с уже имеющейся позицией',()=>{
    useAppStore.setState({shopping:{planId:null,items:[{id:'a',name:'мирин',category:'sauces',quantity:10,unit:'мл',checked:false,haveAtHome:false,manual:true,recipeRefs:[],optional:true},{id:'b',name:'соевый соус',category:'sauces',quantity:20,unit:'мл',checked:false,haveAtHome:false,manual:true,recipeRefs:[]}]}});
    useAppStore.getState().applyItemAnalog('a','соевый соус');
    const items=useAppStore.getState().shopping.items;expect(items).toHaveLength(1);expect(items[0]).toMatchObject({name:'соевый соус',quantity:30,optional:false});
  });
});

describe('цели питания, бюджет и закреплённые блюда',()=>{
  it('изменение целей жиров и углеводов влияет на подбор',async()=>{
    const low=await generateVariants({...settings,dailyKcal:1800,macros:{protein:90,fat:35,carbs:250}},{seed:'targets'});
    const high=await generateVariants({...settings,dailyKcal:1800,macros:{protein:90,fat:100,carbs:90}},{seed:'targets'});
    const a=planMetrics(low[0],settings).days[0].nutrition;
    const b=planMetrics(high[0],settings).days[0].nutrition;
    expect(a.fat).toBeLessThan(b.fat);expect(a.carbs).toBeGreaterThan(b.carbs);
  });
  it('невыполнимый бюджет честно отмечен, достижимый проверяется по общей корзине',async()=>{
    const variants=await generateVariants({...settings,budget:1},{seed:'tiny-budget'});
    for(const v of variants)expect(v.warnings?.some(w=>w.includes('превышает бюджет'))).toBe(true);
  },15000);
  it('перегенерация дня сохраняет закреплённое блюдо и его порции',()=>{
    const pinned={...variant,days:[{...variant.days[0],meals:[{slot:'breakfast' as const,recipeId:'cis-020',servings:3,locked:true}]}]};
    const day=regenerateDay(pinned,settings,0)!;
    expect(day.meals.find(m=>m.slot==='breakfast')).toEqual(pinned.days[0].meals[0]);
  });
});

describe('цены выбранного товара',()=>{
  const product={sku:'sku',name:'Молоко 930мл',brand:'Марка',url:'https://magnit.ru/product/1',price:99.99,packSize:930,packUnit:'мл' as const,kind:'pack' as const,rating:4.8,reviewCount:50,inStock:true,updatedAt:new Date().toISOString(),city:'Ульяновск',storeCode:'store'};
  it('использует реальную цену и целые упаковки',()=>{
    expect(purchaseForProduct(product,{quantity:1000,unit:'мл',category:'dairy'})?.totalCost).toBe(199.98);
  });
  it('цена другого города или просроченная не считается актуальной',()=>{
    expect(isCurrentProduct(product,'Москва')).toBe(false);
    expect(isCurrentProduct({...product,updatedAt:'2020-01-01'},'Ульяновск')).toBe(false);
  });
  it('подтверждает цену только для выбранного магазина',()=>{
    expect(isCurrentProduct(product,'ульяновск','store')).toBe(true);
    expect(isCurrentProduct(product,'Ульяновск','other')).toBe(false);
    expect(isCurrentProduct(product,'Ульяновск')).toBe(false);
  });
  it('ручные упаковки не превращаются в условные граммы',()=>{
    const item={name:'молоко',quantity:2,unit:'уп.',category:'dairy' as const};
    expect(normalizeShoppingItem(item)).toMatchObject({quantity:2,unit:'уп.'});
    expect(estimateItemTotal(item.name,item.category,2,'уп.')).toMatchObject({known:false});
    expect(purchaseForProduct(product,item)).toMatchObject({packsNeeded:2,totalCost:199.98});
    expect(purchaseForProduct({...product,kind:'weight'},item)).toBeNull();
    const row={...item,id:'pack',checked:false,haveAtHome:false,manual:true,recipeRefs:[]};
    expect(mergeShoppingRows([row,{...row,id:'grams',quantity:1000,unit:'мл'}])).toHaveLength(2);
  });
});
