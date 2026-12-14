import {describe,it,expect} from 'vitest';
import {addressMatchesCity,matchesIngredient,parseProduct,rankBrands} from './magnit.mjs';
describe('реальные товары Магнита',()=>{
  it('для имбиря выбирает корень, а не аромат, сладость или другую форму',()=>{
    const names=[
      'Средство для мытья посуды Fairy Pure & Clean Бергамот и Имбирь 450мл',
      'Печенье Сдобное имбирное с корицей Хлебный спас 240г',
      'Чайный напиток имбирь-лимон Greenfield 20пак',
      'Имбирь молотый 15г', 'Имбирь маринованный 200г', 'Имбирь в сахаре 100г',
      'Микс Лимон Имбирь 250г','Карамель с имбирём','Ополаскиватель с имбирем',
      'Имбирь свежий 100г','Корень имбиря весовой','Имбирь М Свежесть 150г',
    ];
    expect(names.filter(name=>matchesIngredient('имбирь',name))).toEqual(names.slice(-3));
    expect(matchesIngredient('имбирь молотый','Приправа Имбирь молотый Индана 15г')).toBe(true);
    expect(matchesIngredient('маринованный имбирь','Имбирь маринованный 200г')).toBe(true);
    expect(matchesIngredient('корень имбиря','Имбирь маринованный 200г')).toBe(false);
  });
  it('учитывает тип продукта даже при безобидном названии',()=>{
    const product={id:'123',name:'Имбирь 400мл',price:10000,quantity:1};
    const store={code:'111'};
    expect(parseProduct({...product,categories:[115783]},product,store)).toBeNull();
    expect(parseProduct({...product,details:[{parameters:[{name:'Тип продукта',value:'Средство для мытья посуды'}]}]},product,store)).toBeNull();
  });
  it.each([
    ['лимоны','Лимонад с лимоном','Лимон М Свежесть 2шт'],
    ['яблоки','Каша детская Яблоко-Груша 200мл','Яблоки Голден'],
    ['мята','Зубная паста с мятой','Мята перечная 30г'],
    ['огурцы','Огурцы солёные 680г','Огурец среднеплодный'],
    ['бананы','Йогурт банан 200мл','Бананы'],
    ['грибы шампиньоны','Шампиньоны консервированные 400г','Шампиньоны королевские 300г'],
    ['соль','Соль для ванн','Соль Экстра 1кг'],
    ['молоко','Мыло молоко и мёд 90г','Молоко 3.2% 930г'],
    ['сахар','Сахар с корицей','Сахар белый 1кг'],
    ['творог 5%','Творог 15% 200г','Творог 5% 200г'],
  ])('отличает ингредиент %s от посторонних товаров', (ingredient,wrong,right)=>{
    expect(matchesIngredient(ingredient,wrong)).toBe(false);
    expect(matchesIngredient(ingredient,right)).toBe(true);
  });
  it('город не совпадает с названием области',()=>{
    expect(addressMatchesCity('Ульяновская обл, с Тагай, ул Крупской, д 1','Ульяновск')).toBe(false);
    expect(addressMatchesCity('Ульяновская обл, г Ульяновск, пр-кт Ульяновский, д 6','Ульяновск')).toBe(true);
    expect(addressMatchesCity('г Москва, ул Мира, д 1','Москва')).toBe(true);
  });
  it('сначала соответствие рецепту: смешанный фарш не заменяет говяжий',()=>{
    expect(matchesIngredient('фарш говяжий','Фарш говяжий Марка 400г')).toBe(true);
    expect(matchesIngredient('фарш говяжий','Фарш говяжий и свиной 400г')).toBe(false);
    expect(matchesIngredient('курица','Корм для кошек с курицей')).toBe(false);
    expect(matchesIngredient('куриное филе','Смесь на бумаге Maggi для филе куриной грудки 30г')).toBe(false);
    expect(matchesIngredient('куриное филе','Наггетсы с куриным филе 250г')).toBe(false);
    expect(matchesIngredient('куриное филе','Филе цыпленка-бройлера')).toBe(true);
    expect(matchesIngredient('картофель','Картофель фри замороженный 700г')).toBe(false);
    expect(matchesIngredient('яйца','Яйцо куриное С0 10шт')).toBe(true);
    expect(matchesIngredient('яйца','Яйцо перепелиное 10шт')).toBe(false);
    expect(matchesIngredient('молоко','Молоко кокосовое 1л')).toBe(false);
    expect(matchesIngredient('куриное филе','Снеки сухиничи из куриного филе 40г')).toBe(false);
    expect(matchesIngredient('куриное филе','Ветчина филейная из мяса птиц')).toBe(false);
    expect(matchesIngredient('картофель','Овощи с картофелем 400г')).toBe(false);
    expect(matchesIngredient('картофель','Картофель по-деревенски со специями 700г')).toBe(false);
    expect(matchesIngredient('рис','Ирис сливочный 200г')).toBe(false);
    expect(matchesIngredient('рис','Мука рисовая 500г')).toBe(false);
    expect(matchesIngredient('рис','Рис круглозерный 900г')).toBe(true);
    expect(matchesIngredient('соль','Фасоль красная 400г')).toBe(false);
    expect(matchesIngredient('сыр','Сырники творожные 300г')).toBe(false);
    expect(matchesIngredient('помидоры','Томаты черри 250г')).toBe(true);
    expect(matchesIngredient('помидоры','Соус томатный 250г')).toBe(false);
  });
  it('три марки, а не три фасовки; две оценки не побеждают тысячи',()=>{
    const base={name:'Фарш',reviewCount:10,ratingCount:1000,rating:4.8};
    const top=rankBrands([{...base,sku:'unknown',brand:'',rating:5},{...base,sku:'a',brand:'А'},{...base,sku:'a2',brand:'А',rating:4.7},{...base,sku:'b',brand:'Б'},{...base,sku:'c',brand:'В'},{...base,sku:'d',brand:'Г',rating:5,ratingCount:2}]);
    expect(top.map(p=>p.brand)).toEqual(['А','Б','В']);
  });
  it('цена из копеек и размер упаковки подтверждаются полями источника',()=>{
    const store={code:'123',city:'Ульяновск',address:'г Ульяновск'};
    const detail={id:'x',storeCode:'123',name:'Фарш Марка 450г',price:18999,quantity:4,ratings:{rating:4.8,scoresCount:200,commentsCount:30},details:[{parameters:[{name:'Бренд',value:'Марка'}]}]};
    const p=parseProduct(detail,detail,store);
    expect(p.price).toBe(189.99);expect(p.packSize).toBe(450);expect(p.city).toBe('Ульяновск');
    expect(parseProduct({...detail,storeCode:'999'},detail,store)).toBeNull();
    expect(parseProduct({...detail,name:'Товар без упаковки'},detail,store)).toBeNull();
  });
});
