// Pure matching rules shared by the public catalogue and saved shopping lists.
const normal = value => String(value ?? '').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim();
const nonFood = /(?:^|[^а-яa-z])(?:средств[ао]|мыл[оа]|гель|шампун[ья]|бальзам|лосьон|кондиционер|освежитель|ополаскиватель|дезодорант|скраб|парфюм|зубн[а-я]+ паст[аы]|салфетк[а-я]+|свеч[аи]|губк[аи]|стиральн[а-я]+|чистящ[а-я]+|очиститель|посудомоечн[а-я]+|посуд[аыуе]|мыть[ея]|стирк[аиеу]|гигиен[аыя]|для (?:ванн[а-я]*|душа|рук|лица|волос|тела|ног|кожи|кошек|собак|котят|щенков)|порошок для стирки|пена для|крем для|маска для|антисептик|дезинфицир[а-я]+|пятновыводитель|стирающ[а-я]+|зубн[а-я]+ щетк[а-я]+|духи|корм[а-я]*|fairy|palmolive|domestos)(?=$|[^а-яa-z])/;
const nonFoodDepartment = /бытовая химия|товары для дома|косметик[аи]|гигиен[аы]|зоотовары|уход за (?:телом|кожей|волосами|полостью рта)|моющие средства/;

export function isFoodProduct(name, detail) {
  const title = normal(name);
  if (!title || nonFood.test(title) || nonFoodDepartment.test(title)) return false;
  if (detail?.categories?.some(cat => String(cat?.id ?? cat) === '115783')) return false; // Dishwashing products
  const labels = (detail?.details ?? []).flatMap(group => group.parameters ?? [])
    .filter(p => /^(тип продукта|тип товара|вид товара|категория|назначение|раздел)$/i.test(p.name))
    .map(p => p.value);
  for (const cat of detail?.categories ?? []) labels.push(typeof cat === 'string' ? cat : cat?.name);
  return labels.every(label => !nonFood.test(normal(label)) && !nonFoodDepartment.test(normal(label)));
}

// Produce is often unbranded. Check the head noun and whether it is processed.
const freshNames = new Map([
  ['лимон','лимоны'], ['лайм','лаймы'], ['апельсин','апельсины'], ['банан','бананы'],
  ['яблоко','яблоки'], ['огурец','огурцы'], ['баклажан','баклажаны'], ['кабачок','кабачки'],
  ['томат','томаты','помидор','помидоры'], ['шампиньон','шампиньоны','грибы шампиньоны'],
  ['базилик','базилик свежий'], ['мята'], ['свекла'], ['малина'], ['черника'], ['клубника'],
  ['виноград'], ['авокадо'], ['чеснок'], ['морковь'], ['укроп'], ['петрушка'], ['шпинат'],
  ['кинза'], ['сельдерей'], ['розмарин'], ['брокколи'], ['гранат','гранаты'], ['картофель'],
].flatMap(names => names.map(name => [name, new RegExp('^(?:'+names.join('|')+')(?=$|[\\s,./(-])')])));
const processedProduce = /консерв|рассол|солен[ыао]|квашен|огурцы хрустящие|корнишон|молот|сушен|резаны|измельчен|протерт|засахар|карамел|джем|варенье|каша |сахар|повидло|йогурт|десерт|батончик|микс |(?:^|\s)(?:с|со|в|для) |(?:мл|литр)(?:\s|$)/;
export function isProduce(ingredient) {
  const name=normal(ingredient);
  return freshNames.has(name) || /^(?:(?:корень|свежий) )?имбир[ья](?: свежий| корень)?$/.test(name) ||
    /^(?:лук репчатый|перец болгарский|капуста белокочанная|помидоры черри|лук зеленый|салат листовой)$/.test(name);
}

// Match the product itself, not a flavour, scent or filling.
const flavourOnly = /(?:^|[\s,])(?:с |со |со вкусом |с ароматом |с добавлением |с начинкой |на основе |из )/;
const gingerForm = text => /маринован/.test(text) ? 'pickled' :
  /молот|порош/.test(text) ? 'ground' : /сушен/.test(text) ? 'dried' : 'fresh';
function matchesGinger(source, name) {
  const form = gingerForm(source);
  if (form !== gingerForm(name)) return false;
  if (/(?:лимон|сахар|напиток|чай|пряник|печенье|микс|смесь|шоколад|конфет|леденц|паста|сироп|цукат|соус|десерт|сок|мед |масло|пюре|засахар|протерт|леденец|джем|мармелад|варенье|смузи|жевательн|батончик|шот |концентрат|комбуча|вода )/.test(name)) return false;
  if (form==='fresh') {
    if (processedProduce.test(name)) return false;
    return /^(?:(?:м свежесть|свежий|свежая|овощи|корень|весовой|фасованный|органический)\s+)*(?:имбирь|имбиря)(?=$|[\s,.(\/-])/.test(name);
  }
  return /(?:^|\s)имбирь(?:\s|$|,)/.test(name);
}

// Important attributes are enforced before ranking: species, fresh/canned, fat.
export function matchesIngredient(ingredient, productName) {
  const source = normal(ingredient);
  const name = normal(productName);
  if(!source || !isFoodProduct(name))return false;
  if(/^(?:корень |свежий |маринованный |молотый |сушеный )?имбир[ья](?: (?:свежий|корень|маринованный|молотый|сушеный))?$/.test(source)) {
    return matchesGinger(source,name);
  }
  const transformations = [/корм/,/для кошек/,/для собак/,/шампунь/,/таблетк/,/ароматизатор/,/приправа/,/смесь/,/со вкусом/,/пирож/,/пельмен/,/котлет/,/чипс/,/наггетс/,/фри(?:\s|$)/,/пюре/,/маринован/,/копчен/,/обжар/,/в панировке/,/в собственном соку/,/прованск/,/с травами/,/плавлен/,/снек/,/ветчин/,/колбас/,/по-деревенски/,/со специями/,/запечен/,/сушен/];
  if(transformations.some(pattern=>pattern.test(name)&&!pattern.test(source))) return false;
  if(/молоко/.test(source) && !/сгущ|сух|кокос|овсян|минд|соев|шоколад/.test(source) && /сгущ|сух|кокос|овсян|минд|соев|шоколад/.test(name)) return false;
  if(/яйц/.test(source) && !/перепел/.test(source) && /перепел/.test(name)) return false;
  if(/филе/.test(source) && !/^(?:(?:куриное|индейки|грудки) )?филе(?:\s|$)/.test(name)) return false;
  if(source==='рис' && !/(?:^|[^а-я])рис(?:[^а-я]|$)/.test(name)) return false;
  if (source==='соль' && !/(?:^|\s)соль(?:[\s,]|$)/.test(name))return false;
  if (source==='сахар' && !/(?:^|\s)сахар(?:[\s,]|$)/.test(name))return false;
  if (source==='молоко' && !/(?:^|\s)молоко(?:[\s,]|$)/.test(name))return false;
  const fresh = freshNames.get(source);
  if (fresh) {
    const head = name.replace(/^(?:(?:м свежесть|свежи[ейя]|свежая|фрукты|овощи|зелень|грибы|отборные|мытая|весовые|фасованные)\s+)+/,'');
    if (!fresh.test(head) || processedProduce.test(name)) return false;
    return true;
  }
  if (/^(?:кефир|творог|молоко|сливки|сметана|сахар|соль|рис|гречка)$/.test(source) &&
    /детск|с [0-9]+ мес|(?:^| )(?:с|со) |вкус[а-я]* |напиток|шоколад|конфет|творожн[а-я]+ продукт|печенье|каша |десерт|батончик|ароматом/.test(name))return false;
  if(source==='сахар' && /заменител|пудр|ваниль/.test(name)) return false;
  if(source==='сыр' && /сырник|сырок|соус/.test(name)) return false;
  const comparable = text=>text.replace(/курин[а-я]*|цыпл[а-я]*/g,'птица').replace(/говяж[а-я]*|говядин[а-я]*/g,'говядина').replace(/свин[а-я]*/g,'свинина').replace(/яйц[а-я]*/g,'яйцо').replace(/помидор[а-я]*|томат[а-я]*/g,'томат');
  const sourceWords=comparable(source);
  let nameWords=comparable(name);
  if(/шампиньон|вешенк/.test(nameWords))nameWords+=' грибы';
  const terms = sourceWords.split(/[^а-яa-z0-9]+/).filter(w=>w.length>=3).map(w=>w.length>5?w.slice(0,-2):w.length>=4?w.replace(/[аыяиое]$/,''):w);
  const mainName = flavourOnly.test(sourceWords) ? nameWords : nameWords.split(flavourOnly)[0];
  const productWords=mainName.split(/[^а-яa-z0-9]+/);
  if(!terms.length || !terms.every(w=>productWords.some(word=>word.startsWith(w)))) return false;
  for(const [a,b] of [['говяж','свин'],['курин','индей'],['свеж','консерв'],['сливоч','раститель']]) {
    if(source.includes(a) && name.includes(b) && !source.includes(b)) return false;
  }
  if(/говяж|говядин/.test(source) && !/свин/.test(source) && /свин/.test(name)) return false;
  const fat = source.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if(fat && ![...name.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)].some(m=>Number(m[1].replace(',','.'))===Number(fat[1].replace(',','.')))) return false;
  return true;
}
