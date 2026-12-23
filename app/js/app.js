(function () {
"use strict";

const FOODS = (window.OB_FOODS || []).slice();
const DRI   = window.OB_DRI;
const META  = window.OB_NUTRIENT_META;
const FOOD_BY_ID = {}; FOODS.forEach(f => FOOD_BY_ID[f.id] = f);
if(!FOOD_BY_ID[170073]) FOOD_BY_ID[170073] = FOOD_BY_ID["brand_jicama_raw"];

const METAMAP = {}; META.forEach(m => METAMAP[m[0]] = {label:m[1], unit:m[2], group:m[3]});
const MICRO_KEYS = META.filter(m => m[3]==="vitamin" || m[3]==="mineral").map(m => m[0]);
const VIT_KEYS   = META.filter(m => m[3]==="vitamin").map(m => m[0]);
const MIN_KEYS   = META.filter(m => m[3]==="mineral").map(m => m[0]);

const $  = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

const ALLERGENS = [
  {key:"dairy",     label:"Dairy",       kw:["milk","cheese","yogurt","butter","cream","whey"]},
  {key:"egg",       label:"Egg",         kw:["egg"]},
  {key:"fish",      label:"Fish",        kw:["fish","salmon","tuna","cod","tilapia","trout","halibut","mackerel","sardine"]},
  {key:"shellfish", label:"Shellfish",   kw:["shrimp","prawn","crab","crayfish","crawfish","langoustine","scallop",
    "oyster","mussel","cockle","whelk","crustacean","mollusk","mollusc","lobster","clam","octopus","squid",
    "calamari","cuttlefish","abalone","escargot","krill"]},
  {key:"treenut",   label:"Tree nuts",   kw:["almond","walnut","cashew","pistachio","pecan","macadamia","hazelnut","brazil nut","pine nut","chestnut"]},
  {key:"peanut",    label:"Peanut",      kw:["peanut"]},
  {key:"soy",       label:"Soy",         kw:["soy","tofu","tempeh","edamame"]},
  {key:"gluten",    label:"Gluten/Wheat",kw:["wheat","bread","pasta","barley","couscous","gluten","bagel","english muffin","seitan","rye","bulgur","flour tortilla","malt","spelt","farro","semolina","durum","orzo","graham","panko","breadcrumb","cracker","pretzel"]},
  {key:"pork",      label:"Pork",        kw:["pork","bacon","ham"]},
  {key:"sesame",    label:"Sesame",      kw:["sesame","tahini"]},
];
const MEAT_KW = ["beef","chicken","turkey","duck","pork","lamb","bison","venison","ham","bacon","game meat","gelatin"];
const SEAFOOD_KW = ["tuna","salmon","cod","tilapia","halibut","haddock","trout","sardine","mackerel","anchovy","pollock","snapper","shrimp","crab","lobster","scallop","oyster","mussel","clam","crawfish","squid","octopus","calamari","catfish","swordfish","eel","bonito"];
const HARAM_KW = ["pork","bacon","ham","lard","prosciutto","pepperoni","pancetta","chorizo","gelatin",
                  "alcohol","wine","beer","rum","liquor","vodka","whiskey","sherry","brandy","mirin"];
const NONKOSHER_KW = ["pork","bacon","ham","prosciutto","pepperoni","pancetta","lard","rabbit","gelatin",
                      "shrimp","crab","lobster","scallop","oyster","mussel","clam","crawfish","crayfish",
                      "crustacean","mollusk","squid","octopus","calamari","catfish","swordfish","shark","eel"];
const isTradKimchi = t => /kimchi/.test(t) && !/vegan|plant/.test(t);

const foodText = f => (f.name + " " + f.usda).toLowerCase();
const kwHit = (t, list) => list.some(k => new RegExp("\\b"+k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"i").test(t));

const CONTAINS = {
  "Kimchi": "fish sauce, shrimp",
  "Ponzu sauce": "soy, wheat, fish (bonito)",
  "Gochujang (Korean chili paste)": "soy, wheat",
  "Teriyaki sauce, sugar-free": "soy, sesame",
  "Miso paste": "soy, barley",
  "Hummus": "sesame",
  "Falafel": "wheat, sesame",
  "Granola, high-protein": "peanut, almond, cashew, whey, milk, soy, wheat",
  "Granola, low-fat": "wheat, barley, almond, whey, milk, soy, sesame",
  "Granola": "almond, peanut, wheat, soy, whey, milk, honey, sesame",
  "Kashi GO cereal (protein & fiber)": "soy, wheat, barley, rye, honey, sesame",
  "All-Bran cereal": "wheat, barley",
  "Bran cereal, high-fiber (Fiber One)": "wheat",
  "Grape-Nuts cereal": "wheat, barley",
  "SmartBran cereal, high-fiber": "wheat, barley",
  "Wasa Light Rye crispbread crackers": "milk",
  "Hamburger bun": "wheat",
  "Greek yogurt ranch dressing": "egg",
  "Refried beans, canned": "pork lard",
  "Tuna, light, canned in water": "soy", "Tuna, light, canned in oil, drained": "soy",
  "Sugar-free instant pudding mix, dry": "milk",
  "Dave's Killer Bread Powerseed": "sesame",
  "Seaweed snack, roasted": "sesame, soy"
};
["Arnold Keto bread","Bagel, plain","English muffin","Ezekiel 4:9 sprouted whole grain bread","Hamburger bun","Naan","Pita bread","Pita bread, whole wheat","Royo bagel",
 "Rye bread","Sourdough / French bread","Thomas' Light Multi-Grain English muffin","White bread","Whole wheat bread","Whole wheat hamburger bun"]
  .forEach(n => { CONTAINS[n] = (CONTAINS[n] ? CONTAINS[n]+", " : "") + "sesame"; });
const FALSE_WORD = {
  "Cream of rice, dry": /cream/g,
  "Coconut aminos": /soy-free|soy-sauce/g,
  "Pea protein isolate, powder": /soy-free/g,
  "Marinara sauce": /pasta/g, "Rao's Homemade marinara": /pasta/g,
  "Arepa (cornmeal bread)": /bread/g,
  "Chickpea pasta, cooked": /pasta/g, "Edamame pasta, cooked": /pasta/g,
  "Radish, raw": /cracker/g,
  "Hamburger bun": /hamburger/g, "Whole wheat hamburger bun": /hamburger/g,
  "Turkey pepperoni": /pepperoni/g,
  "Cottage cheese ranch veggie dip": /veggie/g
};
const ownText = f => { const t = foodText(f), x = FALSE_WORD[f.name]; return x ? t.replace(x, " ") : t; };
let _byName = null;
const byName = n => { if(!_byName) _byName = new Map(FOODS.map(f => [f.name, f])); return _byName.get(n); };
const foodHas = (f, test) => test(ownText(f)) || (!!CONTAINS[f.name] && test(CONTAINS[f.name]))
  || (!!f.recipe && (f.ingredients||[]).some(i => { const g = byName(i.name); return !!g && g!==f && foodHas(g, test); }));
const MADE_OF = {
  "Ketchup": "tomato, onion", "BBQ sauce": "tomato, onion, garlic", "Marinara sauce": "tomato, onion, garlic, basil", "Rao's Homemade marinara": "tomato, onion, garlic, basil",
  "Salsa": "tomato, onion, jalapeno pepper, garlic, cilantro", "Salsa verde (tomatillo)": "onion, jalapeno pepper, garlic, cilantro", "Trader Joe's Corn and Chile salsa": "bell pepper, jalapeno pepper, onion",
  "Enchilada sauce, red": "tomato, chili pepper, garlic, onion", "Harissa paste": "chili pepper, bell pepper, garlic", "Chimichurri sauce": "parsley, cilantro, oregano, garlic",
  "Sriracha / hot sauce": "chili pepper, garlic", "Hot sauce, cayenne (Frank's-style)": "chili pepper, garlic", "Gochujang (Korean chili paste)": "chili pepper, rice, garlic", "Teriyaki sauce, sugar-free": "garlic, ginger",
  "Tzatziki (Greek yogurt sauce)": "cucumber, garlic, dill", "Greek yogurt ranch dressing": "garlic, onion, dill", "Hummus": "chickpeas, tahini, garlic, lemon", "Ponzu sauce": "lemon",
  "Kimchi": "cabbage, radish, chili pepper, garlic, ginger, onion", "Vegan kimchi": "cabbage, radish, chili pepper, garlic, ginger, onion", "Sauerkraut (raw, live cultures)": "cabbage", "Pickles, dill": "cucumber, dill, garlic",
  "Bitchin' Sauce, Original": "almond, lemon, garlic", "Light peanut sauce (PB powder)": "peanut butter", "Granola": "oats, honey", "Granola, high-protein": "oats, honey", "Granola, low-fat": "oats, honey",
  "Normandy vegetable blend, frozen": "broccoli, cauliflower, carrots", "Chicken broth, low-sodium": "onion, celery, carrots, garlic", "Bone broth, chicken": "onion, celery, carrots, garlic"
};
const foodMade = (f, test) => (!!MADE_OF[f.name] && test(MADE_OF[f.name])) || (!!f.recipe && (f.ingredients||[]).some(i => { const g = byName(i.name); return !!g && g!==f && foodMade(g, test); }));
const allergenIn = (t, key) => key==="egg" ? hasEgg(t) : key==="dairy" ? isDairyText(t) : kwHit(t, ALLERGENS.find(a=>a.key===key).kw);
const _allergen = new WeakMap();
const allergenHit = (f, key) => { let m = _allergen.get(f); if(!m) _allergen.set(f, m = {}); return key in m ? m[key] : (m[key] = foodHas(f, t => allergenIn(t, key))); };

const hasEgg = t => (t.includes("egg") || t.includes("mayonnaise")) && !t.includes("eggplant");
const PLANT_QUALIFIER = /almond|peanut|cashew|soy|coconut|oat milk|rice milk|hemp|sunflower|pistachio|walnut|pecan|macadamia|seed butter|nut butter|sesame|tahini/;
const STRONG_DAIRY = /\b(cheese|yogurt|whey|casein|kefir)\b/;
const isDairyText = t => STRONG_DAIRY.test(t) || (!PLANT_QUALIFIER.test(t) && /milk|\bbutter\b|cream/.test(t));
function animalFlags(f){
  return {
    meat:    foodHas(f, t => kwHit(t, MEAT_KW)),
    seafood: f.cat === "Seafood" || foodHas(f, t => isTradKimchi(t) || kwHit(t, SEAFOOD_KW)),

    dairy:   allergenHit(f, "dairy"),
    egg:     allergenHit(f, "egg"),
    honey:   foodHas(f, t => t.includes("honey"))
  };
}
function dietExcluded(f, diet){
  const a = animalFlags(f);
  if (diet === "pescatarian") return a.meat;
  if (diet === "vegetarian")  return a.meat || a.seafood;
  if (diet === "ovo")         return a.meat || a.seafood || a.dairy || a.honey;
  if (diet === "vegan")       return a.meat || a.seafood || a.dairy || a.egg || a.honey;
  return false;
}
const isHaram      = f => foodHas(f, t => kwHit(t, HARAM_KW));
const isNonKosher  = f => foodHas(f, t => kwHit(t, NONKOSHER_KW) || isTradKimchi(t));
const isMeatFood   = f => animalFlags(f).meat;
const isDairyFood  = f => animalFlags(f).dairy;
const BUDGET_FOODS = new Set([
  "Chicken leg quarters, roasted (meat only)",
  "Mackerel, jack, canned, drained",
  "Chicken breast, canned, drained",
  "Nonfat dry milk powder",
  "TVP (textured soy protein), dry",
  "Tuna, light, canned in oil, drained",
]);
const VOLUME_FOODS = new Set([
  "Shirataki noodles (konjac)",
  "Riced cauliflower, cooked",
  "Chicken broth, low-sodium",
  "Bone broth, chicken",
  "Daikon radish, raw",
  "Radish, raw",
  "Jicama, raw",
  "Iceberg lettuce, raw",
]);
const MEAT_SUB = /\btofu\b|tempeh|seitan|\btvp\b|textured (?:soy|vegetable) protein|meatless|plant.?based (?:meat|chicken|beef|burger|sausage)|veggie burger|soy curl/i;
const AVOID_GROUP = { nut:["treenut","peanut"], "tree nut":["treenut"], treenut:["treenut"], peanut:["peanut"], pb:["peanut"], dairy:["dairy"], lactose:["dairy"], casein:["dairy"], egg:["egg"],
  pinenut:["treenut"], "sesame seed":["sesame"], "cow's milk":["dairy"], "cows milk":["dairy"], "cow milk":["dairy"], "milk product":["dairy"], celiac:["gluten"], coeliac:["gluten"],
  shellfish:["shellfish"], "shell fish":["shellfish"], fish:["fish"], seafood:["fish","shellfish"], "sea food":["fish","shellfish"], gluten:["gluten"], wheat:["gluten"], soy:["soy"], soya:["soy"], pork:["pork"], sesame:["sesame"] };
const SAME_FOOD = { garbanzo:"chickpeas", "garbanzo bean":"chickpeas", "chick pea":"chickpeas", coriander:"cilantro", courgette:"zucchini", aubergine:"eggplant", capsicum:"bell pepper", "sweet pepper":"bell pepper", "king prawn":"shrimp", beetroot:"beets", rocket:"arugula",
  groundnut:"peanuts", "ground nut":"peanuts", "pea nut":"peanuts", pnut:"peanuts", maize:"corn", sweetcorn:"corn", "sweet corn":"corn", porridge:"oats", yam:"sweet potato", linseed:"flaxseed", "flax seed":"flaxseed", avacado:"avocado", tomatoe:"tomatoes", potatoe:"potatoes", spud:"potatoes",
  portobello:"mushrooms", portabella:"mushrooms", cremini:"mushrooms", shiitake:"mushrooms", soybean:"soy", "soy bean":"soy", scallion:"onions", "spring onion":"onions" };
const RED_MEAT = /\b(beef|pork|lamb|bison|venison|veal|ham|bacon|steaks?|game meat)\b/;
const AVOID_ALSO = { "red meat":RED_MEAT, "tuna fish":/\btuna\b/, "mixed nut":/\b(almonds|walnuts|cashews|pistachios|pecans|hazelnuts|macadamia nuts|brazil nuts|pine nuts|peanuts)\b/, prawn:/\b(shrimps?|prawns?)\b/, mayo:/\bmayonnaise\b/, yoghurt:/\byogurts?\b/, garbanzo:/\bchickpeas?\b/, oatmeal:/\boats?\b/, melon:/melons?\b|cantaloupe|honeydew/,
  berry:/berr(y|ies)\b/, corn:/\b(corn|popcorn|cornmeal)\b/, bean:/beans?\b/, seed:/seeds?\b/, burger:/burgers?\b/, crustacean:/\b(shrimps?|prawns?|crabs?|lobsters?|crawfish|crayfish)\b/, mollusk:/\b(mussels?|clams?|oysters?|scallops?|squid|octopus)\b/, mollusc:/\b(mussels?|clams?|oysters?|scallops?|squid|octopus)\b/, steak:/\b(steaks?|sirloin|beef tenderloin)\b/, poultry:/\b(chicken|turkey|duck)\b/, meat:new RegExp("\\b("+MEAT_KW.join("|")+")\\b") };
const reEsc = x => x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const wordForms = w => [...new Set([w, w.replace(/ies$/,"y"), w.replace(/(sh|ch|s|x|z|o)es$/,"$1"), w.replace(/([^s])s$/,"$1")])];
const wholeWord = w => new RegExp("\\b(?:"+[...new Set(wordForms(w).flatMap(x => [x, x+"s", x+"es", x.replace(/y$/,"ies")]))].map(reEsc).join("|")+")\\b");
const WHOLE_NUT = /^(almonds|walnuts|cashews|pistachios|pecans|hazelnuts|macadamias|brazil nuts|pine nuts)$/;
const _avoidTerm = new Map(), _avoid = new Map();
function avoidTerm(w){
  if(_avoidTerm.has(w)) return _avoidTerm.get(w);
  const fs = wordForms(w), look = o => { const k = [...fs, ...fs.map(x => x.replace(/-/g," "))].find(x => Object.prototype.hasOwnProperty.call(o, x)); return k && o[k]; };
  const groups = look(AVOID_GROUP) || [], also = look(AVOID_ALSO), whole = WHOLE_NUT.test(w) || w==="olives" ? new RegExp("\\b"+w+"\\b") : wholeWord(w);
  const named = re => FOODS.some(f => foodHas(f, t => re.test(t)));
  const re = groups.length || also || named(whole) || w.length < 4 || !named(new RegExp("\\b"+reEsc(w))) ? whole : new RegExp("\\b"+reEsc(w));
  const test = t => re.test(t) || (!!also && also.test(t));
  const o = { w, groups, test, live:!!groups.length || named({ test }) };
  _avoidTerm.set(w, o); return o;
}
const SAYS_HOW = new RegExp("^(?:(?:" + [
  "no|not|never|yes|she|he|she's|he's|they|i|i'm|am|has|have|client|death(?:ly)?|deadly|highly|extremely|life-threatening|mild(?:ly)?|severe(?:ly)?|serious|bad|badly|strong|slight(?:ly)?|very|really|super|a|an|the|is|are|in|on|at|of|for|with|when|if|or|and|it|its|them|these|those|please|thanks",
  "allerg\\w*|anaphyla\\w*|epi-?pens?|intoleran\\w*|sensitiv\\w*|disease|reactions?|hives|rash|itchy|bloat\\w*|gas|gassy|nausea|heartburn|reflux|dislikes?|hates?|texture|tastes?|smells?",
  "too|only|also|ever|just|kinds?|types?|forms?|everything|all|any|every|mostly|especially|specifically|food",
  "raw|cooked|uncooked|undercooked|overcooked|rare|runny|boiled|hard|hard-boiled|soft|soft-boiled|poached|scrambled|fried|deep-fried|grilled|roasted|baked|steamed|smoked|saut[eé]ed|toasted|dried|dry|fresh|frozen|canned|tinned|jarred|bottled|packaged|processed|refined",
  "plain|original|flavou?red|unflavou?red|sweet|sweetened|unsweetened|salted|unsalted|salty|spicy|hot|cold|warm|creamy|crunchy|crispy|chunky|smooth|whole|half|sliced|diced|chopped|minced|mashed|shredded|grated|crushed|ground|peeled|skinless|boneless|bone-in|skins?|whites?|yolks?|skim|regular|natural|pure|ripe|unripe|seedless|cured|broiled|braised|stir-fried|pan-fried|rolled|quick|steel-cut",
  "brown|black|red|green|yellow|purple|pink|blue|dark|light|large|small|medium|mini|baby|big|lean|fatty|fat|extra|low|high|full|reduced|nonfat|non-fat|lowfat|low-fat|fat-free|sugar-free|low-sodium|high-protein|high-fiber|protein|fiber|carbs?|calories|sodium|fortified|enriched|mixed|free|greek|instant|powdered|organic|homemade|wild|farmed|atlantic"
].join("|") + ")(?:\\s+|$))+$");
const SAYS_FORM = /^(?:(?:sauces?|pastes?|powders?|oils?|flours?|juices?|extracts?|spreads?|dressings?|seasonings?|mix|bars?|shakes?|drinks?|snacks?|cups?|bowls?|pieces?|slices?|isolates?|concentrates?|sugars?|flavou?rs?|flavou?rings?)(?:\s+|$))+$/;
const HEADS = () => HEADS.list || (HEADS.list = FOODS.map(f => f.name.toLowerCase().split(",")[0]));
function avoidTerms(raw, cant){
  const key = String(raw||""), id = (cant ? "!" : "?") + key; if(_avoid.has(id)) return _avoid.get(id);
  const said = key.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[’‘]/g,"'").replace(/[“”*]/g,'"').replace(/\s*—\s*/g," - ").replace(/[–−]/g,"-");
  const text = said.replace(/\b(?:allergic|allerg(?:y|ies)|intolerant|intolerances?|sensitive|sensitivity|anaphylactic|anaphylaxis|reacts?|reactions?)\s+(?:to|from)\s+/g, ", ").replace(/^[\s,]+/, "");
  const allergy = /allerg|intoleran|anaphyla|sensitiv/.test(said), allDairy = cant || allergy;
  const isFood = t => t.groups.length || (t.live && HEADS().some(h => t.test(h)));
  const core = x => { const c = x.replace(/ (?:products?|foods?|items?)$/,""); return c !== x && (AVOID_GROUP[c] || (/ products?$/.test(x) && !SAYS_HOW.test(c) && isFood(avoidTerm(c)))) ? c : x; };
  const clean = x => core(x.replace(/^[\s.!?:"'()\[\]-]+|[\s.!?:"'()\[\]-]+$/g,"")
    .replace(/^(?:(?:no|not|never|avoid|avoids|without|any|all|and|or|also|plus|even|both|mostly|especially|including|incl\.?|like|such as|e\.?g\.?|i\.?e\.?|allergic to|allergy to|allergies to|anaphylactic to|anaphylaxis to|anaphylaxis from|cant have|cant eat|can not have|can not eat|does not eat|doesn't eat|do not eat|don't eat|intolerant to|intolerance to|sensitive to|can't have|cannot have|can't eat|cannot eat)\s+)+/,"")
    .replace(/\b(?:cow'?s? )?milk (?:protein )?(?=allerg|intoler|sensitiv)/,"dairy ").replace(/\s+(?:allergy|allergies|intolerance|intolerant|sensitivity)$/,"").replace(/[\s,]+(?:please|thanks|thank you|at all|too|also|as well|only)$/,"").replace(/\s+/g," ").trim());
  const bare = (w, how) => { let a = w.split(" "); while(a.length > 1 && how.test(a[0])) a = a.slice(1); while(a.length > 1 && how.test(a[a.length-1])) a = a.slice(0,-1); return a.join(" "); };
  const known = t => isFood(t) || (!!cant && Object.values(MADE_OF).some(t.test));
  const HOW_BAD = allergy || /\b(?:severe|disease|serious|cant|can't|cannot)\b/.test(said);
  const one = w0 => { let w = w0; const second = x => { const k = wordForms(x).find(y => Object.prototype.hasOwnProperty.call(SAME_FOOD, y)); return k ? (SAME_FOOD[k] === "soy" && !cant ? x : SAME_FOOD[k]) : x; };
    w = second(w);
    if(cant && !HEADS().includes(w)){ const f = second(bare(w, /^(?:fresh|raw|cooked|organic|cherry|plum)$/)); if(f !== w && known(named1(f))) w = f; }
    if(!named1(w).live){ const f = second(bare(w, HOW_BAD ? SAYS_HOW : /^(?:fresh|raw|cooked|organic|red|white|green|yellow|baby|rolled|leaf|leaves|powder)$/)); if(f !== w && known(named1(f))) w = f; }
    return named1(w); };
  const named1 = w => avoidTerm(allDairy && w === "milk" ? "dairy" : allergy && WHOLE_NUT.test(w) ? w.slice(0,-1) : AVOID_GROUP[w.replace(/[- ]free$/,"")] ? w.replace(/[- ]free$/,"") : w);
  const dead = w => ({ w, groups:[], test:() => false, live:false });
  const split = x => x.split(/\s*[;,\/&\n]\s*|\s+\+\s+|\s+(?:and|or|nor|plus)\s+/);
  const base = [], detail = []; let depth = 0;
  text.replace(/^[^(\[]*[)\]]/, m => { detail.push(m); return " "; }).split(/([(\[]|[)\]])/).forEach(x => { if(/^[(\[]$/.test(x)) depth++; else if(/^[)\]]$/.test(x)) depth = Math.max(0, depth-1);
    else if(depth) detail.push(x); else { const [a, ...b] = x.split(/\s+-+\s+|:\s*/); base.push(a); detail.push(...b); } });
  const whole = clean(text), dish = /^(?:half (?:and|&|n) half|mac(?:aroni)? (?:and|&|n) cheese)$/.test(whole);
  const asName = !whole || (split(whole).length > 1 && !dish) ? null : !/[()\[\]]/.test(whole) || HEADS().some(h => h.replace(/\)$/,"") === whole) ? one(whole) : null;
  let out;
  if(!whole) out = [];
  else if(asName && (asName.live || dish)) out = [asName];
  else {
    const foods = base.flatMap(split).map(clean).filter(x => x && !SAYS_HOW.test(x));
    const more = detail.flatMap(d => { const adds = /^\s*(?:and|also|plus|\+|&)\s/.test(d); return split(d).map(clean).map(x => ({ x, adds })); }).filter(o => o.x && !SAYS_HOW.test(o.x) && (o.adds || !foods.length || !SAYS_FORM.test(o.x)));
    out = foods.map(one).concat(more.map(({ x }) => { const t = one(x); return isFood(t) ? t : dead(x); }));
    if(!out.length) out = [dead(whole)];
  }
  _avoid.set(id, out); return out;
}
const _avoidFood = [new Map(), new Map()];
const avoidHit = (f, raw, cant) => { const all = _avoidFood[cant ? 1 : 0]; let m = all.get(raw); if(!m) all.set(raw, m = new WeakMap());
  if(!m.has(f)) m.set(f, avoidTerms(raw, cant).some(x => x.groups.some(g => allergenHit(f, g)) || x.test(foodText(f)) || foodHas(f, x.test) || (!!cant && foodMade(f, x.test))));
  return m.get(f); };
const avoidText = (text, raw, cant) => avoidTerms(raw, cant).some(x => x.test(String(text||"").toLowerCase()) || x.groups.some(g => textHas(text, g)));
const deadWords = (list, cant) => [...new Set((list||[]).flatMap(c => avoidTerms(c, cant)).filter(x => !x.live && !(cant && Object.values(MADE_OF).some(x.test))).map(x => x.w))];
const DIET_BANS = { pescatarian:["meat"], vegetarian:["meat","fish","shellfish"], ovo:["meat","fish","shellfish","dairy","honey"], vegan:["meat","fish","shellfish","dairy","honey","egg"] };
const noGluten = P => !!(P && (P.glutenfree || (P.screen||{}).celiac));
function bansOf(P, noDiet){
  const out = new Set(); if(!P) return out;
  ALLERGENS.forEach(a => { if((P.allergens||{})[a.key]) out.add(a.key); });
  if(noGluten(P)) out.add("gluten");
  (P.cantHave||[]).forEach(c => avoidTerms(c, true).forEach(x => x.groups.forEach(g => out.add(g))));
  if(noDiet) return out;
  if(P.halal){ out.add("pork"); out.add("alcohol"); }
  if(P.kosher){ out.add("pork"); out.add("shellfish"); }
  (DIET_BANS[P.diet]||[]).forEach(k => out.add(k));
  return out;
}
const FREE_OF = /\b(gluten|dairy|nut|egg|soy|sesame|peanut|fish)-free( [a-z]+(?: sauce)?)?/g, FREE_KEY = { nut:"treenut" };
const PLAIN_OK = /\b(?:almond|cashew|coconut|oat|rice|soy|hemp|pea)(?:,? (?:or |and )?(?:almond|cashew|coconut|oat|rice|soy))* (?:milk|cream|yogurt|creamer)s?\b|\b(?:peanut|almond|cashew|nut|seed|sunflower|sunflower-seed|cocoa|apple|pumpkin) butter\b|\bbutter (?:beans?|lettuce)\b|\bcream of (?:rice|tartar)\b|\bvegan(?:-style)? (?:kimchi|one)\b|\bwater chestnuts?\b|\b(?:plant protein|bacon|sausage|ham|parmesan|egg)-?(?: yogurt|like|style)\b/g;
const OK_STILL = { treenut:/almond|cashew|\bnut butter/, peanut:/peanut/, soy:/\bsoy\b/ };
const BAN_TEXT = {
  dairy: /\b(?:milk|buttermilk|cheeses?|yogh?urts?|butter|ghee|cream|whey|casein|kefir|skyr|feta|parmesan|mozzarella|cheddar|ricotta|cotija|queso|halloumi|paneer|labneh|tzatziki|ranch|half-and-half|granola|dairy)\b/,
  egg: /\b(?:eggs?|yolks?|mayo|mayonnaise|aioli|caesar|ranch|omelet(?:te)?s?|frittatas?|meringue)\b/,
  fish: /\b(?:fish|anchov(?:y|ies)|bonito|ponzu|kimchi|dashi|worcestershire|caesar|furikake|salmon|tuna|cod|tilapia|trout|halibut|sardines?|mackerel|haddock|pollock|snapper|lox)\b/,
  shellfish: /\b(?:shellfish|shrimps?|prawns?|crab|lobster|scallops?|oysters?|mussels?|clams?|crawfish|squid|octopus|calamari|krill|fish sauce|kimchi)\b/,
  treenut: /\b(?:nuts?|almonds?|walnuts?|cashews?|pistachios?|pecans?|hazelnuts?|macadamias?|chestnuts?|pesto|dukkah|marzipan|praline|granola)\b/,
  peanut: /\b(?:peanuts?|pb|pb2|pbfit|satay|granola|mixed nuts)\b/,
  soy: /\b(?:soy|soya|soybeans?|tamari|miso|doenjang|gochujang|hoisin|teriyaki|ponzu|edamame|tofu|tempeh|tvp|natto|granola)\b/,
  gluten: /\b(?:soy sauce|wheat|whole-wheat|whole-grain|barley|rye|couscous|bulgur|farro|seitan|breadcrumbs?|panko|croutons?|hoisin|ponzu|gochujang|miso|malt|beer|worcestershire|regular teriyaki|naan|pita|sourdough|flour tortillas?|english muffins?|orzo|semolina|granola|bran flakes|baguette|(?<!everything[- ])bagels?|pretzels?|falafel|flour)\b/,
  pork: /\b(?:pork|bacon|ham|prosciutto|pancetta|chorizo|lard|pepperoni|sausages?|refried)\b/,
  sesame: /\b(?:sesame|tahini|hummus|everything[- ](?:bagel|seasoning)|za.?atar|dukkah|togarashi|furikake|gomasio|halva|teriyaki|falafel|naan|pitas?|rye|sourdough|english muffins?)\b/,
  meat: /\b(?:chicken|beef|turkey|pork|bacon|ham|steak|lamb|bison|venison|duck|sausages?|gelatin|bone broth)\b/,
  honey: /\bhoney\b/,
  alcohol: /\b(?:mirin|(?<!the )sake|wine(?! vinegar)|beer|sherry(?! (?:vinegar|or red wine vinegar))|rum|bourbon|brandy)\b/
};
function textHas(text, key){
  const still = OK_STILL[key];
  let t = String(text||"").toLowerCase().replace(FREE_OF, (m, x, noun) => (FREE_KEY[x]||x)===key ? " " : noun||" ").replace(/\b(?:no|without(?: any| a)?) [a-z-]+(?: sauce)?/g, " ")
    .replace(PLAIN_OK, m => still && still.test(m) ? m : " ");
  if(key==="gluten") t = t.replace(/\b(?:oat|almond|rice|corn|chickpea|tapioca|coconut|potato|rough|a|into) flour\b/g, " ");
  return BAN_TEXT[key].test(t);
}
const textBanned = (text, bans) => { for(const k of bans) if(textHas(text, k)) return true; return false; };
function swapWords(s, b){
  const soy = b.has("soy"), gf = b.has("gluten"), fish = b.has("fish") || b.has("shellfish"), salty = soy ? "coconut aminos" : gf ? "tamari (gluten-free)" : "soy sauce";
  const r = (re, to) => { s = s.replace(re, (m, ...a) => { const x = typeof to==="function" ? to(m, ...a) : to, off = a[a.length-2];
    return /^[A-Z]/.test(m) && (!/^W/.test(m) || !off || /[.!?]\s+$/.test(s.slice(Math.max(0, off-4), off))) ? x.charAt(0).toUpperCase()+x.slice(1) : x; }); };
  if(b.has("honey")){ r(/\buse maple(?: syrup)?,? (?:not|instead of) honey(?:,? to keep it vegan)?/gi, "use maple syrup"); r(/\bhoney or maple(?: syrup)?\b(?: in the glaze)?|\bmaple(?: syrup)? or honey\b/gi, "maple syrup");
    r(/\s*\(use maple to keep it vegan\)/gi, ""); r(/\bhoney\b(?! mustard)/gi, "maple syrup"); }
  if(gf) r(/\bpotato, rice and pasta\b/gi, "potato and rice");
  if(soy || gf){ r(/\b(?:a )?gluten-free hoisin-style sauce(?: \([^)]*\))?/gi, soy ? "coconut aminos" : m => m); }
  if(soy){
    r(/\b(?:certified )?(?:gluten-free )?(?:(?:white or yellow |white |yellow )?(?:certified )?(?:gluten-free )?miso(?: paste)?)(?: \((?:a gluten-free|the stand-in|fermented)[^)]*\))?/gi, salty);
    r(/\b(?:gluten-free )?gochujang(?: or sriracha)?\b|\bsriracha \(or (?:gluten-free )?gochujang\)|\bsriracha or (?:gluten-free )?gochujang\b/gi, "sriracha");
    r(/\b(?:gluten-free |sugar-free )?(?:hoisin(?:-style)?|teriyaki)(?: sauce)?\b|\bdoenjang(?: \([^)]*\))?/gi, salty); r(/\bponzu(?: sauce)?\b/gi, salty);
    r(/\btamari \([^)]*\)|\b(?:(?:low|reduced)-sodium |light )?(?:soy sauce|tamari)(?: \(or tamari\))?(?: or (?:soy sauce|tamari|coconut aminos))?/gi, salty);
    r(/\bsoy (?=milk|yogurt)/gi, "oat "); r(/\bsoy\b(?!-free)/gi, salty);
  } else if(gf){
    r(/\btamari \([^)]*\)/gi, "tamari"); r(/\b(?:(?:low|reduced)-sodium |light )?soy sauce(?: \(or tamari\)| or tamari)?/gi, salty); r(/\b(splash of|the|part) soy\b(?! (?:sauce|milk))/gi, (m, a) => a+" "+salty);
    r(/(?<!gluten-free )\bmiso(?: paste)?\b(?: \(a gluten-free one[^)]*\))?/gi, m => "gluten-free miso"+(/paste/i.test(m) ? " paste" : "")); r(/(?<!gluten-free )\bgochujang\b/gi, "gluten-free gochujang");
    r(/(?<!gluten-free )\bhoisin\b/gi, "gluten-free hoisin"); r(/\bponzu(?: sauce)?\b/gi, salty); r(/(?<!gluten-free )\b(breadcrumbs?|panko)\b/gi, m => "gluten-free "+m.toLowerCase());
  }
  if(fish){ r(/\bfish sauce\b/gi, salty); r(/\bponzu(?: sauce)?\b/gi, salty); r(/\bdashi\b/gi, "broth"); r(/(?<!vegan )(?<!vegan-style )\bkimchi\b/gi, "vegan kimchi"); }
  if(fish || gf || soy) r(/\b(?:gluten-free )?Worcestershire(?: sauce)?(?: or (?:tamari \([^)]*\)|tamari|soy sauce|coconut aminos))?/gi, salty);
  if(b.has("treenut")){ r(/\b(?:milk or )?(?:unsweetened )?(?:vanilla )?(?:almond|cashew) milk(?: or milk)?\b/gi, b.has("dairy") ? (soy ? "oat milk" : "soy milk") : "nut-free milk"); r(/(?<!nut-free )\bpesto\b/gi, "nut-free pesto"); }
  if(b.has("sesame")){ r(/\b(?:toasted )?sesame oil\b/gi, "olive oil"); r(/\beverything[- ]bagel(?: seasoning)?\b|\beverything seasoning\b/gi, "garlic powder"); r(/\bza.?atar\b/gi, "dried oregano"); r(/\b(?:shichimi )?togarashi\b/gi, "chili flakes"); }
  if(b.has("pork")) r(/\bbeef \/ pork\b/gi, "beef");
  if(b.has("meat")) r(/\b(?:(?:beef|chicken|bone)(?: or (?:beef|chicken|vegetable))?|vegetable or chicken) (broth|stock)\b/gi, (m, x) => "vegetable "+x.toLowerCase());
  if(b.has("egg")) r(/\b(?:light )?(?:mayo|mayonnaise)\b/gi, m => "egg-free "+m.toLowerCase().replace("light ","")); if(b.has("egg")) s = s.replace(/\b(a) (?=egg-free)/gi, "$1n ");
  if(b.has("egg")) r(/\bscramble it\b[^.]*?, then toss\b/gi, "toss");
  if((b.has("dairy") || b.has("egg")) && /avocado ranch|make the ranch/i.test(s)) r(/\branch\b(?! dressing)/gi, "dressing");
  if(b.has("egg") && /tofu/i.test(s)) r(/\b(?:tofu )?frittata\b/gi, "tofu bake");
  s = s.replace(/\bsoy or soy sauce\b/gi, "soy sauce").replace(/\b((coconut aminos|tamari \(gluten-free\)|soy sauce), [\w' ]+, )\2, /gi, "$1");
  return s.replace(/\b(coconut aminos|tamari(?: \(gluten-free\))?|soy sauce|maple syrup|sriracha|olive oil|garlic powder|chili flakes|vegetable broth)((?:,|,? (?:or|and|plus)) (?:the |a (?:splash|dash|drizzle|swipe|spoon|little) of )?)(?:\1|tamari(?: \(gluten-free\))?(?= *(?:[,.;)]|and|or|$)))/gi, (m, a, mid) => /tamari$/i.test(m) && !/tamari/i.test(a) ? m : a);
}
const CUT_VERB = /^(?:(?:gently|just|simply) )?(?:garnish|finish|serve|eat|try|use|build|brush|glaze|swap|combine|put|crush|toast|fill|garnish|add|top|sprinkle|scatter|stir|fold|toss|layer|pile|spoon|crumble|dice|slice|chop|cube|grate|mash|spread|save|warm|cook|roast|steam|simmer|saute|bake|place|arrange|season|squeeze|halve|cut|tear|shred|mix|whisk|blend|pour|heat|melt|wilt|grill|sear|brown|keep|set|pack|reheat|microwave|boil|fry|drain|rinse|peel|lay|transfer|return|flip|let|rest|cover|remove|divide|pat|scramble|beat|rub|marinate|bring|reduce|tuck|soak|drizzle|flake|salt|loosen|thin|stack|shake)\b(?: (?:it|them|everything)\b)?(?: (?:in|with|on|over|into)\b)?/i;
const CUT_TAIL = /,?\s+(?:so|because|since|until|which|while|once|where|unless|whenever)\b/i, CUT_PREP = /^\s*(?:with|without|into|onto|in|on|over|alongside)\s*$/i;
function cutBanned(text, hit){
  const cutOne = sent => {
    if(!hit(sent)) return sent;
    let t = sent.replace(/\s*\([^()]*\)/g, m => hit(m) ? "" : m); if(!hit(t)) return t;
    const end = (t.match(/[.!?;:]+\s*$/)||[""])[0].trim(); t = t.replace(/[.!?;:]+\s*$/,"");
    const label = (t.match(/^[^:;,()]{1,60}:\s+/)||[""])[0]; if(label && hit(label)) return "";
    t = t.slice(label.length);
    if(/^(?:if|when|for|unless)\b/i.test(t) && !label) return "";
    const done = x => { x = x.trim().replace(/(?:,? and)?,? off the heat$/i, ""); if(!x) return ""; if(/^[A-Z0-9(]/.test(t.trim()) && !label) x = x.charAt(0).toUpperCase()+x.slice(1); return label+x+(end||""); };
    const shut = i => (t.slice(0, i).match(/\(/g)||[]).length === (t.slice(0, i).match(/\)/g)||[]).length;
    for(let at = t.search(CUT_TAIL); at > 0;){ const rest = t.slice(at+1), th = rest.search(/,\s+(?:then|and stop)\b/i), tail = th < 0 ? rest : rest.slice(0, th);
      if(shut(at) && hit(tail) && !/\d{3} ?°?F\b/.test(tail)){ t = t.slice(0, at)+(th < 0 ? "" : rest.slice(th)); if(!hit(t)) return done(t); at = t.search(CUT_TAIL); if(at > 0 && at >= t.length-1) break; continue; }
      const nx = t.slice(at+2).search(CUT_TAIL); at = nx < 0 ? 0 : at+2+nx; }
    const cutAt = t.search(CUT_TAIL); if(cutAt > 0 && shut(cutAt) && !hit(t.slice(cutAt))){ const head = cutOne(t.slice(0, cutAt)); return head ? done(/^,? ?which/i.test(t.slice(cutAt)) ? head : head+t.slice(cutAt)) : ""; }
    const parts = []; let depth = 0, cur = "", sep = "";
    for(let i=0;i<t.length;){ if(t[i]==="(") depth++; if(t[i]===")") depth--;
      let m = depth ? null : t.slice(i).match(/^(?:\s*,\s*(?:(?:and|or|plus|then) )?|\s+(?:and|or|plus|then|\+)\s+|\s+(?:with|without|into|onto|in|on|over|alongside)\s+)/);
      if(m && CUT_PREP.test(m[0]) && !/\S\s+\S/.test(cur.trim()) && CUT_VERB.test(cur.trim())) m = null;
      if(m && cur.trim()){ parts.push({ sep, x:cur }); sep = m[0]; cur = ""; i += m[0].length; } else { cur += t[i]; i++; } }
    parts.push({ sep, x:cur });
    const keep = []; let run = null, conj = "";
    for(const p of parts){
      const x = p.x.trim();
      if(hit(x)){ if(/\b(?:and|or|plus)\b/.test(p.sep)) conj = p.sep.trim().replace(/^,\s*/,""); if(!run) run = { sep:p.sep, verb:(x.match(CUT_VERB)||[""])[0] }; continue; }
      if(run && run.verb===undefined) run.verb = "";
      if(run){
        if(/^(?:which|that|it|they|it's|because|so|since|until|while|once)\b/i.test(x) || (CUT_PREP.test(p.sep) && !(keep.length && /\b(?:and|or|plus)\b/.test(run.sep)) && (keep.length || run.verb) && !(run.verb && /with/.test(p.sep)))) continue;
        const verbNext = CUT_VERB.test(x) || /^then\b/i.test(x) || /then/.test(p.sep), prepNext = CUT_PREP.test(p.sep);
        if(!keep.length && !run.verb && prepNext) return "";
        if(!verbNext && run.verb){ keep.push({ sep:run.sep, x:run.verb+" "+(prepNext ? x.replace(/^(?:with|in)\s+/i,"") : x) }); run = null; continue; }
        if(!verbNext && !prepNext && (CUT_PREP.test(run.sep) || (/\bor\b/.test(p.sep) && !/\bor\b/.test(run.sep)))){ keep.push({ sep:run.sep, x }); run = null; continue; }
        run = null; }
      keep.push({ sep:p.sep, x:p.x }); }
    if(!keep.length) return "";
    const last = keep[keep.length-1];
    if(conj && run && keep.length>1 && /^\s*,\s*$/.test(last.sep) && !CUT_VERB.test(last.x.trim()) && !/^(?:with|on|in|over|for)\b/.test(last.x.trim())) last.sep = (keep.length>2 && /,/.test(keep[keep.length-2].sep) ? ", " : " ")+conj+" ";
    if(keep.length===2) last.sep = last.sep.replace(/^\s*,\s*(and|or) $/, " $1 ");
    return done(keep.map((p, i) => i ? p.sep+p.x : p.x).join(""));
  };
  const out = String(text).split("\n").map(line => { let carry = "", gone = false;
    const body = line.trim().split(/(?<=[.!?;])(?<!(?:^|\s)\d{1,2}[.)])\s+/).map(sn => {
      const own = (sn.match(/^\d{1,2}[.)]\s+/)||[""])[0], k = own||carry, t = sn.slice(own.length);
      const c = gone && /^(?:skip|leave|use) (?:it|that)\b/i.test(t) ? "" : cutOne(t);
      carry = c ? "" : k; gone = !c; return c ? k+c : ""; }).filter(Boolean).join(" ");
    return body.replace(/;$/,"."); }).filter((x, i, a) => x || a.length===1).join("\n");
  let n = 0; return /^\s*1[.)]\s/.test(text) ? out.replace(/(^|\n|[.!?;] )\d{1,2}([.)]) (?=[A-Z])/g, (m, a, e) => a+(++n)+e+" ") : out;
}
const _safe = new Map();
function safeWords(text, P, whole){
  if(!text) return text; const b = bansOf(P || (typeof state!=="undefined" && state.profile)); if(!b.size) return text;
  const key = [...b].sort().join()+(whole?"||":"|")+text; if(_safe.has(key)) return _safe.get(key);
  let s = swapWords(String(text), b); if(textBanned(s, b)) s = whole ? s.split(/(?<=[.!?])\s+/).filter(x => !textBanned(x, b)).join(" ") : cutBanned(s, x => textBanned(x, b));
  if(_safe.size > 6000) _safe.clear(); _safe.set(key, s); return s;
}
const safeSteps = (f, P) => (f.steps||[]).map(x => safeWords(x, P)).filter(Boolean);
function safeSwapNote(note, name, P){
  P = P || state.profile; const b = bansOf(P); if(!note || (!b.size && !(P.cantHave||[]).length)) return note;
  const s = swapWords(String(note), b), bad = x => textBanned(x, b) || (P.cantHave||[]).some(c => avoidText(x, c, true)) || (!!name && x.trim().toLowerCase().startsWith(name.toLowerCase()));
  if(!bad(s)) return s;
  const opts = s.replace(/\s*\([^()]*\)/g, m => textBanned(m, b) || (name && m.toLowerCase().includes(name.toLowerCase())) ? "" : m).split(/\s*(?:;|,? or |, )\s*(?![^()]*\))/).filter(x => x && !bad(x));
  return opts.length ? opts.join(" or ") : "";
}

function exclusion(f, P){
  const t = foodText(f);
  for (const a of ALLERGENS) if (P.allergens[a.key] && allergenHit(f, a.key)) return a.label;
  for (const c of P.cantHave) if (c && avoidHit(f, c, true)) return "can’t have";
  if (P.halal  && isHaram(f))     return "not halal";
  if (P.kosher && isNonKosher(f)) return "not kosher";
  if (noGluten(P) && isGlutenFood(f)) return "gluten-free";
  if (dietExcluded(f, P.diet)) return P.diet;
  if (!P.budget && BUDGET_FOODS.has(f.name)) return "budget-only";
  if (!P.volume && VOLUME_FOODS.has(f.name)) return "volume-only";
  if (P.diet === "omnivore" && MEAT_SUB.test(t) && !isLiked(f, P)) return "use animal protein";
  return null;
}
const isLiked    = (f,P) => P.likes.some(d => d && foodText(f).includes(d));
const isDisliked = (f,P) => P.dislikes.some(d => d && avoidHit(f, d));
const isRawMeat = f => (f.cat==="Protein" || f.cat==="Seafood") && /\braw\b/i.test(f.name);
const isIngredientOnly = f => /vital wheat gluten|\(dry flour\)/i.test(f.name);
const AVAIL = window.OB_AVAIL || {};
const tierOf = f => (f && AVAIL[f.id] && AVAIL[f.id].t) || (/seitan/i.test((f&&f.name)||"") ? "specialty" : "everywhere");
const HARD_TO_FIND = /seitan/i;
const headName = f => String(f.name||"").split(/[,(/]/)[0].trim().toLowerCase();
const DISTINCT_HEAD = (()=>{ const everyday = new Set(FOODS.filter(f=>tierOf(f)!=="specialty").map(headName));
  return new Set(FOODS.filter(f=>tierOf(f)==="specialty").map(headName).filter(h=>h && !everyday.has(h))); })();
const LIKE_KEY_STOP = new Set(["pea","soy","vital","edamame","all-bran"]);
const optedIn = (P, f) => !!(P && P.specialtyOK) || (DISTINCT_HEAD.has(headName(f)) && (P && P.likes || []).some(d => {
  const like = String(d||"").toLowerCase(), head = headName(f), key = head.split(" ")[0];
  return like && (like.includes(head) || (key.length >= 4 && !LIKE_KEY_STOP.has(key) && like.includes(key)));
}));
const isHandOnly = f => /^(good culture 2% cottage cheese|rao's homemade marinara|s&w organic black beans, canned|edamame in pods, steam bag|potato, raw|turkey pepperoni|hamburger bun|naan|nori sheets|ramen noodles, dry|chobani vanilla greek yogurt, nonfat|sweet potato, raw|zucchini, raw|whole wheat pasta, dry|cauliflower, raw|whole wheat hamburger bun|greek yogurt, plain, 2% \(lowfat\)|rice noodles, cooked|fairlife 2% ultra-filtered milk|balsamic glaze|trader joe's corn and chile salsa|pita bread, whole wheat|buckwheat, dry \(groats or flakes\)|gelatin, unflavored, dry|cream of rice, dry|cassava \(yuca\), raw|david protein bar)$/i.test(String(f.name||""));
const allowedFoods = P => FOODS.filter(f => !exclusion(f, P) && !isRawMeat(f) && !isIngredientOnly(f) && !isHandOnly(f) && (tierOf(f)!=="specialty" || optedIn(P, f)));
function planPowder(P){
  const all = allowedFoods(P).filter(f => isProteinPowder(f) && !f.recipe);
  return all.find(f=>/whey/i.test(f.name)) || all.sort((a,b)=>(b.protein_g||0)-(a.protein_g||0))[0] || null;
}
const draftFoods = P => { const pw = planPowder(P); return allowedFoods(P).filter(f => f.recipe || !isProteinPowder(f) || !pw || f.id===pw.id); };
const _titleNouns = new Map(), _poolNouns = new WeakMap();
const NOUN_LIST = (window.OB_FOOD_NOUNS || []).slice().sort((a,b)=>b[0].length-a[0].length)
  .map(([w,re])=>({ w, find: window.OB_NOUN_WORD_RE ? window.OB_NOUN_WORD_RE(w,"g") : new RegExp("\\b"+w+"s?\\b","g"), re: new RegExp(re,"i") }));
function titleNounIdx(title){
  if(_titleNouns.has(title)) return _titleNouns.get(title);
  let low = " "+String(title||"").toLowerCase().replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ")+" ";
  const idx = [];
  NOUN_LIST.forEach((n,i)=>{ n.find.lastIndex = 0; if(n.find.test(low)){ idx.push(i); n.find.lastIndex = 0; low = low.replace(n.find," "); } });
  _titleNouns.set(title, idx); return idx;
}
function poolCanDeliver(P, i){
  let m = _poolNouns.get(P);
  if(!m){ m = new Map(); _poolNouns.set(P, m); }
  if(!m.has(i)){ const pool = m.pool || (m.pool = allowedFoods(P)); m.set(i, pool.some(f=>NOUN_LIST[i].re.test(normName(f)))); }
  return m.get(i);
}

function role(f){
  if (f.cat === "Vegetables") return "veg";
  const p=f.protein_g, c=f.carb_g, fat=f.fat_g;
  const pkc=p*4, ckc=c*4;
  if (fat>=28) return "fat";
  if (p>=8 && pkc>=ckc) return "protein";
  if (c>=12 && ckc>=pkc) return "carb";
  if (p>=6) return "protein";
  return "carb";
}

const WEEK_DAYS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const numberedDays = P => ((P || (typeof state!=="undefined" && state.profile) || {}).dayNames === "numbered");
const dayLabel = (di, P) => { const tt = ((P || (typeof state!=="undefined" && state.profile) || {}).dayTitles || [])[di];
  return tt ? tt : numberedDays(P) ? `Day ${di+1}` : WEEK_DAYS[di]; };
const dayWords = (text, P) => (!text || !numberedDays(P)) ? text
  : String(text).replace(/\b(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\b/g, d => `Day ${WEEK_DAYS.indexOf(d)+1}`)
      .replace(/\b(cooked|made|prepped|prepared|frozen|eaten) (Day \d)\b/g, "$1 on $2").replace(/\b(Day \d) night\b/g, "the night of $1");
const dayNameOf = d => { const i = (state.week||[]).indexOf(d); return i >= 0 ? dayLabel(i) : (d && d.name) || ""; };
function syncPrepWraps(){
  const on = !!($("pPrep") && $("pPrep").checked), cook = ($("pPrepCook")||{}).value || "weekly";
  if($("prepCookWrap")) $("prepCookWrap").style.display = on ? "" : "none";
  if($("prepDaysWrap")) $("prepDaysWrap").style.display = on ? "" : "none";
  if($("prepVarietyWrap")) $("prepVarietyWrap").style.display = (on && cook==="weekly") ? "" : "none";
}
const newWeek = () => WEEK_DAYS.map(n => ({ name:n, meals:[] }));
let state = { profile: defaultProfile(), dayIdx:0, week:[], meals: [] };
state.week = newWeek();
state.meals = state.week[0].meals;
function setMeals(arr){ state.meals = arr; if(state.week[state.dayIdx]) state.week[state.dayIdx].meals = arr; }
function switchDay(i){
  i = Math.max(0, Math.min(state.week.length-1, i));
  if (i === state.dayIdx) return;
  state.dayIdx = i; state.meals = state.week[i].meals;
  undoBuf = null; updateUndoBtn(); render();
}
function copyDayToWeek(ok){
  if(!state.meals.length){ uiAlert("This day is empty."); return; }
  if(ok!==true){ uiConfirm(`Copy ${state.week[state.dayIdx].name}'s meals to all 7 days? This overwrites the other days.`, ()=>copyDayToWeek(true), null, "Copy to week"); return; }
  const src = JSON.stringify(state.meals);
  state.week.forEach((d,i)=>{ if(i!==state.dayIdx) d.meals = JSON.parse(src); });
  flash($("copyDayBtn"), "Copied to week ✓");
  renderDayTabs();
}
const weekHasMeals = () => state.week.some(d => d.meals.length);
function defaultProfile(){
  return { name:"", sex:"female", meals:4, tCal:1800, tPro:150, tCarb:160, tFat:55,
           diet:"omnivore", halal:false, kosher:false, glutenfree:false, gut:false, glp1:false,
           volume:false, budget:false, simple:false, specialtyOK:false,
           banking:false, bankIntensity:"moderate",
           allergens:{}, cantHave:[], dislikes:[], likes:[],
           supplements:{}, suppNotes:"", screen:{}, attest:false, note:"" };
}
const SUPPLEMENTS = window.OB_SUPPLEMENTS || [];
const GATE_NOUN = { vitd:"vitamin D", iron:"iron", b12:"vitamin B12", calcium:"calcium", magnesium:"magnesium" };
const suppWhen = (s, P) => s.when || ((((P || {}).labs || {}).pending || []).indexOf(s.key) >= 0
  ? `Only if a blood test shows your ${GATE_NOUN[s.key] || String(s.label).toLowerCase()} is low.` : "");

const SCREEN_FLAGS = [
  {key:"diabetes", label:"Diabetes (Type 1 or 2)"},
  {key:"kidney",   label:"Kidney / liver disease"},
  {key:"cardio",   label:"Heart / cardiovascular disease"},
  {key:"ed",       label:"Eating disorder (current or history)"},
  {key:"celiac",   label:"Celiac disease / diagnosed gluten disorder"},
  {key:"pregnant", label:"Pregnant / breastfeeding"},
  {key:"glp1",     label:"On GLP-1 / weight-loss medication"},
  {key:"rx",       label:"Other Rx affecting nutrition"},
  {key:"minor",    label:"Under 18"},
];
const DISCLAIMER = "General wellness nutrition guidance, recommendations only. This is not medical advice or medical nutrition therapy, and is not a substitute for care from a physician or registered dietitian. Consult your physician before changing your diet, especially if you have a medical condition or take medication.";

const tags = s => (s||"").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
function readForm(){
  const P = {
    name:$("pName").value.trim(), sex:$("pSex").value, meals:+$("pMeals").value, goal:(($("pGoal")||{}).value)||"loss",
    tCal:+$("tCal").value, tPro:+$("tPro").value, tCarb:+$("tCarb").value, tFat:+$("tFat").value,
    diet:$("pDiet").value, halal:$("pHalal").checked, kosher:$("pKosher").checked,
    glutenfree:$("pGlutenFree").checked, gut:$("pGut").checked, glp1:$("pGlp1").checked,
    volume:$("pVolume").checked, budget:$("pBudget").checked, simple:($("pSimple")||{}).checked||false,
    noOven:($("pNoOven")||{}).checked||false, airFryer:($("pAirFryer")||{}).checked||false,
    noGrill:($("pNoGrill")||{}).checked||false, noSlow:($("pNoSlow")||{}).checked||false,
    specialtyOK:($("pSpecialty")||{}).checked||false,
    prep:$("pPrep").checked, prepVariety:+($("pPrepVariety")||{}).value || 3, prepCook:(($("pPrepCook")||{}).value)||"weekly", dayNames:(($("pDayNames")||{}).value)||"week",
    banking:$("pBanking").checked, bankIntensity:$("pBankIntensity").value,
    allergens:Object.assign({}, state.profile.allergens),
    cantHave:tags($("pCantHave").value), dislikes:tags($("pDislikes").value), likes:tags($("pLikes").value),
    supplements:Object.assign({}, state.profile.supplements), suppNotes:$("pSuppNotes").value.trim(),
    screen:Object.assign({}, state.profile.screen), attest:$("pAttest").checked, note:$("pNote").value.trim(),
    weightLb: +(($("cWeight")||{}).value) || state.profile.weightLb || 0,
    fiberNow: +state.profile.fiberNow || 0,
    gramsOnly: ($("pPdfNumbers") ? $("pPdfNumbers").value !== "all" : !!state.profile.gramsOnly),
    noTotals: ($("pPdfNumbers") ? $("pPdfNumbers").value === "none" : !!state.profile.noTotals),
    metric: ($("pMetric") ? $("pMetric").checked : !!state.profile.metric),
    plugAndPlay: ($("pPlug") ? $("pPlug").checked : state.profile.plugAndPlay !== false),
    noBrands: ($("pCountry") ? $("pCountry").value === "MX" : !!state.profile.noBrands) || !!state.profile.brandsOff,
    brandsOff: !!state.profile.brandsOff,
    country: ($("pCountry") ? $("pCountry").value : (state.profile.country || "")),
    firstName: state.profile.firstName || "",
    alreadyTakes: (state.profile.alreadyTakes || []).slice(),
    lowNotes: Object.assign({}, state.profile.lowNotes || {}),
    labs: state.profile.labs ? JSON.parse(JSON.stringify(state.profile.labs)) : undefined,
    trades: (state.profile.trades || []).slice(), tradesNote: state.profile.tradesNote || "", rules: (state.profile.rules || []).slice(), howTo: (state.profile.howTo || []).slice(), coachName: state.profile.coachName || "", hungerNote: state.profile.hungerNote || "",
      buildLunch: state.profile.buildLunch ? JSON.parse(JSON.stringify(state.profile.buildLunch)) : null,
      buildMeals: state.profile.buildMeals ? JSON.parse(JSON.stringify(state.profile.buildMeals)) : null,
      swapLine: state.profile.swapLine || "",
      howToLead: state.profile.howToLead || "",
      pnpNoScale: state.profile.pnpNoScale || "",
      prepBrief: !!state.profile.prepBrief,
      age: state.profile.age || undefined,
      mild: !!state.profile.mild,
      planTitle: state.profile.planTitle || "",
      closeLead: state.profile.closeLead || "",
      travel: state.profile.travel ? JSON.parse(JSON.stringify(state.profile.travel)) : null,
      noWeightScience: !!state.profile.noWeightScience,
      dayTitles: (state.profile.dayTitles || []).slice(),
      buyAmounts: Object.assign({}, state.profile.buyAmounts || {}),
      buyNames: Object.assign({}, state.profile.buyNames || {}),
      travelNewPage: !!state.profile.travelNewPage,
      groceryTitle: state.profile.groceryTitle || "",
      groceryLead: state.profile.groceryLead || "",
      plainFiber: !!state.profile.plainFiber,
      groupSameDays: !!state.profile.groupSameDays,
      planLabel: state.profile.planLabel || "",
      picksWhole: !!state.profile.picksWhole,
      travelPage: ($("pTravel") ? $("pTravel").checked : !!state.profile.travelPage)
  };
  return P;
}
function writeForm(P){
  $("pName").value=P.name||""; $("pSex").value=P.sex; $("pMeals").value=P.meals; if($("pGoal")) $("pGoal").value=P.goal||"loss";
  if($("cWeight") && P.weightLb) $("cWeight").value=P.weightLb;
  $("tCal").value=P.tCal; $("tPro").value=P.tPro; $("tCarb").value=P.tCarb; $("tFat").value=P.tFat;
  $("pDiet").value=P.diet; $("pHalal").checked=!!P.halal; $("pKosher").checked=!!P.kosher;
  $("pGlutenFree").checked=!!P.glutenfree; $("pGut").checked=!!P.gut; $("pGlp1").checked=!!P.glp1;
  $("pVolume").checked=!!P.volume; $("pBudget").checked=!!P.budget; if($("pSimple")) $("pSimple").checked=!!P.simple; if($("pSpecialty")) $("pSpecialty").checked=!!P.specialtyOK;
  [["pNoOven","noOven"],["pAirFryer","airFryer"],["pNoGrill","noGrill"],["pNoSlow","noSlow"]].forEach(([id,k])=>{ if($(id)) $(id).checked=!!P[k]; });
  if($("pPdfNumbers")) $("pPdfNumbers").value = P.noTotals ? "none" : P.gramsOnly ? "day" : "all"; if($("pMetric")) $("pMetric").checked=!!P.metric; if($("pPlug")) $("pPlug").checked = P.plugAndPlay !== false; if($("pTravel")) $("pTravel").checked = !!P.travelPage;
  if($("pCountry")) $("pCountry").value=P.country||"";
  $("pPrep").checked=!!P.prep; if($("pPrepVariety")) $("pPrepVariety").value=P.prepVariety||3; if($("pPrepCook")) $("pPrepCook").value=P.prepCook||"weekly"; if($("pDayNames")) $("pDayNames").value=P.dayNames||"week";
  syncPrepWraps();
  $("pBanking").checked=!!P.banking; $("pBankIntensity").value=P.bankIntensity||"moderate";
  $("pCantHave").value=(P.cantHave||[]).join(", ");
  $("pDislikes").value=(P.dislikes||[]).join(", ");
  $("pLikes").value=(P.likes||[]).join(", ");
  $("pSuppNotes").value=P.suppNotes||"";
  $("pAttest").checked=!!P.attest;
  $("pNote").value=P.note||"";
  state.profile.allergens = Object.assign({}, P.allergens||{});
  state.profile.supplements = Object.assign({}, P.supplements||{});
  state.profile.screen = Object.assign({}, P.screen||{});
  renderAllergenChips(); renderSupplementChips(); renderScreenChips(); updateScreenBanner(); showDeadWords();
}

const GLUTEN_KW = ["wheat","bread","pasta","barley","couscous","gluten","bagel","english muffin","seitan","rye","bulgur","flour tortilla","malt","spelt","farro","semolina","durum","orzo","graham","panko","breadcrumb","cracker","pretzel"];
const isGlutenFood = f => foodHas(f, t => kwHit(t, GLUTEN_KW));

const BANK = { mild:0.96, moderate:0.92, aggressive:0.87 };
function bankFactors(intensity){
  const wd = BANK[intensity] || BANK.moderate;
  const we = (7 - 5*wd)/2;
  return [we, wd, wd, wd, wd, wd, we];
}
function dayTargets(P, di){
  const base = { tCal:+P.tCal, tPro:+P.tPro, tCarb:+P.tCarb, tFat:+P.tFat };
  if(!P.banking) return base;
  const f = bankFactors(P.bankIntensity)[di] || 1;
  const cal = Math.round(base.tCal * f);
  const pro = base.tPro;
  const remCal = Math.max(0, cal - pro*4);
  const baseRem = Math.max(1, base.tCarb*4 + base.tFat*9);
  const sc = remCal / baseRem;
  return { tCal:cal, tPro:pro, tCarb:Math.round(base.tCarb*sc), tFat:Math.round(base.tFat*sc) };
}
function curTargets(){ return dayTargets(state.profile, state.dayIdx); }

function calcTargets(){
  const lb=+$("cWeight").value, inch=+$("cHeight").value, age=+$("cAge").value||35;
  if(!lb || !inch){ $("calcHint").textContent="Enter weight and height first."; return; }
  const kg=lb/2.2046, cm=inch*2.54;
  const bmr = 10*kg + 6.25*cm - 5*age + (state.profile.sex==="male"?5:-161);
  const tdee = bmr * (+$("cActivity").value);
  const cal = Math.round(tdee * (+$("cGoal").value) / 10) * 10;
  const pro = Math.round(lb * 0.9);
  const fat = Math.round(cal*0.25/9);
  const carb = Math.max(0, Math.round((cal - pro*4 - fat*9)/4));
  $("tCal").value=cal; $("tPro").value=pro; $("tCarb").value=carb; $("tFat").value=fat;
  const gm = +$("cGoal").value; if($("pGoal")) $("pGoal").value = gm > 1 ? "gain" : gm < 1 ? "loss" : "maintain";
  state.profile.goal = $("pGoal") ? $("pGoal").value : state.profile.goal;
  state.profile.tCal=cal; state.profile.tPro=pro; state.profile.tCarb=carb; state.profile.tFat=fat;
  state.profile.weightLb=lb;
  $("calcHint").innerHTML=`Maintenance ≈ <b>${Math.round(tdee)}</b> cal/day → target <b>${cal}</b> cal · <b>${pro}g</b> protein · ${carb}g carb · ${fat}g fat.`;
  if(state.meals.length) renderScore();
}

function solve3(A, b){
  const det = m => m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])
                 - m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])
                 + m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]);
  const D = det(A); if (Math.abs(D) < 1e-9) return null;
  const col = i => A.map((r,ri) => r.map((v,ci) => ci===i ? b[ri] : v));
  return [det(col(0))/D, det(col(1))/D, det(col(2))/D];
}
function greedy(pf, cf, ff, bP, bC, bF){
  const gp = pf.protein_g>0 ? bP/(pf.protein_g/100) : 0;
  const gc = cf.carb_g>0    ? Math.max(0,(bC - pf.carb_g/100*gp))/(cf.carb_g/100) : 0;
  const gf = ff.fat_g>0     ? Math.max(0,(bF - pf.fat_g/100*gp - cf.fat_g/100*gc))/(ff.fat_g/100) : 0;
  return [gp, gc, gf];
}
const MEAL_NAMES = {
  3:["Breakfast","Lunch","Dinner"],
  4:["Breakfast","Lunch","Snack","Dinner"],
  5:["Breakfast","Snack","Lunch","Snack","Dinner"],
  6:["Breakfast","Snack","Lunch","Snack","Dinner","Evening snack"]
};

let seedCounter = 7;
function mulberry32(a){a|=0;return function(){a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function seededShuffleTop(arr,n,seed){
  const cut=Math.min(n,arr.length), head=arr.slice(0,cut), tail=arr.slice(cut), rnd=mulberry32(seed);
  for(let i=head.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1)); const t=head[i];head[i]=head[j];head[j]=t;}
  return head.concat(tail);
}
const capG = g => Math.min(500, Math.max(0, Math.round(g/5)*5));
const PORTIONS = window.OB_PORTIONS || {};
const DRAFT_GRANOLA_G = 60;
let drafting = false;
function maxServeG(f){
  let c = maxServeGRaw(f);
  const p = !f.recipe && PORTIONS[f.id];
  if(p && p.max > 0) c = /^coffee|\btea, brewed/i.test(f.name) ? p.max : Math.min(c, p.max);
  const pack = f.brands && (f.portions||[]).find(p => /^1 (shake|bottle|pouch)\b/i.test(p.label)
    || (/^1 can\b/i.test(p.label) && !/\bcanned\b/i.test(f.name) && /drink|shake|soda|seltzer|sparkling|milk|kefir|juice|coffee|kombucha|energy/i.test(f.name)));
  if(pack) c = Math.max(c, pack.grams);
  const u = unitGrams(f);
  if(u > 0){ c = Math.max(c, u); const step = u <= 50 ? u : u/2; c = Math.max(step, Math.floor(c/step)*step); }
  return drafting && !f.recipe && /^granola/i.test(f.name) ? Math.min(c, DRAFT_GRANOLA_G) : c;
}
function maxServeGRaw(f){
  const n=(f.name||"").toLowerCase(), c=f.cat;
  const cP=state.profile;
  const carbMult = (cP&&+cP.tCal>0) ? Math.max(1, Math.min(1.9, ((+cP.tCarb*4)/(+cP.tCal))/0.38)) : 1;
  if(POWDER_RE.test(n)){
    const d = state.profile && state.profile.diet;
    return (d==="vegan"||d==="ovo") ? 90 : 45;
  }
  if(c==="Fats & Oils")  return 15;
  if(!f.recipe){
    if(/^mayonnaise/.test(n)) return 30;
    if(/^(tahini|peanut butter|almond butter|cashew butter|sunflower seed butter)/.test(n)) return 32;
    if(/^(miso|gochujang|harissa|chipotle in adobo)|curry paste/.test(n)) return 25;
    if(/^(pesto|chimichurri)/.test(n)) return 30;
  }
  if(c==="Nuts & Seeds") return 45;
  if(/^naan\b/.test(n)) return 180;
  if(/^ramen noodles\b/.test(n)) return 140;
  if(/tortilla|bagel|english muffin|pita|\bbun\b|\broll\b|naan|\bwrap\b/.test(n)) return 92;
  if(/arepa/.test(n)) return Math.round(150*carbMult);
  if(/\bbread\b/.test(n)) return Math.round(84*carbMult);
  if(/rice cake|cracker|pretzel|chip\b/.test(n)) return 40;
  if(c==="Grains & Starches" && (f.kcal||0) >= 250) return Math.round(100*carbMult);
  if(c==="Grains & Starches") return Math.round(280*carbMult);
  if(c==="Legumes")      return 230;
  if(/avocado/.test(n) && c!=="Fats & Oils") return (state.profile && state.profile.glp1) ? 100 : 150;
  if(c==="Fruits")       return Math.round(220*carbMult);
  if(c==="Protein"||c==="Seafood") return 285;
  if(/\bbutter\b|\bghee\b/.test(n) && !/peanut|almond|cashew|sunflower|nut butter|sesame|apple butter/.test(n)) return 15;
  if(/\bhoney\b|maple syrup|agave|\bjam\b|jelly|syrup/.test(n) && !/sugar-free/.test(n)) return 25;
  if(c==="Eggs & Dairy"){
    if(/\bcottage cheese\b/.test(n)) return 250;
    if(/ricotta/.test(n)) return 200;
    if(/parmesan|parmigiano|pecorino|romano|grated/.test(n)) return 30;
    if(/cheese|mozzarella|cheddar|\bfeta\b|swiss|provolone|gouda|brie|\bgoat\b|gruyere|monterey|colby|paneer|halloumi/.test(n)) return 80;
    return /\begg\b/.test(n)&&!/eggplant/.test(n) ? 200 : 350;
  }
  if(c==="Condiments & Misc" && !/broth|stock|\bmilk\b|water|juice|puree|sauce, marinara|marinara/.test(n)) return 60;
  return 320;
}
const clampServe = (f,g) => Math.min(maxServeG(f), Math.max(0, Math.round(g/5)*5));

function leanFatTarget(P){
  const cal=+(P&&P.tCal)||0, fat=+(P&&P.tFat)||0;
  if(!(cal>0 && fat>0)) return false;
  const plant = P.diet==="vegan" || P.diet==="vegetarian" || P.diet==="ovo";
  const hiProt = (+P.tPro*4)/cal > 0.40;
  return (fat*9/cal) < ((plant||hiProt) ? 0.30 : 0.23);
}
const leanProtScore = f => (f && f.protein_g>0) ? -(f.fat_g/f.protein_g) : -99;

function tightCarbTarget(P){
  const cal=+(P&&P.tCal)||0, carb=+(P&&P.tCarb)||0;
  if(!(cal>0 && carb>0)) return false;
  return (carb*4/cal) < 0.25;
}
const netCarb = f => f ? Math.max(0, (f.carb_g||0)-(f.fiber_g||0)) : 0;
function isLowCarbVeg(f){
  if(!f || f.cat!=="Vegetables") return false;
  if(/potato|corn|\bpeas\b|carrot|beet|parsnip|squash|plantain|yam|cassava|sweet potato/i.test(f.name)) return false;
  return netCarb(f) <= 5;
}

function buildPools(P, seed){
  const pool = draftFoods(P);
  if (pool.length < 3) return null;
  const rank = arr => arr.sort((a,b) =>
    ((isDisliked(a,P)?1:0)-(isDisliked(b,P)?1:0)) ||
    ((isLiked(a,P)?0:1)-(isLiked(b,P)?0:1)) );
  const PROT_CATS=["Protein","Seafood","Eggs & Dairy"];
  const CARB_PRI={"Grains & Starches":0,"Legumes":1,"Fruits":2};
  let proteins = pool.filter(f => PROT_CATS.includes(f.cat) && f.protein_g>=8 && role(f)==="protein")
                     .sort((a,b)=>(b.protein_g/Math.max(b.kcal,1))-(a.protein_g/Math.max(a.kcal,1)));
  let carbs    = pool.filter(f => f.cat in CARB_PRI && f.carb_g>=8)
                     .sort((a,b)=> (CARB_PRI[a.cat]-CARB_PRI[b.cat]) || (b.fiber_g-a.fiber_g));
  let fats     = pool.filter(f => (f.cat==="Nuts & Seeds"||f.cat==="Fats & Oils") && f.fat_g>=20)
                     .sort((a,b)=> ((a.cat==="Nuts & Seeds"?0:1)-(b.cat==="Nuts & Seeds"?0:1)));
  let vegs     = pool.filter(f => f.cat==="Vegetables");
  if (!proteins.length) proteins = pool.slice().sort((a,b)=>b.protein_g-a.protein_g).slice(0,4);
  if (!carbs.length)    carbs    = pool.slice().sort((a,b)=>b.carb_g-a.carb_g).slice(0,4);
  if (!fats.length)     fats     = pool.slice().sort((a,b)=>b.fat_g-a.fat_g).slice(0,4);
  proteins=seededShuffleTop(proteins,8,seed+1); carbs=seededShuffleTop(carbs,10,seed+2);
  fats=seededShuffleTop(fats,8,seed+3);         vegs=seededShuffleTop(vegs,99,seed+4);
  rank(proteins); rank(carbs); rank(fats); rank(vegs);
  return {proteins,carbs,fats,vegs};
}

function buildMealItems(pf, cf, ff, veg, per, produceGrams){
  const items=[]; let bP=per.P, bC=per.C, bF=per.F;
  const tight = tightCarbTarget(state.profile);
  if (veg){
    const g = produceGrams || 150;
    items.push({id:veg.id, grams:g, fixed:true});
    bP-=veg.protein_g/100*g; bC-=veg.carb_g/100*g; bF-=veg.fat_g/100*g;
  }
  const A=[[pf.protein_g/100,cf.protein_g/100,ff.protein_g/100],
           [pf.carb_g/100,   cf.carb_g/100,   ff.carb_g/100],
           [pf.fat_g/100,    cf.fat_g/100,    ff.fat_g/100]];
  let x = solve3(A,[bP,bC,bF]);
  if (!x || x.some(v=>!isFinite(v) || v<0)) x = greedy(pf,cf,ff,bP,bC,bF);
  const rows=[];
  const allocCap = (pf.protein_g>0 && per && per.P>0) ? Math.max(30, (per.P*1.4)/(pf.protein_g/100)) : Infinity;
  const protFloor = Math.min(maxServeG(pf), allocCap, isProteinPowder(pf) ? 28 : (/^Egg, whole/i.test(pf.name) ? 100 : 70));
  if (clampServe(pf,x[0])>0)   rows.push({id:pf.id, grams:Math.max(protFloor, clampServe(pf,x[0]))});
  if (clampServe(cf,x[1])>=20) rows.push({id:cf.id, grams:clampServe(cf,x[1])});
  if (clampServe(ff,x[2])>=10) rows.push({id:ff.id, grams:clampServe(ff,x[2])});
  rows.forEach(r => { if(!items.find(it=>it.id===r.id)) items.push(r); });
  if (!items.some(it=>it.id===pf.id))
    items.push({id:pf.id, grams:Math.min(maxServeG(pf), Math.max(isProteinPowder(pf)?28:(/^Egg, whole/i.test(pf.name)?100:90), clampServe(pf,x[0])))});
  if (cf && !items.some(it=>it.id===cf.id) && !tight)
    items.push({id:cf.id, grams:Math.max(35, clampServe(cf,x[1]))});
  return items;
}

const BK_PROTEIN_OK = f => /egg|yogurt|cottage|whey|bacon|\bham\b|tofu|tempeh/i.test(f.name);
const BK_CARB_OK    = f => f.cat==="Fruits" || /oat|bread|bagel|english muffin|potato|banana/i.test(f.name);
const slotWeight = name => { const n=name.toLowerCase();
  return n.includes("dinner")?1.4 : n.includes("lunch")?1.2 : n.includes("breakfast")?1.0 : n.includes("snack")?0.55 : 1; };
function buildSnackItems(pf, cf, per){
  const items=[];
  const pg = pf.protein_g>0 ? capG(per.P/(pf.protein_g/100)) : 100;
  if (pg>0) items.push({id:pf.id, grams:pg});
  const remC = per.C - pf.carb_g/100*pg;
  const cg = cf.carb_g>0 ? capG(remC/(cf.carb_g/100)) : 0;
  if (cg>=20) items.push({id:cf.id, grams:cg});
  if (!items.length) items.push({id:pf.id, grams:100});
  return items;
}
function compileTemplate(t){
  const re = s => { if(!s) return null; try { return new RegExp(s,"i"); } catch(e){ return null; } };
  const reExtra = (t.extras||[]).map(e => ({ re: re((Array.isArray(e)?e[0]:e.food||"").replace(/,/g,"")), g:(Array.isArray(e)?e[1]:e.g)||15 })).filter(x=>x.re);
  const TITLE_STOP = new Set(["the","and","for","with","over","your","style","bowl","bowls","plate","plates",
    "salad","salads","jar","jars","cups","wrap","wraps","batch","sheet","mason","freezer","meal","prep","high",
    "protein","lean","easy","classic","simple","quick","crispy","creamy","savory","loaded","fresh","crunch","crunchy"]);
  const titleWords = (t.title||"").toLowerCase().replace(/[^a-z\s]/g," ").split(/\s+/)
    .filter(w => w.length>=3 && !TITLE_STOP.has(w));
  const id = t.id || ("t-" + String(t.title||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""));
  return Object.assign({}, t, { id,
    reP:re(t.protein), reC:re(t.carb), reF:re(t.fat), reProd:re(t.produce),
    rePP:re(t.prefProtein), rePC:re(t.prefCarb), rePF:re(t.prefFat), rePProd:re(t.prefProduce),
    reExtra, titleWords });
}
function addExtras(t, items, pool, P, seed){
  if(t.eggBase){
    const we = pool.find(f=>/^Egg, whole/i.test(f.name));
    if(we && !items.some(it=>it.id===we.id)) items.push({id:we.id, grams:Math.max(1,t.eggBase)*50, fixed:true});
  }
  const lean = leanFatTarget(P);
  const tw = t.titleWords || [];
  (t.reExtra||[]).forEach(ex=>{
    const hits = reHits(ex.re, pool);
    if(!hits.length) return;
    const f = hits[(seed||0)%hits.length];
    const named = tw.some(w => normName(f).toLowerCase().indexOf(w) >= 0);
    if(lean && !named && (f.fat_g*ex.g/100) > 3.5) return;
    const exCap = (f.cat==="Vegetables"||f.cat==="Fruits") ? Math.min(maxServeG(f), PRODUCE_GRAMS(f)) : maxServeG(f);
    const perMeal = (+P.tCal||0)/Math.max(+P.meals||4,1);
    const scale = perMeal>0 ? Math.min(1, Math.max(0.5, perMeal/550)) : 1;
    const g = (f.cat==="Vegetables") ? ex.g : Math.round(ex.g*scale/5)*5 || ex.g;
    if(!items.some(it=>it.id===f.id)) items.push({id:f.id, grams:Math.min(Math.max(5,g), exCap), fixed:true});
  });
  const m = (t.method||"") + " " + (t.oil||"");
  const oilMethod = /\b(sear|stir.?fry|saut|pan.?fry|fry the|brown the|crisp|wok|skillet)\b/i.test(m)
                 || /\b(brush|teaspoon|tablespoon|film|drizzle|coat|heat)\b[^.]{0,30}\boil\b/i.test(m);
  const pureRaw = /\b(no.?cook|no real cooking|just blend|smoothie|overnight oats?|no cooking needed|assemble it cold|served? cold|build cold)\b/i.test(m)
               && !/\b(sear|saut|fry|roast|bake|grill|simmer|boil|steam|poach|skillet|wok|oven)\b/i.test(m);
  const spraysOnly = /spray oil|quick mist|cooking spray|mist of/i.test(m) && !/\b(brush|teaspoon|tablespoon|pour|film|drizzle|coat)\b[^.]{0,30}\boil\b/i.test(m);
  if(oilMethod && !pureRaw && !spraysOnly){
    const hasOil = items.some(it=>{ const f=FOOD_BY_ID[it.id]; return f && (f.cat==="Fats & Oils" || /\bbutter\b/i.test(f.name)); });
    if(!hasOil){
      const hot = /sear|stir.?fry|wok|crisp|520F|450F|high.?heat|ripping/i.test(m);
      const oil = pool.find(f=>f.name===(hot?"Avocado oil":"Olive oil")) || pool.find(f=>f.cat==="Fats & Oils" && !/flax/i.test(f.name));
      if(oil) items.push({id:oil.id, grams: lean?2:5, fixed:true});
    }
  }
}
const TEMPLATES = (window.OB_MEAL_TEMPLATES || []).map(compileTemplate).filter(t=>t.reP && t.slot);
function tplSlot(name){ const n=(name||"").toLowerCase();
  return /breakfast/.test(n) ? "breakfast"
       : /snack|evening/.test(n) ? "snack"
       : /lunch/.test(n) ? "lunch"
       : /dinner|dessert|treat/.test(n) ? "dinner" : "lunch"; }
const normName = f => f.name.replace(/,/g,"");
const plainName = f => f.name.split(",")[0].replace(/\s*\(.*\)/,"").trim().toLowerCase();
const _twReCache = {};
const TITLE_ALIAS = { toast:/\bbread\b|english muffin|bagel|crispbread/, toasts:/\bbread\b|english muffin|bagel|crispbread/,
  wrap:/tortilla/, wraps:/tortilla/, taco:/tortilla/, tacos:/tortilla/, burrito:/tortilla/, burritos:/tortilla/,
  quesadilla:/tortilla/, quesadillas:/tortilla/, sandwich:/\bbread\b|\broll\b|\bbun\b|pita|bagel|english muffin/,
  sandwiches:/\bbread\b|\broll\b|\bbun\b|pita|bagel|english muffin/, crispbread:/crispbread/ };
const titleWordNames = (lcName, w) => titleWordHit(lcName, w) || !!(TITLE_ALIAS[w] && TITLE_ALIAS[w].test(lcName));
function titleWordHit(lcName, w){
  let re = _twReCache[w];
  if(!re){ re = _twReCache[w] = new RegExp('\\b'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+(w.length<=3?'\\b':'')); }
  return re.test(lcName);
}
const reHits = (re, pool) => re ? pool.filter(f=>re.test(normName(f))) : [];
function tplBuildable(t, pool, slotType){
  if(!reHits(t.reP, pool).length) return false;
  if(slotType!=="snack"){
    if(t.reC && !reHits(t.reC,pool).length) return false;
    if(t.reF && !reHits(t.reF,pool).length) return false;
  }
  return true;
}
const isRefinedCarb = f => /\brice\b|white bread|\bbagel\b|couscous/i.test(f.name)
  ? !/cauliflower|rice cake/i.test(f.name)
  : /\bpasta\b/i.test(f.name) && !/carbe diem|whole.?wheat|whole.?grain/i.test(f.name);
function budgetScore(f){
  if(!f) return 0;
  const n=(f.name||"").toLowerCase();
  if(BUDGET_FOODS.has(f.name)) return 10;
  if(/lentil|split pea|pinto|black bean|navy bean|kidney bean|chickpea|\bbean/.test(n)) return 8;
  if(/egg white|egg whole|\begg/.test(n)) return 6;
  if(/cottage cheese|dry milk|\bmilk\b|\btofu|tempeh/.test(n)) return 5;
  if(/\boat|brown rice|\bpotato|cabbage|carrot|banana|onion/.test(n)) return 4;
  if(/salmon|shrimp|scallop|sirloin|steak|tenderloin|halibut|cod|tilapia|trout/.test(n)) return -4;
  return 0;
}
function pickTplFood(re, prefRe, pool, P, seed, avoid, slot, titleWords){
  let cands = reHits(re, pool);
  if(!cands.length) return null;
  const titleNamed = f => titleWords && titleWords.length && titleWords.some(w=>normName(f).toLowerCase().indexOf(w)>=0);
  const gain = P.goal==="gain";
  if(!gain && cands.some(f=>!isRefinedCarb(f))) cands = cands.filter(f=>!isRefinedCarb(f) || isLiked(f,P) || titleNamed(f));
  const titleNamesAll = f => !!(titleWords && titleWords.length) && normName(f).toLowerCase().replace(/[^a-z\s]/g," ").split(/\s+/)
    .filter(w=>w.length>2).every(w=>titleWords.includes(w) || titleWords.includes(w+"s") || titleWords.includes(w.replace(/s$/,"")));
  if(cands.some(f=>!f.recipe && f.cat!=="Sweet Treats & Snacks"))
    cands = cands.filter(f=>(!f.recipe && f.cat!=="Sweet Treats & Snacks") || titleNamesAll(f));
  if(slot==="produce" && cands.some(f=>f.cat!=="Condiments & Misc"))
    cands = cands.filter(f=>f.cat!=="Condiments & Misc" || titleNamesAll(f));
  if(tightCarbTarget(P) && cands.some(f=>isLowCarbVeg(f)))
    cands = cands.filter(f=>isLowCarbVeg(f) || f.cat!=="Vegetables" || isLiked(f,P) || titleNamed(f));
  if(slot==="protein" && !(P.diet==="vegan"||P.diet==="ovo") && cands.some(f=>!isProteinPowder(f)))
    cands = cands.filter(f=>!isProteinPowder(f) || isLiked(f,P) || titleNamed(f));
  if(prefRe){ const pc=cands.filter(f=>prefRe.test(normName(f))); if(pc.length) cands=pc; }
  if(slot==="protein" && titleWords && titleWords.some(w=>/^(egg|migas|frittata|scramble|omelet|omelette|huevos|benedict|shakshuka|quiche|deviled)$/.test(w))){
    const eggs = cands.filter(f=>/\begg/i.test(f.name) && !exclusion(f,P) && !isDisliked(f,P));
    if(eggs.length) cands = eggs;
  }
  if(titleWords && titleWords.length && cands.length>1){
    const tScore = f => { const n=normName(f).toLowerCase(); return titleWords.reduce((s,w)=>s+(titleWordNames(n,w)?1:0),0); };
    const scored = cands.map(f=>[f,tScore(f)]);
    const max = Math.max.apply(null, scored.map(x=>x[1]));
    if(max>0){
      const top = scored.filter(x=>x[1]===max).map(x=>x[0]);
      const liked = top.filter(f=>!isDisliked(f,P));
      cands = liked.length ? liked : top;
    }
  }
  cands = cands.slice().sort((a,b)=>
    ((isDisliked(a,P)?1:0)-(isDisliked(b,P)?1:0)) ||
    ((isLiked(a,P)?0:1)-(isLiked(b,P)?0:1)) ||
    (slot==="protein" && leanFatTarget(P) ? (leanProtScore(b)-leanProtScore(a)) : 0) ||
    (tightCarbTarget(P) && a.cat==="Vegetables" ? (netCarb(a)-netCarb(b)) : 0) ||
    (slot==="fat"     && leanFatTarget(P) ? ((a.fat_g||0)-(b.fat_g||0))           : 0) ||
    (P.budget ? (budgetScore(b)-budgetScore(a)) : 0) ||
    (P.volume ? (satietyScore(b)-satietyScore(a)) : 0) ||
    (slot==="carb" ? (gain ? (fibrePerKcal(a)-fibrePerKcal(b)) : (satietyScore(b)-satietyScore(a))) : 0) ||
    (slot==="fat" ? ((gain ? Math.round(fibrePerKcal(a)/3)-Math.round(fibrePerKcal(b)/3) : 0) || (fatQuality(b)-fatQuality(a))) : 0) ||
    (slot==="protein" ? (proteinPickScore(b,P)-proteinPickScore(a,P)) : 0) ||
    (slot==="protein" ? (fishPref(b)-fishPref(a)) : 0) ||
    ((P.diet!=="vegan"&&P.diet!=="vegetarian"&&P.diet!=="ovo"&&/kimchi/i.test(a.name+b.name)) ?
      ((/vegan|plant/i.test(a.name)?1:0)-(/vegan|plant/i.test(b.name)?1:0)) : 0) ||
    (gain ? 0 : ((isRefinedCarb(a)?1:0)-(isRefinedCarb(b)?1:0))) ||
    (P.gut ? (gutFoodScore(b)-gutFoodScore(a)) : 0) ||
    (satietyScore(b)-satietyScore(a)) );
  const tierRank = f => isLiked(f,P) ? 0 : (({ most:1, specialty:2 })[tierOf(f)] || 0);
  cands = cands.slice().sort((a,b)=>tierRank(a)-tierRank(b));
  const fresh = avoid ? cands.filter(f=>!avoid.has(f.id)) : cands;
  const use = (fresh && fresh.length) ? fresh : cands;
  const top = use.slice(0, Math.min((P.goal==="gain" && slot==="carb") ? 2 : 4, use.length));
  return top[seed % top.length];
}
const PRODUCE_GRAMS = f => {
  const glp1 = state.profile && state.profile.glp1;
  const volume = state.profile && state.profile.volume;
  const tight = tightCarbTarget(state.profile);
  if(f && /kimchi|sauerkraut/i.test(f.name)) return 50;
  if(f && /\b(garlic|ginger|basil|cilantro|parsley|dill|mint|rosemary|thyme|sage|chives|scallion|shallot)\b/i.test(f.name) && !/pickle/i.test(f.name)) return 6;
  if(f && /\bonion\b/i.test(f.name) && !/green onion/i.test(f.name)) return glp1 ? 40 : (volume ? 90 : 70);
  if(f && (f.cat==="Legumes" || /\b(beans|lentils|chickpeas|black-eyed peas|split peas|edamame|soybeans)\b/i.test(f.name)))
    return glp1 ? 60 : (volume ? 110 : 90);
  if(f && /\bcorn\b|green peas|\bpeas,/i.test(f.name) && !/popcorn|cornmeal/i.test(f.name))
    return glp1 ? 55 : (volume ? 100 : 80);
  if(f && f.cat==="Fruits") return tight ? 60 : (glp1 ? 80 : (volume ? 150 : 120));
  if(f && /\b(spinach|arugula|lettuce|romaine|kale|chard|watercress|spring mix|mixed greens|mesclun|spring greens|baby greens)\b/i.test(f.name) && !/cooked/i.test(f.name))
    return glp1 ? 30 : (volume ? 90 : 60);
  if(tight) return isLowCarbVeg(f) ? (glp1 ? 120 : 200) : (glp1 ? 60 : 90);
  return glp1 ? 90 : (volume ? 260 : 185);
};
function satietyScore(f){
  if(!f) return 0;
  const ed=(f.kcal||0)/100;
  let s=(f.protein_g||0)*0.6 + (f.fiber_g||0)*1.3 - ed*7;
  if(f.cat==="Vegetables"||f.cat==="Fruits") s+=6;
  const n=(f.name||"").toLowerCase();
  if(/sweet potato/.test(n)) s+=14;
  else if(/\bpotato/.test(n)) s+=20;
  if(/\boat/.test(n)) s+=10;
  if(/bean|lentil|chickpea|edamame|\bpea/.test(n)) s+=8;
  if(/carbe diem|carb balance/.test(n)) s+=14;
  if(/quinoa|barley|whole wheat|whole grain|\bbulgur/.test(n)) s+=5;
  if(/\brice\b/.test(n) && !/cauliflower/.test(n)) s-=8;
  if(/white bread|bagel|couscous|\bpasta\b/.test(n) && !/carbe diem|whole wheat|whole grain|chickpea/.test(n)) s-=6;
  if(/shirataki|konjac/.test(n)) s-=30;
  return s;
}
function fatQuality(f){
  if(!f) return 0;
  let s = -(f.satfat_g||0) + (f.epa_dha_mg||0)/100;
  if(/\b(chia|hemp|flax|flaxseed|linseed)\b/i.test(f.name||"")) s -= 3;
  return s;
}
const FISH_RE = /salmon|tuna|sardine|mackerel|trout|\bcod\b|tilapia|pollock|shrimp|mussel|herring|anchovy|halibut|haddock|snapper|crab|scallop|oyster|\bfish\b/i;
function fishPref(f){
  const n=(f.name||"").toLowerCase();
  if(!FISH_RE.test(n)) return 0;
  let s = (f.epa_dha_mg||0)/300;
  if(/canned/.test(n) && /salmon|tuna|sardine|mackerel/.test(n)) s += 4;
  if(/sardine|anchovy/.test(n)) s += 2;
  if(/salmon/.test(n) && /atlantic|sockeye|farmed|wild/.test(n) && !/canned/.test(n)) s -= 3;
  if(/albacore|yellowfin|\bahi\b|bigeye/.test(n)) s -= 5;
  return s;
}
const POWDER_RE = /protein powder|protein isolate|\bwhey\b|casein/i;
function isProteinPowder(f){ return POWDER_RE.test(f && f.name || ""); }
function proteinPickScore(f, P){
  if(!f) return 0;
  let s = 0;
  const plantPowderDiet = P && (P.diet==="vegan" || P.diet==="ovo");
  if(isProteinPowder(f)) s -= plantPowderDiet ? 2 : 12;
  if(P && (P.diet==="omnivore" || P.diet==="pescatarian")){
    const a = animalFlags(f), n=(f.name||"").toLowerCase();
    if((a.meat || a.seafood || /\begg\b/.test(n)) && !isProteinPowder(f)) s += 6;
    else if(a.dairy && !isProteinPowder(f)) s += 4;
    else if(!isProteinPowder(f)) s -= 3;
  }
  return s;
}
function tplProteinAnimal(t, pool){
  const hits = reHits(t.reP, pool);
  if(!hits.length) return false;
  return hits.some(f=>{ const a=animalFlags(f); return (a.meat||a.seafood||a.dairy||/\begg\b/i.test(f.name)) && !isProteinPowder(f); });
}
function snackPortion(f){
  if(!f) return 40;
  if(f.cat==="Nuts & Seeds") return 16;
  if(f.cat==="Fats & Oils")  return 10;
  if(/hummus/i.test(f.name))  return 60;
  if(f.cat==="Fruits")        return PRODUCE_GRAMS(f);
  if(f.cat==="Vegetables")    return Math.min(100, PRODUCE_GRAMS(f));
  return 50;
}
function buildSnackFromTemplate(pf, produce, ff, per){
  const items=[];
  if(pf && role(pf)==="protein"){
    let g = pf.protein_g>0 ? Math.round((per.P/(pf.protein_g/100))/5)*5 : 150;
    g = Math.min(maxServeG(pf), Math.max(60, Math.min(250, g)));
    items.push({id:pf.id, grams:g});
  } else if(pf){
    items.push({id:pf.id, grams:snackPortion(pf), fixed:true});
  }
  if(produce && !items.find(it=>it.id===produce.id))
    items.push({id:produce.id, grams:snackPortion(produce), fixed:true});
  if(ff && !items.find(it=>it.id===ff.id))
    items.push({id:ff.id, grams:snackPortion(ff), fixed:true});
  if(!items.length && pf) items.push({id:pf.id, grams:100});
  return items;
}
function addTitleNamedSides(t, items, pool, P, picks){
  const tw = t.titleWords; if(!tw || !tw.length) return;
  const wordsOf = f => { const n=normName(f).toLowerCase(); return tw.filter(w=>titleWordNames(n,w)); };
  const altGroups = ((t.title||"").toLowerCase().match(/\b[a-z]+ or [a-z]+\b/g) || []).map(p=>p.split(" or "));
  [[t.reP,picks.pf],[t.reC,picks.cf],[t.reProd,picks.veg],[t.reF,picks.ff]].forEach(([re,picked])=>{
    if(!re || !picked) return;
    const pickedWords = new Set(wordsOf(picked));
    if(pickedWords.size && items.length < 9 && !items.some(it=>it.id===picked.id)){
      const g = picked.cat==="Vegetables"?60 : picked.cat==="Grains & Starches"?100 : picked.cat==="Legumes"?80
              : picked.cat==="Nuts & Seeds"?15 : picked.cat==="Fats & Oils"?10
              : (picked.cat==="Eggs & Dairy"&&/cheese/i.test(picked.name))?30 : 50;
      items.push({id:picked.id, grams:Math.min(maxServeG(picked), g), titled:true});
    }
    const others = reHits(re, pool).filter(f=>f.id!==picked.id && !exclusion(f,P) && !isDisliked(f,P));
    const coveredWords = new Set(pickedWords);
    let added = 0;
    for(const f of others){
      const covered = w => coveredWords.has(w) || altGroups.some(g=>g.indexOf(w)>=0 && g.some(x=>coveredWords.has(x)));
      const novel = wordsOf(f).some(w=>!covered(w));
      if(novel && items.length < 9 && !items.some(it=>it.id===f.id)){
        const g = f.cat==="Vegetables"?60 : f.cat==="Grains & Starches"?100 : f.cat==="Legumes"?80 : f.cat==="Nuts & Seeds"?15 : f.cat==="Fats & Oils"?5
                : (f.cat==="Eggs & Dairy"&&/cheese/i.test(f.name))?30 : 50;
        items.push({id:f.id, grams:g, fixed:true});
        wordsOf(f).forEach(w=>coveredWords.add(w));
        if(++added >= 2) break;
      }
    }
  });
}
const DIP_FOOD = /hummus|yogurt|\bdip\b|dressing|tzatziki|guacamole|cottage cheese|tahini|sour cream/i;
function markDips(t, items){
  const title = (t && t.title) || "";
  if(!/\bdips?\b|veggie cups?|crudit|platter|\bsticks\b/i.test(title)) return;
  const veg = items.reduce((a,it)=>{ const f=FOOD_BY_ID[it.id]; return a + ((f && f.cat==="Vegetables" && /raw/i.test(f.name)) ? it.grams : 0); }, 0);
  const lim = Math.max(40, Math.min(120, Math.round(veg*1.8/5)*5));
  items.forEach(it=>{ const f=FOOD_BY_ID[it.id]; if(!f || !DIP_FOOD.test(f.name) || f.cat==="Vegetables") return;
    it.capG = Math.min(it.capG||Infinity, lim); it.floorG = Math.min(lim, 50);
    if(it.grams > it.capG) it.grams = it.capG; if(it.grams < it.floorG) it.grams = it.floorG; });
}
function markVessels(t, items, pool){
  const title = (t && t.title) || "";
  const sandwich = /sandwich|\bsub\b|panini|\bmelt\b|\bclub\b|hoagie/i.test(title) && !/open-?faced|toast/i.test(title);
  const tacos = /\btacos\b/i.test(title);
  if(!sandwich && !tacos) return;
  items.forEach(it=>{
    let f = FOOD_BY_ID[it.id]; if(!f) return;
    if(sandwich && /\bbread\b|\brye\b/i.test(f.name) && f.cat==="Grains & Starches") it.minUnits = 2;
    if(tacos && /tortilla/i.test(f.name)){
      if(/burrito|large/i.test(f.name)){
        const small = pool.find(x=>/tortilla/i.test(x.name) && /soft taco|corn tortilla|street/i.test(x.name) && x.name.split(",")[0]===f.name.split(",")[0])
                   || pool.find(x=>/tortilla/i.test(x.name) && /soft taco|corn tortilla|street/i.test(x.name));
        if(small){ it.id = small.id; f = small; }
      }
      it.minUnits = 2;
    }
    if(it.minUnits){ const u=unitGrams(f); if(u>0 && it.grams < it.minUnits*u) it.grams = Math.min(Math.max(maxServeG(f), it.minUnits*u), it.minUnits*u); }
  });
}
const KITCHEN_OVEN = /\b(oven|bake|bakes|baking|broil\w*|sheet[- ]pan|preheat\w*)\b|\bbaked\s+(?:at|for|until|in)\b|\broast(?:ing|s)?\b(?!\s+(?:peanuts|almonds|cashews|red peppers?|garlic))|\b(?:325|350|375|400|425|450|475)\s?°?\s?F\b/i;
const KITCHEN_AIR = /\bair[- ]?fr(?:y|yer|ied|ying)\b/i;
const KITCHEN_GRILL = /\b(grill|grills|grilled|grilling|skewers?|kebabs?)\b(?!\s+pan)/i;
const KITCHEN_SLOW = /\b(slow[- ]cooker|crock[- ]?pot|instant pot|pressure cooker)\b/i;
function tplKitchenOK(t, P){
  if(!P || !(P.noOven || P.noGrill || P.noSlow)) return true;
  const txt = [t.method, t.prepMethod, t.note].filter(Boolean).join(" ");
  if(P.noOven && KITCHEN_OVEN.test(txt) && !(P.airFryer && KITCHEN_AIR.test(txt))) return false;
  if(P.noGrill && KITCHEN_GRILL.test(txt)) return false;
  if(P.noSlow && KITCHEN_SLOW.test(txt)) return false;
  return true;
}
const COOK_FAT_TEXT = /\b(?:(?:extra[- ]virgin\s+)?(?:olive|avocado|canola|vegetable|coconut|toasted sesame|sesame|cooking|neutral)\s+)?oil\b(?!\s*spray)|(?<!(?:peanut|almond|nut|cashew|sunflower|apple|cocoa|seed)\s)\bbutter\b(?!\s*beans)|\bghee\b/i;
const COOK_FAT_FOOD = [[/avocado/i,"Avocado oil"],[/canola|vegetable|neutral/i,"Canola oil"],[/coconut/i,"Coconut oil"],[/sesame/i,"Sesame oil"],[/butter|ghee/i,"Butter, salted"],[/olive/i,"Olive oil"]];
const isCookFat = f => !!f && ((f.cat==="Fats & Oils" && /\boil\b/i.test(f.name)) || /^butter\b|^ghee\b/i.test(f.name));
function addCookingFat(t, items, pool){
  if(items.some(it=>isCookFat(FOOD_BY_ID[it.id]))) return;
  const names = items.map(it=>{ const f=FOOD_BY_ID[it.id]; return f ? normName(f).toLowerCase() : ""; }).join(" | ");
  const offPlate = sn => { const m = sn.match(/^\s*(?:\d{1,2}[.)]\s*)?if (?:your [a-z ]+? (?:is|are|includes?)|it is|it's|they are) (?:the |a |an )?([a-z][a-z -]*?)\s*,/i);
    if(!m || !/\b(?:oil|butter|ghee)\b/i.test(m[1])) return false; const w = m[1].toLowerCase().split(/[\s-]+/).filter(x=>x.length>2);
    return w.length>0 && !w.some(x=>names.includes(x.replace(/(?:es|s)$/,""))); };
  const txt = [t.method, t.prepMethod].filter(Boolean).join(" ").split(/(?<=[.!?])\s+/).filter(sn=>!offPlate(sn)).join(" ")
    .replace(/\b(?:cooking|oil|avocado[- ]oil|olive[- ]oil)\s+spray\b|\bspray\s+oil\b|\bmist\b[^.]*/gi, " ");
  const hit = txt.match(COOK_FAT_TEXT); if(!hit) return;
  const pick = src => (COOK_FAT_FOOD.find(([re])=>re.test(src))||[])[1];
  const want = pick(hit[0]) || pick(String(t.oil||"")) || "Olive oil";
  const f = pool.find(x=>x.name===want) || pool.find(x=>x.name==="Olive oil");
  if(f) items.push({ id:f.id, grams:5, fixed:true, cookFat:true });
}
function tplPool(t, pool, P){
  const tw = t.titleWords; if(!tw || !tw.length || P.volume) return pool;
  const Pv = Object.assign({}, P, { volume:true });
  const slots = [t.reP, t.reC, t.reProd, t.reF].filter(Boolean);
  const extra = FOODS.filter(f => VOLUME_FOODS.has(f.name) && !exclusion(f, Pv) && !isDisliked(f, P)
    && slots.some(re => re.test(normName(f))) && tw.some(w => new RegExp("\\b"+w+"(?:s|es)?\\b").test(normName(f).toLowerCase())));
  return extra.length ? pool.concat(extra.filter(f => !pool.includes(f))) : pool;
}
function buildFromTemplate(t, per, pool, P, seed, used, slotType){
  pool = tplPool(t, pool, P);
  const tw = t.titleWords;
  const pf = pickTplFood(t.reP, t.rePP, pool, P, seed, used.prot, "protein", tw); if(!pf) return null;
  const veg = t.reProd ? pickTplFood(t.reProd, t.rePProd, pool, P, seed+5, used.prod, "produce", tw) : null;
  if(slotType==="snack" || !t.reC){
    const produce = veg || (t.reC ? pickTplFood(t.reC, t.rePC, pool, P, seed+1, null, "carb", tw) : null);
    const ff = t.reF ? pickTplFood(t.reF, t.rePF, pool, P, seed+2, null, "fat", tw) : null;
    const items = buildSnackFromTemplate(pf, produce, ff, per);
    if(BAKED_DISH.test(t.title||"") && t.reC && produce && veg){
      const cf = pickTplFood(t.reC, t.rePC, pool, P, seed+1, null, "carb", tw);
      if(cf && !items.some(it=>it.id===cf.id)) items.push({ id:cf.id, grams:35 });
    }
    let cfNamed = null;
    if(veg && t.reC && tw && tw.length){
      const c = pickTplFood(t.reC, t.rePC, pool.filter(f=>!items.some(it=>it.id===f.id)), P, seed+1, null, "carb", tw);
      if(c && tw.some(w=>titleWordNames(normName(c).toLowerCase(), w))){
        const u = unitGrams(c), n = /toasts\b|\bslices\b|crispbreads\b|crackers\b/i.test(t.title||"") ? 2 : 1;
        items.push({ id:c.id, grams: u > 0 ? Math.round(u*n) : 40, titled:true });
        cfNamed = c;
      }
    }
    addExtras(t, items, pool, P, seed);
    addCookingFat(t, items, pool);
    addTitleNamedSides(t, items, pool, P, {pf, cf:cfNamed, veg:produce, ff});
    markVessels(t, items, pool); markDips(t, items);
    if(tw && tw.length) items.forEach(it=>{ const f=FOOD_BY_ID[it.id]; if(f && tw.some(w=>titleWordHit(normName(f).toLowerCase(), w))) it.titled=true; });
    used.prot.add(pf.id); if(produce) used.prod.add(produce.id);
    return { items };
  }
  const cf = pickTplFood(t.reC, t.rePC, pool, P, seed+1, used.carb, "carb", tw); if(!cf) return null;
  const ff = pickTplFood(t.reF, t.rePF, pool, P, seed+2, used.fat, "fat", tw); if(!ff) return null;
  const items = buildMealItems(pf, cf, ff, veg, per, PRODUCE_GRAMS(veg));
  if((slotType==="lunch" || slotType==="dinner") && (+P.tPro||0)/Math.max(+P.meals||4,1) >= 26 && (pf.cat==="Protein" || pf.cat==="Seafood") && !isProteinPowder(pf)
     && /chicken|beef|steak|sirloin|round|pork|turkey|lamb|bison|venison|duck|salmon|tuna|cod|tilapia|shrimp|trout|mackerel|halibut|snapper|flounder|scallop|mussel|sardine/i.test(pf.name)){
    const it = items.find(x=>x.id===pf.id);
    if(it){ it.floorG = Math.max(it.floorG||0, Math.min(85, maxServeG(pf))); if(it.grams < it.floorG) it.grams = it.floorG; }
  }
  addExtras(t, items, pool, P, seed);
  addCookingFat(t, items, pool);
  addTitleNamedSides(t, items, pool, P, {pf, cf, veg, ff});
  markVessels(t, items, pool); markDips(t, items);
  if(tw && tw.length) items.forEach(it=>{ const f=FOOD_BY_ID[it.id]; if(f && tw.some(w=>titleWordHit(normName(f).toLowerCase(), w))) it.titled=true; });
  used.prot.add(pf.id); used.carb.add(cf.id); used.fat.add(ff.id); if(veg) used.prod.add(veg.id);
  return { items };
}
function fallbackMeal(P, pools, name, slotType, per, i, usedProt){
  if(!pools) return { name, items:[] };
  const isBk=slotType==="breakfast", isSnack=slotType==="snack";
  let protPool=pools.proteins, carbPool=pools.carbs;
  if(isBk||isSnack){
    const bp=pools.proteins.filter(BK_PROTEIN_OK); if(bp.length) protPool=bp;
    const bc=pools.carbs.filter(BK_CARB_OK);       if(bc.length) carbPool=bc;
  }
  const pick=(arr,idx,avoid)=>{ if(!arr.length) return null;
    for(let k=0;k<arr.length;k++){const f=arr[(idx+k)%arr.length]; if(!avoid.has(f.id)) return f;} return arr[idx%arr.length]; };
  const pf = pick(protPool, i, usedProt) || pools.proteins[i%pools.proteins.length];
  if(pf) usedProt.add(pf.id);
  const cf=carbPool[i%carbPool.length], ff=pools.fats[i%pools.fats.length];
  const veg=pools.vegs.length?pools.vegs[i%pools.vegs.length]:null;
  const items = isSnack ? buildSnackItems(pf,cf,per) : buildMealItems(pf,cf,ff,veg,per);
  return { name, items };
}
function titleHonest(t, P){
  const title = (t.title||"").toLowerCase();
  if(/\btofu\b|tempeh|seitan/i.test(title)){
    if(P.diet==="omnivore" && !(P.likes||[]).some(d=>/tofu|tempeh|seitan/i.test(d))) return false;
  }
  if(titleNounIdx(t.title).some(i=>!poolCanDeliver(P, i))) return false;
  { const said = title.replace(/\bpb\b/g," "); if((P.cantHave||[]).some(c => c && avoidText(said, c, true)) || (P.dislikes||[]).some(c => c && avoidText(said, c))) return false; }
  for(const a of ALLERGENS) if(P.allergens && P.allergens[a.key] && kwHit(title, a.kw)) return false;
  const off = bansOf(P, true); if(textBanned(title.replace(/\bpb\b/g," "), off)) return false;
  if((off.has("dairy") && /\b(?:buttery|cheesy)\b/.test(title)) || (off.has("gluten") && /\b(?:carb balance|soba|ramen)\b/.test(title))) return false;
  return true;
}
const TITLE_STOP = new Set(["with","and","the","for","your","style","bowl","bowls","plate","plates","meal","prep",
  "sheet","pan","high","protein","easy","quick","simple","classic","homemade","cooker","slow","one","two","made",
  "cup","cups","jar","jars","wrap","wraps","salad","skillet","bake","baked","roasted","grilled","crispy","crunchy"]);
function titleSig(title){
  return new Set(String(title||"").toLowerCase().replace(/[^a-z0-9\s-]/g," ").split(/[\s-]+/)
    .filter(w=>w.length>2 && !TITLE_STOP.has(w)));
}
const PROT_FAMILY = [["eggs",/^Egg(,| white)/i],["chicken",/chicken/i],["beef",/beef|steak|sirloin|bison/i],["turkey",/turkey/i],
  ["pork",/pork|\bham\b|bacon|sausage/i],["fish",/salmon|tuna|\bcod\b|tilapia|shrimp|mahi|halibut|trout|sardine|mackerel|scallop|crab|lobster|haddock|snapper|pollock|\bfish\b/i],
  ["tofu",/tofu/i],["tempeh",/tempeh/i],["yogurt",/greek yogurt|skyr/i],["cottage cheese",/cottage cheese/i],
  ["powder",/protein powder|whey|casein|pea & rice|protein isolate/i],["legumes",/(?<!green )beans?\b|lentil|chickpea|edamame/i],["seitan",/seitan/i]];
function protFamily(f){
  if(!f || f.cat==="Condiments & Misc") return null;
  for(const [n,re] of PROT_FAMILY) if(re.test(f.name)) return n;
  return null;
}
function mealProtFamilies(m){
  const its = (m.items||[]).map(it=>({it, f:FOOD_BY_ID[it.id]})).filter(x=>x.f);
  const mp = its.reduce((a,x)=>a+(x.f.protein_g||0)*x.it.grams/100, 0);
  const out = new Set();
  its.forEach(x=>{ const fam = protFamily(x.f); if(fam && (x.f.protein_g||0)*x.it.grams/100 >= 0.2*mp) out.add(fam); });
  return out;
}
function famRepeat(title, fams){
  const w = titleSig(title); let worst = 0;
  (fams||[]).forEach(prev=>{ let n=0; w.forEach(x=>{ if(prev.has(x)) n++; }); if(n>worst) worst=n; });
  return worst >= 2 ? 1 : 0;
}
const CTX_RE = {
  asian: /teriyaki|\bsoy\b|sesame|stir.?fry|\bmiso|kimchi|korean|gochujang|bibimbap|\bthai\b|pad kra|lemongrass|banh mi|\bpoke\b|sushi|ramen|soba|udon|fried rice|ginger|hoisin|orange chicken|sweet & sour|kung pao|mapo|takeout|congee|bulgogi|katsu|egg roll|edamame|bok choy|ponzu|tamari|chinese|japanese|vietnamese|dak galbi|larb/i,
  mexican: /taco|burrito|enchilada|fajita|quesadilla|salsa|chipotle|southwest|tex.?mex|\bchili\b|mexican|cilantro.?lime|barbacoa|carnitas|tinga|\bverde\b|pozole|migas|huevos|black bean|pinto|tortilla|nacho|baja/i,
  med: /greek|mediterranean|shawarma|gyro|falafel|tahini|hummus|tzatziki|\bfeta\b|oregano|souvlaki|moroccan|harissa|tagine|shakshuka|za.?atar|lebanese|turkish|persian|meze|tabbouleh|lentil|chickpea/i,
  indian: /curry|masala|tikka|\bdal\b|dahl|chana|korma|keema|tandoori|biryani|saag|palak|vindaloo|indian|anda|matar/i,
  italian: /pasta|marinara|pesto|tuscan|italian|parmesan|caprese|risotto|minestrone|bolognese|cacciatore|lasagna|\bziti\b|piccata|white bean|cannellini/i,
  deli: /sandwich|\bdeli\b|burger|\bbbq\b|reuben|\brye\b|\bhash\b|potato|meatloaf|pork|sausage|brat|pierogi|\bclub\b|melt/i,
  eggs: /\begg|omelet|frittata|scramble|shakshuka|quiche|migas|huevos/i,
  sweet: /\boats?\b|oatmeal|yogurt|parfait|smoothie|shake|pancake|waffle|muffin|\bchia\b|pudding|granola|berr|banana|apple|\bpear\b|peach|peanut butter|\bpb\b|protein bar|brownie|blondie|cookie|cheesecake|cinnamon|vanilla|chocolate|cocoa|matcha|cereal|overnight|jam|honey|mango|cherry|pumpkin spice/i,
};
const MEAL_MAX_ITEMS = 9;
const roomFor = m => !!m && (m.items||[]).length < MEAL_MAX_ITEMS;
function dishContext(m){
  const t = (m && m.dish) || "", c = (m && m.cook) || {};
  const text = t + " " + (c.method||"").slice(0,160);
  const tags = new Set();
  Object.keys(CTX_RE).forEach(k=>{ if(CTX_RE[k].test(k==="sweet" ? t : text)) tags.add(k); });
  if(tags.has("sweet") && (tags.has("eggs") || /savory|miso|scallion|curry|chili/i.test(t))) tags.delete("sweet");
  return tags;
}
const SNACK_STARCH = /popcorn|cracker|rice cake|pretzel|\bchips?\b|crispbread/i;
const DRIED_FRUIT = /raisin|\bdates?\b|dried|prune|dried apricot/i;
function carbSideFits(m, f){
  const tg = dishContext(m), n = f.name, bk = /breakfast/i.test(m.name), snack = /snack/i.test(m.name);
  const items = (m.items||[]).map(it=>FOOD_BY_ID[it.id]).filter(Boolean);
  if(f.cat==="Fruits" && items.filter(x=>x.cat==="Fruits").length >= 2) return false;
  const hasVessel = items.some(x=>/\bbread\b|tortilla|pita|bagel|english muffin|\bbun\b|\bwrap\b|naan|arepa|\brye\b/i.test(x.name)) || /sandwich|wrap|taco|toast|burrito|pita/i.test(m.dish||"");
  const hasStarch = items.some(x=>x.cat==="Grains & Starches" || /potato/i.test(x.name));
  const starchSide = f.cat!=="Fruits";
  if(starchSide && (hasVessel || (hasStarch && !tg.has("sweet")))) return false;
  if(tg.has("sweet") && !/lunch|dinner/i.test(m.name||"")) return f.cat==="Fruits" || /\boats\b|granola|cereal|rice cake|english muffin|\bbread\b|bagel/i.test(n);
  if(DRIED_FRUIT.test(n)) return false;
  if(SNACK_STARCH.test(n)) return snack;
  if(/granola|cereal|\boats\b|oatmeal/i.test(n)) return false;
  if(bk || tg.has("eggs")) return /potato|\bbread\b|english muffin|bagel|tortilla/i.test(n) || f.cat==="Fruits";
  if(snack) return /cracker|rice cake|pita|\bbread\b|pretzel/i.test(n) || f.cat==="Fruits";
  if(/tortilla/i.test(n)) return tg.has("mexican");
  if(/pita|naan/i.test(n)) return tg.has("med") || tg.has("indian");
  if(/pasta|noodle|spaghetti/i.test(n)) return tg.has("italian") || tg.has("asian");
  if(/\bbread\b|bagel|english muffin|\broll\b/i.test(n)) return /soup|stew|chili|salad/i.test(m.dish||"") || tg.has("deli");
  return f.cat!=="Fruits";
}
function fatSideFits(m, f){
  const tg = dishContext(m), n = f.name, d = (m.dish||"");
  if(/avocado/i.test(n)) return !tg.has("sweet") && (tg.has("mexican") || tg.has("eggs") || tg.has("deli") || /salad|toast|bowl|poke|sushi/i.test(d));
  if(/olives/i.test(n)) return tg.has("med") || tg.has("italian");
  if(/almonds|walnuts|pecans|pistachio|chia|hemp|flax|pumpkin seeds|sunflower seeds/i.test(n)) return tg.has("sweet") || /snack/i.test(m.name) || /salad|bowl/i.test(d);
  if(/peanuts|cashews|sesame seeds/i.test(n)) return tg.has("asian") || tg.has("sweet") || /snack/i.test(m.name) || /salad/i.test(d);
  return false;
}
function addBalancingSide(meals, P, key){
  const t = mealsTotals(meals, false);
  const fatRoom = (+P.tFat||0) && t.fat_g < 0.97*(+P.tFat);
  const pool = allowedFoods(P).filter(f=>!f.recipe && !isDisliked(f,P) && !isProteinPowder(f));
  const dayG = id => meals.reduce((a,m)=>a+(m.items||[]).filter(it=>it.id===id).reduce((b,it)=>b+it.grams,0), 0);
  const fatFoods = pool.filter(f=>/^(almonds|walnuts|pecans|pistachio|cashews|peanuts|pumpkin seeds|sunflower seeds|avocado, raw|olives)/i.test(f.name) && (f.protein_g||0) < 22);
  const carbFoods = pool.filter(f=>(f.cat==="Fruits" || f.cat==="Grains & Starches" || /potato/i.test(f.name)) && (f.protein_g||0) <= 12 && (f.carb_g||0) >= 12 && (f.fat_g||0) <= 8);
  if(P.goal==="gain") carbFoods.sort((a,b)=>fibrePerKcal(a)-fibrePerKcal(b));
  const order = key==="protein_g" && fatRoom ? [fatFoods, carbFoods] : [carbFoods];
  const byLight = meals.slice().sort((a,b)=> mealsTotals([a],false).kcal - mealsTotals([b],false).kcal);
  for(const foods of order){
    for(const m of byLight){
      if(!roomFor(m) || (m.items||[]).some(it=>{ const f=FOOD_BY_ID[it.id]; return f && f.recipe; })) continue;
      const f = foods.find(x=>!m.items.some(it=>it.id===x.id) && dayG(x.id)===0 && (fatFoods.indexOf(x)>=0 ? fatSideFits(m,x) : carbSideFits(m,x)));
      if(f){ const g = Math.max(leverFloor({ id:f.id, inSnack:/snack/i.test(m.name||"") }), /avocado/i.test(f.name) ? 50 : f.cat==="Nuts & Seeds" ? 15 : f.cat==="Fruits" ? 80 : 60);
        const sideKcal = (f.kcal||0)*g/100;
        const bk = meals.find(mm=>/breakfast/i.test(mm.name||""));
        const bkP = () => bk ? bk.items.reduce((a,it)=>{ const ff=FOOD_BY_ID[it.id]; return a + (ff ? (ff.protein_g||0)*it.grams/100 : 0); }, 0) : Infinity;
        const payers = meals.flatMap(mm=>(mm.items||[]).map(it=>({it, f:FOOD_BY_ID[it.id], m:mm})))
          .filter(x=>x.f && !x.f.recipe && !x.it.fixed && !x.it.manual && (x.f.kcal||0) > 0 && (x.f[key]||0) >= MACRO_FIT[key].dense)
          .sort((a,b)=>((b.f[key]||0)/b.f.kcal) - ((a.f[key]||0)/a.f.kcal));
        for(const pay of payers){
          const room = (pay.it.grams - leverFloor(pay.it)) * (pay.f.kcal/100);
          if(room < sideKcal) continue;
          const o = pay.it.grams, bk0 = bkP();
          pay.it.grams = Math.round(pay.it.grams - sideKcal/(pay.f.kcal/100));
          if(bkP() < Math.min(25, bk0) - 0.01){ pay.it.grams = o; continue; }
          m.items.push({ id:f.id, grams:g, side:true, inSnack:/snack/i.test(m.name||"") });
          return true;
        }
        return false;
      }
    }
  }
  return false;
}
const cloneCarry = c => { const o = {}; Object.keys(c).forEach(k=>{ const v=c[k]; o[k] = v instanceof Set ? new Set(v) : Array.isArray(v) ? v.slice() : v; }); return o; };
function buildOneDay(P, seed, forceDense, carry){
  const was = drafting; drafting = true;
  try {
    const before = (carry && !forceDense) ? cloneCarry(carry) : null, day = draftDay(P, seed, forceDense, carry);
    if(!day || forceDense) return day;
    const floor = 0.75*fiberTargetG(P), t0 = mealsTotals(day, false); if(t0.fiber_g >= floor) return day;
    const err0 = macroErrOf(day, P), protMin = Math.min(t0.protein_g, 0.96*(+P.tPro||0));
    for(let k=0;k<3;k++){
      const c = before ? cloneCarry(before) : undefined, d = draftDay(P, seed+2003+k*131, false, c); if(!d) continue;
      const t = mealsTotals(d, false);
      if(t.fiber_g < floor || t.protein_g < protMin || macroErrOf(d, P) > err0 + 0.03) continue;
      if(carry && c) Object.keys(c).forEach(key=>{ carry[key] = c[key]; });
      return d;
    }
    return day;
  } finally { drafting = was; }
}
function draftDay(P, seed, forceDense, carry){
  const pool = draftFoods(P);
  if (pool.length < 3) return null;
  const pools = buildPools(P, seed);
  const n = P.meals;
  const names = MEAL_NAMES[n] || Array.from({length:n},(_,i)=>"Meal "+(i+1));
  const w = names.map(slotWeight), wsum = w.reduce((a,b)=>a+b,0) || 1;
  const isBkName = nm => /breakfast/i.test(nm);
  const isSnackName = nm => /snack/i.test(nm);
  const pShare = (+P.tPro*4)/Math.max(+P.tCal,1), tilt = Math.max(0, Math.min(1, (pShare-0.20)/0.08));
  const pw = names.map((nm,i)=> isBkName(nm) ? w[i]*(1+0.4*tilt) : isSnackName(nm) ? w[i]*(1+0.3*tilt) : w[i]), pwsum = pw.reduce((a,b)=>a+b,0) || 1;
  const fw = names.map((nm,i)=> isBkName(nm) ? w[i]*0.7 : isSnackName(nm) ? w[i]*0.6 : w[i]), fwsum = fw.reduce((a,b)=>a+b,0) || 1;
  const used = carry || { prot:new Set(), carb:new Set(), fat:new Set(), prod:new Set(), tpl:new Set(), fam:[] };
  const pfam = {};
  const carry0 = (carry && !forceDense) ? cloneCarry(carry) : null;
  const demandHi = (+P.tPro*4)/Math.max(+P.tCal,1) > 0.24;
  const protScore = t => { const f=reHits(t.reP,pool)[0]; return f ? f.protein_g/Math.max(f.kcal,1) : 0; };
  const animalDiet = P.diet==="omnivore" || P.diet==="pescatarian";
  const mainIdxs = names.map((nm,i)=> tplSlot(nm)!=="snack" ? i : -1).filter(i=>i>=0);
  const plantMainIdx = mainIdxs.length ? mainIdxs[seed % mainIdxs.length] : -1;
  const sideIdxs = names.map((nm,i)=> tplSlot(nm)!=="lunch" && tplSlot(nm)!=="dinner" ? i : -1).filter(i=>i>=0);
  const shakeIdx = sideIdxs.length ? sideIdxs[(seed>>1) % sideIdxs.length] : -1;
  const meals = [];
  for (let i=0;i<n;i++){
    const slotType = tplSlot(names[i]);
    const per = { P:+P.tPro*pw[i]/pwsum, C:+P.tCarb*w[i]/wsum, F:+P.tFat*fw[i]/fwsum };
    const slotMatch = t => t.slot===slotType
      || (P.simple && t.simple && ((slotType==="lunch"&&t.slot==="dinner")||(slotType==="dinner"&&t.slot==="lunch")));
    let cands = TEMPLATES.filter(t=>slotMatch(t) && t.diets && t.diets.indexOf(P.diet)>=0 && titleHonest(t,P) && tplKitchenOK(t,P) && tplBuildable(t,pool,slotType));
    if(P.simple){ const s=cands.filter(t=>t.simple); if(s.length) cands=s; }
    if(demandHi){
      const dense = cands.filter(t=>protScore(t) >= 0.10);
      if(dense.length >= 2) cands = dense;
    }
    if(slotType==="breakfast"){ const lean=cands.filter(t=>protScore(t)>=0.10); if(lean.length>=3) cands=lean; }
    const tplFams = t => { const fams = new Set(reHits(t.reP, pool).map(protFamily).filter(Boolean)); return fams; };
    const pfamRepeat = t => { const fams = tplFams(t);
      if(t.eggBase && (pfam.eggs||0) >= 2) return 1;
      return (fams.size && [...fams].every(f => (pfam[f]||0) >= 2)) ? 1 : 0; };
    const pfamSecond = t => { const fams = tplFams(t);
      if(t.eggBase && (pfam.eggs||0) >= 1) return 1;
      return (fams.size && [...fams].every(f => (pfam[f]||0) >= 1)) ? 1 : 0; };
    if(animalDiet && slotType!=="snack" && i!==plantMainIdx){
      const animalCands = cands.filter(t=>tplProteinAnimal(t,pool));
      if(animalCands.length>=2 && animalCands.some(t=>!pfamRepeat(t))) cands = animalCands;
    }
    if(P.prep && !P.prepFresh){ const pc=cands.filter(t=>t.prepMethod); if(pc.length>=2) cands=pc; }
    if(P.prep && P.prepBatchDays > 1){
      const ok = cands.filter(t=>{ const k=tplKeep(t,pool); return prepOverFridge(P.prepBatchDays, k.fridge) <= 0 || k.freeze; });
      if(ok.length >= 2) cands = ok;
    }
    if(forceDense==="lean"){ const fpp = t => { const f=reHits(t.reP,pool)[0]; return f && f.protein_g>0 ? f.fat_g/f.protein_g : 9; };
      const srt = cands.slice().sort((a,b)=>fpp(a)-fpp(b)); const keep = srt.slice(0, Math.max(3, Math.ceil(srt.length*2/3)));
      if(keep.length>=3) cands = keep; }
    else if(forceDense){ const d=cands.filter(t=>protScore(t)>=0.12); if(d.length>=3) cands=d; }
    const leanT = leanFatTarget(P), tightC = tightCarbTarget(P);
    const tplProtFat = t => { const f=reHits(t.reP,pool)[0]; return (f&&f.protein_g>0)?(f.fat_g/f.protein_g):9; };
    const animalD = P.diet==="omnivore" || P.diet==="pescatarian";
    const tplCarb = t => { const c=reHits(t.reC,pool)[0], p=reHits(t.reP,pool)[0];
      return (c?(c.carb_g||0):0) + (animalD && p && /bean|lentil|chickpea|\bpea\b|edamame/i.test(p.name) ? 40 : 0); };
    const protRepeat = t => {
      const opts = reHits(t.reP, pool);
      if(!opts.length) return 0;
      return opts.every(f=>used.prot.has(f.id)) ? 1 : 0;
    };
    const batchCost = t => (P.prep && P.prepBatchDays > 1) ? tplBatchCost(t, pool, P.prepBatchDays) : 0;
    const tplCost = t => (tightC ? tplCarb(t)/40 : 0) + (leanT ? tplProtFat(t)*Math.max(per.P,1)/20 : 0) + batchCost(t) + protBudgetCost(t) + gainCost(t) + noStarchCost(t);
    const noStarchCost = t => (!t.reC && slotType!=="snack") ? Math.max(0, per.C - 25)/25 : 0;
    const gainCost = t => {
      if(P.goal!=="gain") return 0;
      const cs = reHits(t.reC, pool), p = reHits(t.reP, pool)[0];
      const fpk = cs.length ? Math.min(...cs.map(fibrePerKcal)) : 0;
      let k = fpk >= 7 ? 2 : fpk >= 3 ? 1 : fpk >= 1.5 ? 0.5 : 0;
      if(animalD && p && /bean|lentil|chickpea|\bpea\b/i.test(p.name)) k += 1;
      if(i===shakeIdx && SHAKE_TITLE.test(t.title) && !meals.some(m=>SHAKE_TITLE.test(m.dish||""))) k -= 1;
      return k; };
    const tplRepW = P.prep ? 5 : 1;
    const sameDay = t => meals.some(m=>m.dish===t.title) ? 1 : 0;
    const protBudgetCost = t => {
      if(!(per.P > 0)) return 0;
      const f = reHits(t.reP, pool)[0]; if(!f) return 0;
      const pd = (f.protein_g||0)/100;
      const minG = isProteinPowder(f) ? 25 : (f.cat==="Protein"||f.cat==="Seafood") ? Math.min(85, Math.max(56, per.P*0.75/Math.max(pd,0.01))) : /egg/i.test(f.name) ? 100 : 60;
      let minP = pd*minG + (t.eggBase ? t.eggBase*6.3 : 0);
      (t.reExtra||[]).forEach(x=>{ const e = pool.find(ff=>x.re.test(normName(ff))); if(e) minP += (e.protein_g||0)*x.g/100; });
      return Math.max(0, (minP - per.P*1.25)/per.P) * 2;
    };
    cands = seededShuffleTop(cands, cands.length, seed + i*13 + 1)
      .sort((a,b)=> (sameDay(a)-sameDay(b)) || ((pfamRepeat(a)*5 + pfamSecond(a)*2 + famRepeat(a.title,used.fam)*2 + protRepeat(a)*2 + (used.tpl.has(a.id)?tplRepW:0)) - (pfamRepeat(b)*5 + pfamSecond(b)*2 + famRepeat(b.title,used.fam)*2 + protRepeat(b)*2 + (used.tpl.has(b.id)?tplRepW:0)))
                 || (tplCost(a)-tplCost(b)));
    if(!P.prep || P.prepFresh) cands = [...cands.filter(t=>!tplBatchOnly(t)), ...cands.filter(tplBatchOnly)];
    let built=null, chosen=null;
    for(const t of cands){
      const r = buildFromTemplate(t, per, pool, P, seed + i*7, used, slotType);
      if(r && r.items && r.items.length){ built=r; chosen=t; break; }
    }

    if(built){
      used.tpl.add(chosen.id); (used.fam || (used.fam=[])).push(titleSig(chosen.title));
      meals.push({ name:names[i], dish:chosen.title,
        cook:{ method:chosen.method, oil:chosen.oil, season:chosen.season, note:chosen.note, prepMethod:chosen.prepMethod, makes:chosen.makes },
        items:built.items });
    } else {
      meals.push(fallbackMeal(P, pools, names[i], slotType, per, i, used.prot));
    }
    mealProtFamilies(meals[meals.length-1]).forEach(fam => { pfam[fam] = (pfam[fam]||0) + 1; });
  }
  meals.forEach(m=>{ if(/snack/i.test(m.name||"")) (m.items||[]).forEach(it=>{ it.inSnack = true; }); });
  if(P.gut){
    const FERMENTED = /yogurt|kefir|skyr|tempeh|\bmiso|kimchi|sauerkraut|kombucha/i;
    const hasFerment = meals.some(m=>(m.items||[]).some(it=>{ const f=FOOD_BY_ID[it.id]; return f && FERMENTED.test(f.name); }));
    if(!hasFerment){
      const plain = pool.filter(f=>!f.recipe && /^(vegan )?kimchi\b|^sauerkraut/i.test(f.name));
      const fits = (m, f) => { const tg = dishContext(m); if(tg.has("sweet")) return false;
        return /kimchi/i.test(f.name) ? (tg.has("asian") || (tg.has("eggs") && !tg.has("mexican") && !tg.has("med")))
                                      : ((tg.has("deli") || tg.has("eggs")) && !["mexican","asian","indian","italian","med"].some(k=>tg.has(k))); };
      const mains = meals.filter(m=>/dinner|lunch|breakfast/i.test(m.name));
      let placed = false;
      for(const f of plain.slice().sort((a,b)=>((seed+a.id.length)%2)-((seed+b.id.length)%2))){
        const target = mains.find(m=>fits(m,f) && roomFor(m) && !m.items.some(it=>it.id===f.id));
        if(target){ target.items.push({id:f.id, grams:30, fixed:true}); placed = true; break; }
      }
    }
  }
  refineMeals(meals, P);
  boostFiber(meals, P);
  const fatOver0 = (+P.tFat||0) && mealsTotals(meals,false).fat_g > 1.12*(+P.tFat);
  if((demandHi || fatOver0) && !forceDense){
    const tgtP = 0.96*(+P.tPro), fatCeil = (+P.tFat||0) ? 1.12*(+P.tFat) : Infinity;
    const t0 = mealsTotals(meals, false);
    if(t0.protein_g < tgtP || t0.fat_g > fatCeil){
      const draft0 = JSON.parse(JSON.stringify(meals)); boostProtein(draft0, P); fixProteinShortfall(draft0, P);
      const settled0 = settleDay(draft0, P), s0 = mealsTotals(settled0, false);
      let best=settled0, bestP=s0.protein_g, bestHit=(s0.protein_g>=tgtP), bestErr=macroErrOf(settled0,P), bestCarry=null;
      if(bestHit && s0.fat_g <= fatCeil && s0.protein_g <= 1.10*(+P.tPro)) return settled0;
      for(let k=0;k<3;k++){
        const vc = carry0 ? cloneCarry(carry0) : undefined;
        const c=buildOneDay(P, seed+997+k*131, (t0.protein_g >= tgtP && t0.fat_g > fatCeil) ? "lean" : true, vc); if(!c) continue;
        const t=mealsTotals(c,false), hit=(t.protein_g>=tgtP), err=macroErrOf(c,P);
        const pOk = t.protein_g <= 1.10*(+P.tPro);
        const better = bestHit ? (hit && pOk && err<bestErr)
                               : (hit || t.protein_g>bestP);
        if(better){ best=c; bestP=t.protein_g; bestHit=hit; bestErr=err; bestCarry=vc; }
        if(bestHit && mealsTotals(best,false).fat_g <= fatCeil) break;
      }
      if(carry && bestCarry) Object.keys(bestCarry).forEach(key=>{ carry[key] = bestCarry[key]; });
      if(best===settled0) return settled0;
      const once = JSON.parse(JSON.stringify(best)), err1 = macroErrOf(once, P);
      boostProtein(best, P); fixProteinShortfall(best, P);
      const again = settleDay(best, P);
      return macroErrOf(again, P) > err1 ? once : again;
    }
  }
  boostProtein(meals, P);
  fixProteinShortfall(meals, P);
  return settleDay(meals, P);
}
function settleDay(meals, P){
  ensureBreakfastFloor(meals, P);
  sanitizeMeals(meals, P);
  capDayRepeats(meals, P);
  fitCalories(meals, P);
  ensureBreakfastFloor(meals, P);
  fitCalories(meals, P);
  balanceMealSizes(meals, P);
  balanceProteinAcrossMeals(meals, P);
  balancePlate(meals, P);
  const untraded = meals.map(m=>(m.items||[]).map(it=>Object.assign({}, it)));
  const traded = tradePlateBalance(meals, P);
  fitMacros(meals, P);
  if(traded){
    const err = macroErrOfTotals(mealsTotals(meals,false), P), kept = meals.map(m=>m.items);
    meals.forEach((m,k)=>{ m.items = untraded[k]; });
    fitMacros(meals, P);
    if(macroErrOfTotals(mealsTotals(meals,false), P) > err - TRADE_MACRO_COST) meals.forEach((m,k)=>{ m.items = kept[k]; });
  }
  const out = sanitizeMeals(meals, P, {skipPlate:true});
  settleCaloriesExact(out, P);
  return out;
}
const COLD_DISH = /overnight|chia pudding|parfait|smoothie|shake|yogurt (bowl|jar|cup)|jars?\b|no-cook|no-bake|bircher|muesli/i;
const HEAT_STEP = /\b(pan|skillet|bake[ds]?|oven|microwave|cook(?!\s+days?\b)|scramble[ds]?|fr(y|ied)|grill|boil|toast|heat|simmer|roast|air.?fry|griddle|waffle|poach|steam|saute|sear)/i;
function mealEatenCold(meal){
  if(!meal) return false;
  if(COLD_DISH.test(meal.dish||"")) return true;
  const c = meal.cook || {};
  return !!(c.method || c.prepMethod) && !HEAT_STEP.test((c.method||"")+" "+(c.prepMethod||""));
}
function ensureBreakfastFloor(meals, P){
  const bk = meals.find(m=>/breakfast/i.test(m.name));
  if(!bk || !bk.items || !bk.items.length) return;
  const bkProt = () => bk.items.reduce((s,it)=>{const f=FOOD_BY_ID[it.id]; return s+(f?f.protein_g*it.grams/100:0);},0);
  if(bkProt() >= 24.5) return;
  const leanRe = /egg white|greek yogurt|cottage cheese|\bskyr\b|\bkefir\b|^tofu/i;
  const topUp = () => {
    let lever = bk.items.filter(it=>{const f=FOOD_BY_ID[it.id]; return f && leanRe.test(f.name) && !isProteinPowder(f);})
                        .sort((a,b)=>(FOOD_BY_ID[b.id].protein_g||0)-(FOOD_BY_ID[a.id].protein_g||0))[0];
    if(lever){
      lever.fixed = true;
      for(let i=0;i<24 && bkProt()<25; i++) lever.grams = Math.min(maxServeG(FOOD_BY_ID[lever.id]), lever.grams+10);
    }
    const others = {}; meals.forEach(m=>{ if(m!==bk) mealProtFamilies(m).forEach(f=>{ others[f]=(others[f]||0)+1; }); });
    const ADDS = [/egg white, raw/i, /greek yogurt, plain, nonfat/i, /cottage cheese, nonfat/i, /^Skyr/i, /^Tofu/i]
      .map(re => ({re, f: allowedFoods(P).find(f=>re.test(f.name) && !isDisliked(f,P))}))
      .sort((a,b) => ((others[protFamily(a.f)]||0) >= 2 ? 1 : 0) - ((others[protFamily(b.f)]||0) >= 2 ? 1 : 0));
    const coldBk = mealEatenCold(bk);
    for(const {re, f: add} of ADDS){
      if(bkProt() >= 25) break;
      if(coldBk && re.source.indexOf("egg white") >= 0) continue;
      if(!add || bk.items.some(it=>it.id===add.id)) continue;
      bk.items.push({id:add.id, grams:30, fixed:true});
      const it = bk.items[bk.items.length-1];
      for(let i=0;i<24 && bkProt()<25; i++) it.grams = Math.min(maxServeG(add), it.grams+15);
    }
    if(bkProt() < 25){
      const any = bk.items.filter(it=>{const f=FOOD_BY_ID[it.id]; return f && (f.protein_g||0)>=8;})
                          .sort((a,b)=>(FOOD_BY_ID[b.id].protein_g||0)-(FOOD_BY_ID[a.id].protein_g||0))[0];
      if(any){ any.fixed=true; for(let i=0;i<24 && bkProt()<25; i++) any.grams = Math.min(maxServeG(FOOD_BY_ID[any.id]), any.grams+10); }
    }
  };
  topUp();
  refineMeals(meals, P);
  if(bkProt() < 24.5 && mealsTotals(meals, false).protein_g < 1.10*(+P.tPro || Infinity)) topUp();
}
function fitCalories(meals, P){
  const tgt = +P.tCal || 0; if(!tgt || !meals || !meals.length) return;
  const growCat = f => f && (f.cat==="Grains & Starches" || f.cat==="Legumes" || f.cat==="Fruits");
  let addedFillers = 0, lastGap = null, cutProteinNow = false;
  for(let pass=0; pass<16; pass++){
    const gap0 = tgt - mealsTotals(meals,false).kcal;
    if(Math.abs(gap0) <= 80) return;
    const stalled = lastGap!==null && Math.abs(lastGap - gap0) < 15;
    lastGap = gap0;
    const growing = gap0 > 0;
    const levers = [];
    const bkMeal = meals.find(m=>/breakfast/i.test(m.name||""));
    const bkItems = new Set(bkMeal ? bkMeal.items : []);
    const bkProtein = () => bkMeal ? bkMeal.items.reduce((s,x)=>{ const ff=FOOD_BY_ID[x.id];
      return s + (ff ? (ff.protein_g||0)*x.grams/100 : 0); }, 0) : Infinity;
    meals.forEach(m=>m.items.forEach(it=>{ const f=FOOD_BY_ID[it.id];
      if(!f || f.recipe || f.cat==="Vegetables" || (f.kcal||0)<=10 || it.fixed) return;
      levers.push(it); }));
    if(!levers.length) return;
    const shareTgt = new Map();
    {
      const ws = meals.map(m=>slotWeight(m.name||"")), sum = ws.reduce((x,y)=>x+y,0) || 1;
      meals.forEach((m,i)=>shareTgt.set(m, tgt*ws[i]/sum));
    }
    const mealOf = new Map();
    meals.forEach(m=>(m.items||[]).forEach(it=>mealOf.set(it, m)));
    const drift = it => { const m=mealOf.get(it); if(!m) return 0;
      return mealsTotals([m],false).kcal - (shareTgt.get(m)||0); };
    levers.sort((a,b)=>{ const fa=FOOD_BY_ID[a.id], fb=FOOD_BY_ID[b.id];
      const da=drift(a), db=drift(b);
      return (growing ? (da-db) : (db-da))
          || (growCat(fb)?1:0)-(growCat(fa)?1:0) || (fb.kcal||0)-(fa.kcal||0); });
    let moved=false;
    for(const it of levers){
      const t = mealsTotals(meals,false);
      const gap = tgt - t.kcal;
      if(Math.abs(gap) <= 80) return;
      const f=FOOD_BY_ID[it.id], cap=itemCap(it, f), fl=leverFloor(it), ed=(f.kcal||0)/100;
      if(ed<=0) continue;
      if(gap>0 && it.grams<cap){
        const headroom = (tgtMac, cur, per100, minPer100) => (!tgtMac || !per100 || per100 < minPer100) ? Infinity
          : Math.max(0, (tgtMac - cur) / (per100/100));
        const stepCap = Math.min(
          cap - it.grams,
          headroom(1.10*(+P.tPro||0), t.protein_g, f.protein_g, 10),
          headroom(1.15*(+P.tFat||0), t.fat_g,     f.fat_g,      8),
          headroom(1.28*(+P.tCarb||0), t.carb_g,   f.carb_g,    15)
        );
        if(stepCap < 5) continue;
        const grown = quantizeG(it, f, it.grams + Math.min(stepCap, Math.max(5, Math.round(gap/ed))));
        if(grown === it.grams) continue;
        it.grams = grown; moved=true;
      }
      else if(gap<0 && it.grams>fl){
        const isProt = role(f)==="protein" && !isProteinPowder(f);
        if(isProt && !(t.protein_g > 1.05*(+P.tPro||0)) && !cutProteinNow) continue;
        let cut = Math.min(it.grams-fl, Math.max(5, Math.round(-gap/ed)));
        if(bkItems.has(it) && (f.protein_g||0) > 0){
          const spare = (bkProtein() - 25) / ((f.protein_g||0)/100);
          if(spare <= 0) continue;
          cut = Math.min(cut, Math.floor(spare));
          if(cut < 5) continue;
        }
        const shrunk = quantizeG(it, f, it.grams - cut, fl);
        if(shrunk === it.grams) continue;
        it.grams = shrunk; moved=true; }
    }
    if(!moved && gap0 < -80){
      const extras = [];
      meals.forEach(m=>m.items.forEach(it=>{ const f=FOOD_BY_ID[it.id];
        if(f && it.fixed && !f.recipe && !it.manual && f.cat!=="Vegetables" && (f.kcal||0)>10) extras.push(it); }));
      extras.sort((a,b)=>(FOOD_BY_ID[b.id].kcal*b.grams)-(FOOD_BY_ID[a.id].kcal*a.grams));
      let cut=false;
      for(const it of extras){
        const gap = tgt - mealsTotals(meals,false).kcal; if(gap >= -80) break;
        const f=FOOD_BY_ID[it.id], ed=(f.kcal||0)/100; if(ed<=0) continue;
        if(it._orig===undefined) it._orig=it.grams;
        const floorG=Math.max(5, Math.round(it._orig*0.5));
        let next=Math.max(floorG, it.grams - Math.max(5, Math.round(-gap/ed)));
        if(bkItems.has(it) && (f.protein_g||0) > 0){
          const spare = (bkProtein() - 25) / ((f.protein_g||0)/100);
          if(spare <= 0) continue;
          next = Math.max(next, Math.ceil(it.grams - spare));
        }
        if(next<it.grams){ it.grams=next; cut=true; }
      }
      if(cut) continue;
      if(!cutProteinNow){ cutProteinNow = true; continue; }
      return;
    }
    if(!moved || (stalled && gap0 > 100)){
      if(gap0 <= 100 || addedFillers >= 6) return;
      const base = f => (f.cat==="Grains & Starches" || f.cat==="Fruits") && (f.carb_g||0) >= 15 &&
                        (f.protein_g||0) <= 12 && !f.recipe && !isDisliked(f,P);
      let pool = allowedFoods(P).filter(f => base(f) && !meals.some(m=>m.items.some(it=>it.id===f.id)));
      if(!pool.length) pool = allowedFoods(P).filter(base);
      if(!pool.length) return;
      const VESSEL_F=/tortilla|\bbread\b|bagel|english muffin|pita|\bbun\b|naan|cereal/i;
      const dense = gap0 > 250;
      const hasStarch = m => (m.items||[]).some(it=>{ const f=FOOD_BY_ID[it.id];
        return f && (f.cat==="Grains & Starches"||/potato/i.test(f.name)) && (f.kcal||0)*it.grams/100 > 100; });
      const byLight = meals.slice().sort((a,b)=> mealsTotals([a],false).kcal - mealsTotals([b],false).kcal);
      const sideFits = carbSideFits;
      let host = null, fitPool = [];
      for(const m of byLight.filter(m=>!hasStarch(m)).concat(byLight.filter(m=>hasStarch(m)))){
        if(!roomFor(m)) continue;
        const fp = pool.filter(f=>sideFits(m, f) && !(hasStarch(m) && VESSEL_F.test(f.name)));
        if(fp.length){ host = m; fitPool = fp; break; }
      }
      if(!host){ host = byLight.find(m=>!hasStarch(m) && roomFor(m)) || byLight.find(roomFor); fitPool = pool; }
      if(!host) return;
      if(fitPool === pool){ const nf = pool.filter(f=>f.cat!=="Fruits" || carbSideFits(host, f)); if(nf.length) fitPool = nf; }
      const shunVessels = hasStarch(host);
      const gainSide = P.goal==="gain";
      fitPool.sort((a,b)=> (shunVessels ? (VESSEL_F.test(a.name)?1:0)-(VESSEL_F.test(b.name)?1:0) : 0)
                     || (gainSide ? (fibrePerKcal(a)-fibrePerKcal(b)) || ((b.kcal||0)-(a.kcal||0))
                                  : dense ? (b.kcal||0)-(a.kcal||0) : satietyScore(b)-satietyScore(a)));
      const add = fitPool[0];
      const want = Math.round(Math.min(maxServeG(add), Math.max(40, gap0/((add.kcal||100)/100)))/5)*5;
      host.items.push({ id:add.id, grams:want });
      addedFillers++;
    }
  }
}
function fixProteinShortfall(meals, P){
  const tgt = +P.tPro||0; if(!tgt || !meals) return;
  const protOf = () => mealsTotals(meals,false).protein_g;
  let addedProt = 0;
  for(let pass=0; pass<14 && protOf() < 0.95*tgt; pass++){
    let moved = false;
    for(const m of meals){
      if(protOf() >= 0.95*tgt) break;
      const items = (m.items||[]).filter(it=>{const f=FOOD_BY_ID[it.id]; return f && !f.recipe && !it.fixed;});
      let pIt = items.filter(it=>{const f=FOOD_BY_ID[it.id];
                        return !isProteinPowder(f) && (role(f)==="protein" || (f.protein_g||0)>=18); })
                     .sort((a,b)=>{const fa=FOOD_BY_ID[a.id], fb=FOOD_BY_ID[b.id];
                        return (fb.protein_g/Math.max(fb.kcal,1))-(fa.protein_g/Math.max(fa.kcal,1)); })[0];
      if(!pIt && addedProt < 2 && roomFor(m)){
        const cand = allowedFoods(P).filter(f=>!f.recipe && !isProteinPowder(f) && (f.protein_g||0)>=18 &&
                       role(f)==="protein" && !isDisliked(f,P) && !m.items.some(x=>x.id===f.id))
                     .sort((a,b)=>(b.protein_g/Math.max(b.kcal,1))-(a.protein_g/Math.max(a.kcal,1)))[0];
        if(cand){ m.items.push({id:cand.id, grams:60}); addedProt++;
                  pIt = m.items[m.items.length-1]; }
      }
      if(!pIt) continue;
      const pf = FOOD_BY_ID[pIt.id], pCap = maxServeG(pf);
      if(pIt.grams >= pCap) continue;
      const step = Math.min(25, pCap - pIt.grams);
      if(step < 5) continue;
      pIt.grams += step; moved = true;
      const addedCal = (pf.kcal||0)*step/100;
      const cIt = items.filter(it=>{const f=FOOD_BY_ID[it.id]; return (f.carb_g||0)>=15;})
                       .sort((a,b)=>b.grams-a.grams)[0];
      if(cIt){ const cf=FOOD_BY_ID[cIt.id], fl=leverFloor(cIt), ed=(cf.kcal||0)/100;
        if(ed>0) cIt.grams = Math.max(fl, cIt.grams - Math.round(addedCal/ed)); }
    }
    if(!moved) return;
  }
}
function boostProtein(meals, P){
  const tgtP = +P.tPro||0; if(!tgtP) return;
  if(mealsTotals(meals, false).protein_g >= 0.97*tgtP) return;
  const allPowder = allowedFoods(P).filter(f => isProteinPowder(f));
  const pw = allPowder.find(f=>/whey/i.test(f.name)) || allPowder.sort((a,b)=>(b.protein_g||0)-(a.protein_g||0))[0];
  if(!pw) return;
  const sweetRe  = /smoothie|shake|parfait|\byogurt\b|pudding|protein fluff/i;
  const savoryRe = /savory|miso|scallion|scramble|frittata|omelet|burrito|hash|taco|stir.?fry|\begg\b|veggie|skillet|curry|chili|soup|stew/i;
  const calCeil = (+P.tCal||0) ? 1.04*(+P.tCal) : Infinity;
  for(let i=0;i<6;i++){
    const tot = mealsTotals(meals, false);
    if(tot.protein_g >= 0.97*tgtP || tot.kcal >= calCeil) return;
    const nonRec = mm => !mm.items.some(it=>{const f=FOOD_BY_ID[it.id]; return f&&f.recipe;});
    const canTake = mm => { const h=mm.items.find(it=>it.id===pw.id); return !h || h.grams < maxServeG(pw); };
    const withPowder = meals.filter(mm=>mm.items.some(it=>isProteinPowder(FOOD_BY_ID[it.id]))).length;
    const newOK = withPowder < 2 || tot.protein_g < 0.90*tgtP;
    let m = meals.find(mm=>mm.items.some(it=>it.id===pw.id) && canTake(mm));
    if(!m && newOK) m = meals.find(mm=>{const d=mm.name+" "+(mm.dish||""); return sweetRe.test(d) && !savoryRe.test(d) && nonRec(mm) && canTake(mm);});
    let asShake = false;
    if(!m){ if(!newOK) return; m = meals.find(mm=>nonRec(mm) && canTake(mm) && roomFor(mm)) || meals.find(mm=>canTake(mm) && roomFor(mm)) || meals.find(canTake) || meals[0]; asShake = true; }
    if(!m) return;
    const have = m.items.find(it=>it.id===pw.id);
    if(have) have.grams = Math.min(maxServeG(pw), have.grams + 14);
    else m.items.push({id:pw.id, grams:34, fixed:true});
    if(asShake){
      const g = (m.items.find(it=>it.id===pw.id)||{}).grams || 34;
      const scoops = Math.max(1, Math.round(g/34));
      m.shakeNote = `Have a protein shake alongside this meal: blend ${scoops} scoop${scoops>1?'s':''} of ${pw.name.toLowerCase()} with water or your milk of choice (or shake in a bottle). It is counted in the macros above.`;
    }
    refineMeals(meals, P);
  }
}
const tplBatchOnly = t => !!t.prepMethod && !/^\s*1[.)]/.test(t.method||"") && (t.method||"").length < 260;
function buildPrepWeek(P, seedBase){
  const S = prepSchedule(P);
  const carry = { prot:new Set(), carb:new Set(), fat:new Set(), prod:new Set(), tpl:new Set(), fam:[] };
  const copy = m => JSON.parse(JSON.stringify(m));
  if(S){
    const menus = S.cooks.map((c,k)=>{
      const Pk = Object.assign({}, P, { prepBatchDays:c.days.length, prepFresh:!!c.fresh });
      const m = buildOneDay(Pk, seedBase + k*101, false, carry) || [];
      if(c.fresh) m.forEach(x=>{ x.fresh = true; if(x.cook){ delete x.cook.prepMethod; delete x.cook.makes; } });
      return m;
    });
    const out = WEEK_DAYS.map((_, di) => { const k = S.cooks.findIndex(c=>c.days.indexOf(di)>=0); return k<0 ? [] : copy(menus[k]); });
    out.batchKeys = WEEK_DAYS.map((_, di) => { const k = S.cooks.findIndex(c=>c.days.indexOf(di)>=0); return k<0 ? undefined : (S.cooks[k]||{}).fresh ? "fresh"+di : "cook"+k; });
    return out;
  }
  const K = Math.max(2, Math.min(4, P.prepVariety||3));
  const menus = [];
  for(let k=0;k<K;k++) menus.push(buildOneDay(P, seedBase + k*101, false, carry) || []);
  const out = WEEK_DAYS.map((_, di) => copy(menus[di % K]));
  out.batchKeys = WEEK_DAYS.map((_, di) => "menu" + (di % K));
  return out;
}
function prepBatchDaysOf(di){
  const k = (state.week[di]||{}).prepBatch;
  if(!k || !(state.profile && state.profile.prep)) return [di];
  return state.week.map((d,i)=>d.prepBatch===k ? i : -1).filter(i=>i>=0);
}
function syncPrepBatch(){
  const di = state.dayIdx, sibs = prepBatchDaysOf(di);
  if(sibs.length < 2) return;
  const src = JSON.stringify(state.meals);
  sibs.forEach(i=>{ if(i!==di) state.week[i].meals = JSON.parse(src); });
}
function generatePlan(ok){
  const P = readForm(); state.profile = P;
  if (!buildPools(P, 1)){ uiAlert("Too many exclusions, not enough foods left to build a plan. Loosen the allergies / diet."); return; }
  if (weekHasMeals() && ok!==true){ uiConfirm("Replace the whole week with a fresh auto-draft? (Use the 🎲 on a meal or ‘re-draft day’ to keep the rest.)", ()=>generatePlan(true), null, "Replace week"); return; }
  if(P.prep){
    const weekMeals = buildPrepWeek(P, seedCounter += 37);
    state.week.forEach((d, di) => { d.meals = weekMeals[di]; d.prepBatch = weekMeals.batchKeys[di]; });
  } else {
    state.week.forEach((d, di) => {
      delete d.prepBatch;
      const Pd = P.banking ? Object.assign({}, P, dayTargets(P, di)) : P;
      const saved = state.profile; state.profile = Pd;
      d.meals = buildOneDay(Pd, (seedCounter+=37) + di*101) || [];
      state.profile = saved;
    });
  }
  state.dayIdx = 0; state.meals = state.week[0].meals;
  autoEnableEssentialSupps();
  undoBuf = null; updateUndoBtn(); markDirty();
  render();
}
const AUTO_SUPP_KEYS = new Set(["fishoil","vitd","b12","calcium","iron","magnesium","multi"]);
function autoEnableEssentialSupps(){
  const P = state.profile; if(!P || !state.meals.length) return;
  P.supplements = P.supplements || {};
  AUTO_SUPP_KEYS.forEach(k=>{ delete P.supplements[k]; });
  detectGaps().forEach(g=>{ if(g.sev>=1 && AUTO_SUPP_KEYS.has(g.key)) P.supplements[g.key]=true; });
  if(typeof renderSupplementChips==="function" && $("suppChips")) renderSupplementChips();
}

function rerollMeal(mi){
  const was = drafting; drafting = true;
  try { return rerollMealIn(mi); } finally { drafting = was; }
}
function rerollMealIn(mi){
  const P = readForm(); state.profile = P;
  const m = state.meals[mi]; if(!m) return;
  snapshotMeals();
  const recIt = m.items.find(it=>{const f=FOOD_BY_ID[it.id]; return f && f.recipe;});
  if (recIt){
    const f=FOOD_BY_ID[recIt.id], recs=recipesByKind(f.kind);
    if (recs.length>1){
      const cur=recs.findIndex(r=>r.id===f.id);
      const nxt=recs[(cur+1)%recs.length];
      recIt.id=nxt.id; recIt.grams=nxt.serving_g||150;
    }
    fitDayToTargets(); syncPrepBatch(); render(); return;
  }
  m._roll = (m._roll||0)+1;
  const n = Math.max(state.meals.length,1);
  const cur = curTargets();
  const per = { P:+cur.tPro/n, C:+cur.tCarb/n, F:+cur.tFat/n };
  const slotType = tplSlot(m.name);
  const pool = draftFoods(P);
  const seed = (seedCounter+=29) + m._roll*17;
  const rerollSlot = t => t.slot===slotType
    || (P.simple && t.simple && ((slotType==="lunch"&&t.slot==="dinner")||(slotType==="dinner"&&t.slot==="lunch")));
  let cands = TEMPLATES.filter(t=>rerollSlot(t) && t.title!==m.dish && t.diets && t.diets.indexOf(P.diet)>=0 && titleHonest(t,P) && tplKitchenOK(t,P) && tplBuildable(t,pool,slotType));
  if(P.simple){ const s=cands.filter(t=>t.simple); if(s.length) cands=s; }
  const batchN = P.prep && !m.fresh ? prepBatchDaysOf(state.dayIdx).length : 0;
  if(batchN){
    const pc = cands.filter(t=>t.prepMethod); if(pc.length) cands = pc;
    if(batchN > 1){ const ok = cands.filter(t=>{ const k=tplKeep(t,pool); return prepOverFridge(batchN, k.fridge) <= 0 || k.freeze; }); if(ok.length) cands = ok; }
  }
  cands = seededShuffleTop(cands, cands.length, seed);
  if(!batchN) cands = [...cands.filter(t=>!tplBatchOnly(t)), ...cands.filter(tplBatchOnly)];
  const onDay = t => state.meals.some((x,k)=>k!==mi && x.dish===t.title);
  cands = [...cands.filter(t=>!onDay(t)), ...cands.filter(onDay)];
  const used = { prot:new Set(), carb:new Set(), fat:new Set(), prod:new Set() };
  for(const t of cands){
    const r = buildFromTemplate(t, per, pool, P, seed, used, slotType);
    if(r && r.items && r.items.length){
      m.items = r.items; m.dish = t.title; delete m.shakeNote;
      m.cook = { method:t.method, oil:t.oil, season:t.season, note:t.note };
      if(batchN) Object.assign(m.cook, { prepMethod:t.prepMethod, makes:t.makes });
      fitDayToTargets(); syncPrepBatch(); render(); return;
    }
  }
  const pools = buildPools(P, seed);
  if (!pools) return;
  const idx = mi + m._roll;
  const pf=pools.proteins[idx%pools.proteins.length], cf=pools.carbs[idx%pools.carbs.length], ff=pools.fats[idx%pools.fats.length];
  const veg=pools.vegs.length ? pools.vegs[idx%pools.vegs.length] : null;
  m.items = buildMealItems(pf,cf,ff,veg,per);
  m.dish = null; m.cook = null;
  fitDayToTargets(); syncPrepBatch();
  render();
}

const clampG = (f, g, fl) => Math.min(maxServeG(f), Math.max(fl||5, Math.round(g/5)*5));
function fitDayToTargets(){
  const P=state.profile, T=curTargets(), Pt=+T.tPro, Ct=+T.tCarb, Ft=+T.tFat, calT=+T.tCal;
  if(!state.meals.length) return;
  const groups={protein:[],carb:[],fat:[]};
  let fixP=0,fixC=0,fixF=0,fixCal=0;
  state.meals.forEach((m,mi)=>m.items.forEach((it,ii)=>{
    const f=FOOD_BY_ID[it.id]; if(!f) return; const r=it.grams/100;
    const rl = (it.fixed || f.recipe) ? "fixed" : role(f);
    if(rl==="protein"||rl==="carb"||rl==="fat") groups[rl].push({mi,ii});
    else { fixP+=f.protein_g*r; fixC+=f.carb_g*r; fixF+=f.fat_g*r; fixCal+=f.kcal*r; }
  }));
  const tot=arr=>arr.reduce((a,{mi,ii})=>{const f=FOOD_BY_ID[state.meals[mi].items[ii].id],r=state.meals[mi].items[ii].grams/100;
    a.P+=f.protein_g*r;a.C+=f.carb_g*r;a.F+=f.fat_g*r;a.cal+=f.kcal*r;return a;},{P:0,C:0,F:0,cal:0});
  const gP=tot(groups.protein), gC=tot(groups.carb), gF=tot(groups.fat);
  const A=[[gP.P,gC.P,gF.P],[gP.C,gC.C,gF.C],[gP.F,gC.F,gF.F]];
  const x=solve3(A,[Pt-fixP, Ct-fixC, Ft-fixF]);
  const ok = x && x.every(v=>isFinite(v)&&v>=0.15&&v<=6) && groups.protein.length && groups.carb.length && groups.fat.length;
  if(ok){
    const sc={protein:x[0],carb:x[1],fat:x[2]};
    ["protein","carb","fat"].forEach(rl=>groups[rl].forEach(({mi,ii})=>{
      const _it=state.meals[mi].items[ii];
      _it.grams = clampG(FOOD_BY_ID[_it.id], _it.grams*sc[rl], leverFloor(_it)); }));
  } else {
    const all=[...groups.protein,...groups.carb,...groups.fat], stapleCal=gP.cal+gC.cal+gF.cal;
    let factor=stapleCal>0?(calT-fixCal)/stapleCal:1; factor=Math.max(0.15,Math.min(6,factor));
    all.forEach(({mi,ii})=>{ const _it=state.meals[mi].items[ii]; _it.grams=clampG(FOOD_BY_ID[_it.id], _it.grams*factor, leverFloor(_it)); });
  }
  const stapleIdx=[...groups.protein,...groups.carb,...groups.fat];
  let stapleCalNow=0; stapleIdx.forEach(({mi,ii})=>{const f=FOOD_BY_ID[state.meals[mi].items[ii].id];stapleCalNow+=f.kcal*state.meals[mi].items[ii].grams/100;});
  if(stapleCalNow>0){
    let corr=(calT-fixCal)/stapleCalNow; corr=Math.max(0.9,Math.min(1.1,corr));
    stapleIdx.forEach(({mi,ii})=>{ const _it=state.meals[mi].items[ii]; _it.grams=clampG(FOOD_BY_ID[_it.id], _it.grams*corr, leverFloor(_it)); });
  }
  refineMeals(state.meals, Object.assign({}, P, T));
  if(P.glp1) state.meals.forEach(m=>m.items.forEach(it=>{
    const f=FOOD_BY_ID[it.id]; if(f && !f.recipe && (f.cat==="Vegetables"||f.cat==="Fruits")){ const g=PRODUCE_GRAMS(f); if(it.grams>g) it.grams=g; } }));
  state.meals.forEach(m=>m.items.forEach(it=>{ const f=FOOD_BY_ID[it.id]; if(f && /^Egg, whole/i.test(f.name)){ it.grams=Math.max(50, Math.round(it.grams/50)*50); } }));
  sanitizeMeals(state.meals, P);
  fitCalories(state.meals, Object.assign({}, P, T));
  sanitizeMeals(state.meals, P);
  settleCaloriesExact(state.meals, Object.assign({}, P, T));
  if(shrinkSnacksToFit(state.meals, Object.assign({}, P, T))) settleCaloriesExact(state.meals, Object.assign({}, P, T));
}

function macroErrOf(meals, P){
  let pr=0,cb=0,ft=0;
  meals.forEach(m=>m.items.forEach(it=>{const f=FOOD_BY_ID[it.id]; if(!f) return; const r=it.grams/100;
    pr+=f.protein_g*r; cb+=f.carb_g*r; ft+=f.fat_g*r;}));
  const e=(x,t)=> t>0 ? Math.abs(x-t)/t : 0;
  return e(pr,+P.tPro) + e(cb,+P.tCarb) + e(ft,+P.tFat);
}
const WHOLE_UNITS = [
  [/^Egg, whole/i, 50], [/tortilla/i, null], [/\bbread\b|sourdough/i, null], [/^Pita bread/i, null], [/english muffin/i, null], [/^Bagel/i, null],
];
function unitGrams(f){
  for(const [re, g] of WHOLE_UNITS){ if(!re.test(f.name)) continue; if(g) return g;
    const per=(f.portions||[]).find(p=>/tortilla|slice|muffin|pita|bagel|piece/i.test(p.label)); if(per) return per.grams/(parseFloat(per.label)||1); }
  return 0;
}
function sanitizeMeals(meals, P, opts){
  if(!meals) return meals;
  meals.forEach(m=>{
    if(!m || !Array.isArray(m.items)) return;
    const seen={}; const out=[];
    m.items.forEach(it=>{
      const f=FOOD_BY_ID[it.id]; if(!f) return;
      if(!isFinite(it.grams) || it.grams<=0) it.grams=leverFloor(it);
      if(seen[it.id]){ seen[it.id].grams += it.grams; return; }
      seen[it.id]=it; out.push(it);
    });
    m.items=out;
    m.items.forEach(it=>{
      const f=FOOD_BY_ID[it.id];
      if(f.recipe) return;
      const cap = itemCap(it, f);
      if(it.grams>cap) it.grams=cap;
      if(!it.fixed && !it.manual && f.cat!=="Vegetables" && it.grams<leverFloor(it)) it.grams=leverFloor(it);
      it.grams=Math.round(it.grams);
    });
    if(/migas|scramble|omelet|omelette|frittata|huevos|benedict|quiche|\begg\b/i.test(m.dish||"")){
      const eggG = m.items.reduce((a,it)=>{ const f=FOOD_BY_ID[it.id];
        return a + (f && /^Egg/i.test(f.name) ? it.grams : 0); }, 0);
      const beans = eggG > 0 ? m.items.filter(it=>(FOOD_BY_ID[it.id]||{}).cat==="Legumes") : [];
      if(beans.length){
        const beanFloor = beans.reduce((a,it)=>Math.max(a, leverFloor(it)), 0);
        if(beanFloor > eggG){
          const eIt = m.items.find(it=>/^Egg/i.test((FOOD_BY_ID[it.id]||{}).name||""));
          const eF  = eIt && FOOD_BY_ID[eIt.id];
          if(eF) eIt.grams = Math.min(itemCap(eIt, eF), quantizeG(eIt, eF, beanFloor, leverFloor(eIt)));
        }
        const lim = m.items.reduce((a,it)=>{ const f=FOOD_BY_ID[it.id];
          return a + (f && /^Egg/i.test(f.name) ? it.grams : 0); }, 0);
        beans.forEach(it=>{ it.capG = Math.min(it.capG||Infinity, Math.max(lim, leverFloor(it)));
                            if(it.grams>it.capG) it.grams=it.capG; });
      }
    }
    if(m.shakeNote && !m.items.some(it=>isProteinPowder(FOOD_BY_ID[it.id]))) delete m.shakeNote;
  });
  snapWholeUnits(meals, P);
  if(!(opts && opts.skipPlate)) balancePlate(meals, P);
  return meals;
}
function snapWholeUnits(meals, P){
  const tgt = +(P && P.tCal) || 0;
  const units = [];
  meals.forEach(m=>(m.items||[]).forEach(it=>{
    const f=FOOD_BY_ID[it.id]; if(!f || f.recipe || it.manual) return;
    const u=unitGrams(f); if(!(u>0)) return;
    units.push({ it, f, step: u<=50 ? u : u/2, cap: itemCap(it, f) });
  }));
  if(!units.length) return;
  units.sort((a,b)=>(b.step*(b.f.kcal||0)) - (a.step*(a.f.kcal||0)));
  units.forEach(x=>{
    const maxN = Math.max(1, Math.floor(x.cap / x.step));
    if(!tgt){ x.it.grams = quantizeG(x.it, x.f, Math.min(x.cap, x.it.grams), leverFloor(x.it)); return; }
    const rest = mealsTotals(meals, false).kcal - (x.f.kcal||0)*x.it.grams/100;
    const minN = Math.max(1, Math.ceil((leverFloor(x.it)-0.001)/x.step));
    const lo = Math.max(minN, Math.min(maxN, Math.floor(x.it.grams/x.step)));
    const hi = Math.max(1, Math.min(maxN, lo+1));
    let bestN = lo, bestErr = Infinity;
    [lo, hi].forEach(n=>{
      const err = Math.abs(rest + (x.f.kcal||0)*(n*x.step)/100 - tgt);
      if(err < bestErr){ bestErr = err; bestN = n; }
    });
    x.it.grams = Math.round(bestN * x.step);
  });
}
const DAY_FOOD_MAX = 470;
const TUNA_CAN_G = 170;
const BRAZIL_NUT_G = 5;
function servingCeiling(f){
  let cap = (f.cat==="Vegetables"||f.cat==="Fruits") ? Math.min(maxServeG(f), Math.floor(PRODUCE_GRAMS(f)*1.6))
                                                     : maxServeG(f);
  const fpg = f.fiber_g||0;
  if(f.cat==="Condiments & Misc" && fpg >= 25) cap = Math.min(cap, Math.round(800/fpg));
  if(/brazil nut/i.test(f.name)) return Math.min(cap, BRAZIL_NUT_G);
  if(/tuna.*canned/i.test(f.name)) cap = Math.min(cap, TUNA_CAN_G);
  else if(fpg >= 20){
    const u = /cereal|\bbran\b/i.test(f.name) ? 0 : unitGrams(f);
    cap = Math.min(cap, u > 0 ? u*2 : Math.round(1600/fpg));
  }
  return cap;
}
const itemCap = (it, f) => {
  const ceil = servingCeiling(f);
  return Math.max(Math.min(ceil, (it && it.capG) || Infinity), Math.min(ceil, leverFloor(it)));
};
function quantizeG(it, f, g, minG){
  const u = (!it || !it.manual) && f && !f.recipe ? unitGrams(f) : 0;
  if(!(u > 0)) return Math.round(Math.max(g, minG||0));
  const step = u <= 50 ? u : u/2;
  let n = Math.round(g/step);
  if(minG > 0) n = Math.max(n, Math.ceil((minG - 0.001)/step));
  return Math.round(Math.max(step, n*step));
}
const STARCHY = f => f.cat==="Grains & Starches" || f.cat==="Legumes" || /potato|sweet corn|\bcorn\b|plantain/i.test(f.name);
function dishProtein(m){
  const t = m.dish ? TEMPLATES.find(x=>x.title===m.dish) : null;
  const items = (m.items||[]).map(it=>({it, f:FOOD_BY_ID[it.id]})).filter(x=>x.f && !x.f.recipe);
  if(t && t.protein){
    const opts = String(t.protein).split("|");
    const hit = items.find(x=>opts.some(o=>{ try{ return new RegExp(o,"i").test(normName(x.f)); }catch(e){ return false; } }));
    if(hit) return hit;
  }
  return items.filter(x=>x.f.cat==="Protein"||x.f.cat==="Seafood"||(x.f.cat==="Eggs & Dairy"&&(x.f.protein_g||0)>=9))
              .sort((a,b)=>(b.f.kcal*b.it.grams)-(a.f.kcal*a.it.grams))[0] || null;
}
function balancePlate(meals, P){
  if(!meals || !meals.length || !P) return;
  const target=+P.tPro||0; if(!target) return;
  let headroom = 1.06*target - mealsTotals(meals, false).protein_g;
  if(headroom <= 2) return;
  meals.forEach(m=>{
    if(headroom <= 2) return;
    if(!/lunch|dinner/i.test(m.name||"")) return;
    const items=(m.items||[]).map(it=>({it, f:FOOD_BY_ID[it.id]})).filter(x=>x.f);
    const pr=dishProtein(m); if(!pr || pr.it.fixed || pr.it.manual) return;
    const st=items.filter(x=>STARCHY(x.f) && !x.f.recipe && x.it!==pr.it).sort((a,b)=>(b.f.kcal*b.it.grams)-(a.f.kcal*a.it.grams))[0];
    if(!st) return;
    const kc=x=>(x.f.kcal||0)*x.it.grams/100;
    if(kc(st) <= 2.0*kc(pr)) return;
    const per=(pr.f.kcal||0)/100, pg=(pr.f.protein_g||0)/100;
    if(per<=0 || pg<=0) return;
    const byPlate  = Math.round((kc(st)/2.0)/per/5)*5;
    const byBudget = pr.it.grams + Math.floor(headroom/pg/5)*5;
    let next = Math.min(itemCap(pr.it, pr.f), byPlate, byBudget);
    const u=unitGrams(pr.f);
    if(u>0){ const step = u<=50 ? u : u/2; next = Math.floor(next/step)*step; }
    if(next > pr.it.grams){ headroom -= (next-pr.it.grams)*pg; pr.it.grams = next; }
  });
  meals.forEach(m=>balanceDip(m));
}
const TRADE_MACRO_COST = 0.06;
function tradePlateBalance(meals, P){
  if(!meals || meals.length < 2 || !P) return false;
  let moved = false;
  const kc = x => (x.f.kcal||0)*x.it.grams/100;
  const itemsOf = m => (m.items||[]).map(it=>({it, f:FOOD_BY_ID[it.id]})).filter(x=>x.f && !x.f.recipe);
  const free = x => !x.it.fixed && !x.it.manual;
  const mealP = m => itemsOf(m).reduce((a,x)=>a+(x.f.protein_g||0)*x.it.grams/100, 0);
  const plateOf = m => { if(!/lunch|dinner/i.test(m.name||"")) return null;
    const pr = dishProtein(m); if(!pr || !free(pr) || (pr.f.protein_g||0) <= 0) return null;
    const st = itemsOf(m).filter(x=>STARCHY(x.f) && x.it!==pr.it).sort((a,b)=>kc(b)-kc(a))[0];
    return st ? { pr, st } : null; };
  const lopsided = pl => pl && kc(pl.st) > 2.5*kc(pl.pr) && pl.pr.it.grams < 115;
  meals.forEach(L=>{
    const pl = plateOf(L); if(!lopsided(pl) || !free(pl.st)) return;
    const pg = pl.pr.f.protein_g/100, cg = (pl.st.f.carb_g||0)/100, stK = (pl.st.f.kcal||0)/100;
    if(pg<=0 || cg<=0 || stK<=0) return;
    for(const D of meals){ if(D===L) continue;
      const bk = /breakfast/i.test(D.name||"");
      const src = itemsOf(D).filter(x=>free(x) && !isProteinPowder(x.f) && (x.f.protein_g||0) >= 12 && x.it.grams > leverFloor(x.it)+10)
        .sort((a,b)=>(b.f.protein_g*b.it.grams)-(a.f.protein_g*a.it.grams))[0];
      if(!src) continue;
      const recvIn = m => itemsOf(m).filter(x=>free(x) && x.f.cat!=="Vegetables" && (STARCHY(x.f) || x.f.cat==="Fruits")
        && (x.f.carb_g||0) >= 15 && (x.f.kcal||0) > 40 && x.it.grams < itemCap(x.it, x.f)-5).sort((a,b)=>kc(b)-kc(a))[0];
      const recv = recvIn(D) || meals.filter(m=>m!==L && m!==D).map(recvIn).filter(Boolean)[0];
      if(!recv) continue;
      const sp = src.f.protein_g/100, rc = (recv.f.carb_g||0)/100;
      let x = Math.min(115, itemCap(pl.pr.it, pl.pr.f)) - pl.pr.it.grams;
      const giveP = (src.it.grams - leverFloor(src.it) - 5)*sp - (bk ? Math.max(0, 27 - (mealP(D) - (src.it.grams - leverFloor(src.it) - 5)*sp)) : 0);
      x = Math.min(x, Math.floor(Math.max(0, giveP)/pg));
      const u = unitGrams(pl.pr.f); if(u>0){ const step=u<=50?u:u/2; x = Math.floor(x/step)*step; }
      if(x < 10) continue;
      const prK = (pl.pr.f.kcal||0)*(pl.pr.it.grams + x)/100;
      let sCut = Math.ceil((kc(pl.st) - 2.2*prK)/stK);
      sCut = Math.min(sCut, pl.st.it.grams - leverFloor(pl.st.it), Math.floor((itemCap(recv.it, recv.f) - recv.it.grams)*rc/cg));
      if(sCut < 10) continue;
      const before = { a:pl.pr.it.grams, b:src.it.grams, c:pl.st.it.grams, d:recv.it.grams };
      pl.pr.it.grams += x;
      src.it.grams = Math.round(src.it.grams - x*pg/sp);
      pl.st.it.grams = Math.round(pl.st.it.grams - sCut);
      recv.it.grams = Math.round(recv.it.grams + sCut*cg/rc);
      const dpl = plateOf(D);
      if((dpl && lopsided(dpl)) || (bk && mealP(D) < 27)){ pl.pr.it.grams=before.a; src.it.grams=before.b; pl.st.it.grams=before.c; recv.it.grams=before.d; continue; }
      pl.st.it.capG = Math.max(pl.st.it.grams, Math.floor(2.4*kc(pl.pr)/stK));
      moved = true;
      break;
    }
    if(!lopsided(pl)) return;
    let cut = Math.min(Math.ceil((kc(pl.st) - 2.4*kc(pl.pr))/stK), pl.st.it.grams - leverFloor(pl.st.it));
    if(cut < 10) return;
    const others = meals.filter(m=>m!==L).sort((a,b)=>(/lunch|dinner/i.test(a.name||"")?1:0) - (/lunch|dinner/i.test(b.name||"")?1:0));
    for(const D of others){ if(cut < 10) break;
      const recv = itemsOf(D).filter(x=>free(x) && x.f.cat!=="Vegetables" && (STARCHY(x.f) || x.f.cat==="Fruits")
        && (x.f.carb_g||0) >= 15 && (x.f.kcal||0) > 40 && x.it.grams < itemCap(x.it, x.f)-5).sort((a,b)=>kc(b)-kc(a))[0];
      if(!recv) continue;
      const rc = (recv.f.carb_g||0)/100; if(rc<=0) continue;
      const take = Math.min(cut, Math.floor((itemCap(recv.it, recv.f) - recv.it.grams)*rc/cg));
      if(take < 10) continue;
      const before = { c:pl.st.it.grams, d:recv.it.grams };
      pl.st.it.grams = Math.round(pl.st.it.grams - take);
      recv.it.grams = Math.round(recv.it.grams + take*cg/rc);
      const dpl = plateOf(D);
      if(dpl && lopsided(dpl)){ pl.st.it.grams=before.c; recv.it.grams=before.d; continue; }
      cut -= take; moved = true;
      pl.st.it.capG = Math.max(pl.st.it.grams, Math.floor(2.4*kc(pl.pr)/stK));
    }
    if(cut >= 10 && lopsided(pl)){
      const c2 = Math.min(cut, Math.floor(pl.st.it.grams*0.4));
      if(c2 >= 10){ pl.st.it.grams = Math.round(pl.st.it.grams - c2); pl.st.it.capG = Math.max(pl.st.it.grams, Math.floor(2.4*kc(pl.pr)/stK)); moved = true; }
    }
  });
  return moved;
}
const DIPPY = /hummus|yogurt|dip|dressing|tzatziki|guacamole|cottage cheese|salsa|tahini|sour cream/i;
function balanceMealSizes(meals, P){
  if(!meals || meals.length < 2 || !P) return;
  const ws = meals.map(m=>slotWeight(m.name||"")), wsum = ws.reduce((a,b)=>a+b,0) || 1;
  const total = mealsTotals(meals, false).kcal;
  const want = m => total * slotWeight(m.name||"") / wsum;
  const kcalOf = m => mealsTotals([m], false).kcal;
  const carbLever = (m, grow) => (m.items||[]).map(it=>({it, f:FOOD_BY_ID[it.id]}))
    .filter(x=>x.f && !x.f.recipe && !x.it.fixed && !x.it.manual && x.f.cat!=="Vegetables"
              && (x.f.carb_g||0) >= 15 && (x.f.kcal||0) > 40
              && (grow ? x.it.grams < itemCap(x.it, x.f) : x.it.grams > leverFloor(x.it)))
    .sort((a,b)=> b.it.grams - a.it.grams)[0];
  for(let pass=0; pass<6; pass++){
    const over  = meals.slice().sort((a,b)=>(kcalOf(b)-want(b))-(kcalOf(a)-want(a)))[0];
    const under = meals.slice().sort((a,b)=>(kcalOf(a)-want(a))-(kcalOf(b)-want(b)))[0];
    if(!over || !under || over===under) return;
    const excess = kcalOf(over) - want(over), deficit = want(under) - kcalOf(under);
    if(excess < 60 || deficit < 60) return;
    const src = carbLever(over, false), dst = carbLever(under, true);
    if(!src || !dst) return;
    const srcPer = (src.f.kcal||0)/100, dstPer = (dst.f.kcal||0)/100;
    if(srcPer<=0 || dstPer<=0) return;
    const move = Math.min(excess, deficit,
      (src.it.grams - leverFloor(src.it)) * srcPer,
      (itemCap(dst.it, dst.f) - dst.it.grams) * dstPer);
    if(move < 50) return;
    const srcG = Math.round(src.it.grams - move/srcPer), dstG = Math.round(dst.it.grams + move/dstPer);
    const bk = meals.find(m=>/breakfast/i.test(m.name||""));
    const bkProt = () => bk ? bk.items.reduce((a,x)=>{ const f=FOOD_BY_ID[x.id];
      return a + (f ? (f.protein_g||0)*x.grams/100 : 0); }, 0) : Infinity;
    const oldSrc = src.it.grams, oldDst = dst.it.grams, pBefore = mealsTotals(meals,false).protein_g;
    src.it.grams = srcG; dst.it.grams = dstG;
    const pAfter = mealsTotals(meals,false).protein_g, tP = +P.tPro||0;
    const brokeBk   = bk && bkProt() < 25 && bkProt() < pBefore;
    const brokeProt = tP && (pAfter < 0.9*tP || pAfter > 1.15*tP) && Math.abs(pAfter-tP) > Math.abs(pBefore-tP);
    if(brokeBk || brokeProt){ src.it.grams = oldSrc; dst.it.grams = oldDst; return; }
  }
}
function balanceProteinAcrossMeals(meals, P){
  if(!meals || meals.length < 3 || !P) return;
  const dayP = () => mealsTotals(meals, false).protein_g;
  const mealP = m => (m.items||[]).reduce((a,it)=>{ const f=FOOD_BY_ID[it.id];
    return a + (f ? (f.protein_g||0)*it.grams/100 : 0); }, 0);
  const CEIL = 0.40;
  for(let pass=0; pass<4; pass++){
    const total = dayP(); if(total <= 0) return;
    const hi = meals.slice().sort((a,b)=>mealP(b)-mealP(a))[0];
    const lo = meals.slice().sort((a,b)=>mealP(a)-mealP(b))[0];
    if(!hi || !lo || hi===lo) return;
    if(mealP(hi) <= CEIL*total) return;
    const src = (hi.items||[]).map(it=>({it, f:FOOD_BY_ID[it.id]}))
      .filter(x=>x.f && !x.f.recipe && !x.it.fixed && !x.it.manual && (x.f.protein_g||0) >= 12
                && x.it.grams > leverFloor(x.it)).sort((a,b)=>(b.f.protein_g*b.it.grams)-(a.f.protein_g*a.it.grams))[0];
    const dst = (lo.items||[]).map(it=>({it, f:FOOD_BY_ID[it.id]}))
      .filter(x=>x.f && !x.f.recipe && !x.it.fixed && !x.it.manual && (x.f.protein_g||0) >= 12
                && x.it.grams < itemCap(x.it, x.f)).sort((a,b)=>(b.f.protein_g||0)-(a.f.protein_g||0))[0];
    if(!src || !dst) return;
    const sp=(src.f.protein_g||0)/100, dp=(dst.f.protein_g||0)/100;
    if(sp<=0 || dp<=0) return;
    const moveP = Math.min(mealP(hi) - CEIL*total,
                           (src.it.grams - leverFloor(src.it)) * sp,
                           (itemCap(dst.it, dst.f) - dst.it.grams) * dp);
    if(moveP < 6) return;
    const before = Math.abs(mealsTotals(meals,false).kcal - (+P.tCal||0));
    const oS=src.it.grams, oD=dst.it.grams;
    src.it.grams = Math.round(src.it.grams - moveP/sp);
    dst.it.grams = Math.round(dst.it.grams + moveP/dp);
    if(Math.abs(mealsTotals(meals,false).kcal - (+P.tCal||0)) > before + 60){ src.it.grams=oS; dst.it.grams=oD; return; }
  }
}
function capDayRepeats(meals, P){
  if(!meals || !meals.length || !P) return;
  const dayMaxOf = f => { const p = !f.recipe && PORTIONS[f.id]; return (p && p.day) ? Math.min(DAY_FOOD_MAX, p.day) : DAY_FOOD_MAX; };
  const tally = new Map();
  meals.forEach(m=>(m.items||[]).forEach(it=>{ const f=FOOD_BY_ID[it.id]; if(!f) return;
    if(f.cat==="Vegetables"||f.recipe) return;
    if((f.cat==="Fats & Oils"||f.cat==="Condiments & Misc") && !(PORTIONS[f.id] && PORTIONS[f.id].day)) return;
    if(!tally.has(f.id)) tally.set(f.id, []);
    tally.get(f.id).push(it); }));
  tally.forEach(items=>{
    const f=FOOD_BY_ID[items[0].id];
    const DAY_MAX = dayMaxOf(f), sourced = DAY_MAX < DAY_FOOD_MAX;
    let total=items.reduce((a,x)=>a+x.grams,0);
    if(f && /brazil nut/i.test(f.name) && items.length > 1){
      const extra = new Set(items.slice(1));
      meals.forEach(m=>{ if(m.items) m.items = m.items.filter(it=>!extra.has(it)); });
      items[0].grams = Math.min(items[0].grams, BRAZIL_NUT_G); items[0].capG = BRAZIL_NUT_G;
      return;
    }
    if(total<=DAY_MAX) return;
    items.slice().sort((a,b)=>a.grams-b.grams).forEach(it=>{
      if(total<=DAY_MAX || (it.fixed && !sourced) || it.manual) return;
      const fl=leverFloor(it), cut=Math.min(it.grams-fl, total-DAY_MAX);
      if(cut<=0) return;
      it.grams=Math.round(it.grams-cut); total-=cut;
    });
    items.forEach(it=>{ if(!it.fixed && !it.manual) it.capG = Math.min(it.capG||Infinity, it.grams); });
  });
  capFiber(meals, P);
}
function fitMacros(meals, P){
  const tC=+P.tCal||0, tP=+P.tPro||0, tCa=+P.tCarb||0, tF=+P.tFat||0;
  const e = (a,b) => b ? Math.abs(a-b)/b : 0;
  const CAL_HARD = tC ? Math.min(100, tC*0.02) : Infinity;
  const score = () => { const t=mealsTotals(meals,false);
    const calOff = Math.abs(t.kcal - tC);
    const macro = e(t.protein_g,tP) + e(t.carb_g,tCa) + e(t.fat_g,tF);
    return (calOff > CAL_HARD ? 10 + calOff/Math.max(tC,1) : 0) + macro; };
  const snap = () => meals.flatMap(m=>(m.items||[]).map(it=>it.grams));
  const restore = g => { let i=0; meals.forEach(m=>(m.items||[]).forEach(it=>{ it.grams=g[i++]; })); };
  let best = snap(), bestS = score();
  for(let i=0;i<3;i++){
    const t0 = mealsTotals(meals,false);
    [["protein_g",tP],["fat_g",tF],["carb_g",tCa]].filter(x=>x[1]>0)
      .sort((a,b)=>Math.abs(t0[b[0]]-b[1])/b[1] - Math.abs(t0[a[0]]-a[1])/a[1])
      .forEach(([k])=>balanceMacro(meals, P, k));
    fitCalories(meals, P);
    const now = snap();
    if(now.length !== best.length){ best = now; bestS = score(); continue; }
    const sc = score();
    if(sc < bestS - 1e-9){ bestS = sc; best = now; }
  }
  if(snap().length === best.length) restore(best);
  fitCalories(meals, P);
}
const MACRO_FIT = {
  protein_g: { dense:12, pinKeep:0.70, orig:"_proOrig",  minFloor:null },
  fat_g:     { dense:8,  pinKeep:0.50, orig:"_fatOrig",  minFloor:5   },
  carb_g:    { dense:20, pinKeep:0.60, orig:"_carbOrig", minFloor:null }
};
function macroErrOfTotals(t, P){
  const e=(a,b)=>b?Math.abs(a-b)/b:0;
  return e(t.protein_g,+P.tPro||0) + e(t.fat_g,+P.tFat||0) + e(t.carb_g,+P.tCarb||0);
}
const AROMATIC = /\b(onion|garlic|ginger|shallot|scallion|leek|basil|cilantro|parsley|dill|mint|rosemary|thyme|sage|chives)\b/i;
function canCarryCalories(f){
  if(!f || f.recipe || (f.kcal||0) < 60) return false;
  if(f.cat==="Vegetables") return false;
  if(f.cat==="Condiments & Misc") return false;
  if(AROMATIC.test(f.name) && !/pickle|relish|sauce|dressing|kimchi|pesto|hummus|salsa/i.test(f.name)) return false;
  return true;
}
function plateBreaks(meals){
  let n=0;
  (meals||[]).forEach(m=>{
    const items=(m.items||[]).map(it=>({it,f:FOOD_BY_ID[it.id]})).filter(x=>x.f);
    if(!items.length) return;
    const kc=x=>(x.f.kcal||0)*x.it.grams/100;
    if(/dip|cup|stick|crudit|platter/i.test(m.dish||"")){
      const dip=items.filter(x=>DIPPY.test(x.f.name)).reduce((a,x)=>a+x.it.grams,0);
      const veh=items.filter(x=>x.f.cat==="Vegetables" && /raw/i.test(x.f.name)).reduce((a,x)=>a+x.it.grams,0);
      if(dip>0 && veh>0 && dip > veh*1.8) n++;
    }
    if(!/lunch|dinner/i.test(m.name||"")) return;
    const pr=dishProtein(m); if(!pr) return;
    const st=items.filter(x=>STARCHY(x.f) && !x.f.recipe && x.it!==pr.it).sort((a,b)=>kc(b)-kc(a))[0];
    if(st && kc(st) >= 2.5*kc(pr) && pr.it.grams < 115) n++;
    if(/chicken|beef|turkey|pork|salmon|shrimp|fish|egg/i.test(m.dish||"") && !/bean|lentil|chickpea/i.test(pr.f.name)){
      const leg=items.filter(x=>/bean|lentil|chickpea/i.test(x.f.name) && x.it!==pr.it).reduce((a,x)=>a+x.it.grams,0);
      if(leg > pr.it.grams*1.3) n++;
    }
  });
  return n;
}
function fiberStar(m){
  const x = (m.items||[]).map(it=>({it, f:FOOD_BY_ID[it.id]})).filter(x=>x.f && !x.f.recipe && !isProteinPowder(x.f))
    .sort((a,b)=>(b.f.protein_g||0)*b.it.grams-(a.f.protein_g||0)*a.it.grams)[0];
  return x && (x.f.cat==="Protein" || x.f.cat==="Legumes") ? x.it : null;
}
function capFiber(meals, P){
  if(!meals || !meals.length || !P) return;
  const ceil = P.goal==="gain" ? 45 : Math.max(55, Math.round(fiberTargetG(P)*1.9));
  const stuck = new Set();
  for(let pass=0; pass<30; pass++){
    const tot = mealsTotals(meals,false), fib = tot.fiber_g;
    if(fib <= ceil) break;
    const can=[];
    meals.forEach(m=>{ const star=fiberStar(m); (m.items||[]).forEach(it=>{ const f=FOOD_BY_ID[it.id];
      if(!f || f.recipe || it.manual || isProteinPowder(f) || stuck.has(it)) return;
      const per=f.fiber_g||0, contrib=per*it.grams/100, turn = it===star ? 3 : per>=6 ? 1 : 2;
      if(turn===2 && (per<2 || !["Grains & Starches","Legumes","Vegetables"].includes(f.cat))) return;
      if(turn===3 && (per<6 || tot.protein_g < 0.97*(+P.tPro||0))) return;
      if(it.fixed && contrib < 8) return;
      const floor = f.cat==="Vegetables" ? Math.max(90, leverFloor(it)) : leverFloor(it);
      if(it.grams > floor) can.push({it, f, floor, turn, c:contrib}); }); });
    const spare = can.some(x=>x.turn===3);
    const worst = can.filter(x=>x.turn!==2 || spare).sort((a,b)=>a.turn-b.turn || b.c-a.c)[0];
    if(!worst) break;
    const need=fib-ceil, per=(worst.f.fiber_g||0)/100;
    const next=Math.max(worst.floor, quantizeG(worst.it, worst.f, worst.it.grams - need/per, worst.floor));
    if(next>=worst.it.grams){ stuck.add(worst.it); continue; }
    worst.it.grams=next; worst.it.capG=next;
  }
}
function addCalorieSide(meals, P, gap){
  const t = mealsTotals(meals, false), fatRoom = (+P.tFat||0) && t.fat_g < 0.97*(+P.tFat);
  const pool = allowedFoods(P).filter(f=>!f.recipe && !isDisliked(f,P) && !isProteinPowder(f) && (f.kcal||0) >= 40);
  const inDay = id => meals.some(m=>(m.items||[]).some(it=>it.id===id));
  const carbs = pool.filter(f=>(f.cat==="Fruits" || f.cat==="Grains & Starches" || /potato/i.test(f.name)) && (f.protein_g||0) <= 12 && (f.fat_g||0) <= 8);
  if(P.goal==="gain") carbs.sort((a,b)=>fibrePerKcal(a)-fibrePerKcal(b));
  const fats = pool.filter(f=>/^(almonds|walnuts|pecans|pistachio|cashews|peanuts|pumpkin seeds|avocado, raw)/i.test(f.name));
  const byLight = meals.slice().sort((a,b)=> mealsTotals([a],false).kcal - mealsTotals([b],false).kcal);
  for(const foods of (fatRoom ? [fats, carbs] : [carbs, fats])){
    for(const m of byLight){
      if(!roomFor(m) || (m.items||[]).some(it=>{ const f=FOOD_BY_ID[it.id]; return f && f.recipe; })) continue;
      const f = foods.find(x=>!inDay(x.id) && (fats.indexOf(x)>=0 ? fatSideFits(m,x) : carbSideFits(m,x)));
      if(!f) continue;
      const probe = { id:f.id, inSnack:/snack/i.test(m.name||"") };
      const g = Math.min(maxServeG(f), Math.max(leverFloor(probe), Math.round(gap/((f.kcal||100)/100))));
      m.items.push(Object.assign(probe, { grams:g, side:true }));
      return true;
    }
  }
  return false;
}
function shrinkSnacksToFit(meals, P){
  const tgt = +P.tCal||0; if(!tgt) return false;
  let over = mealsTotals(meals,false).kcal - tgt;
  if(over <= Math.max(2, tgt*0.003)) return false;
  const isTreat = m => (m.items||[]).length && m.items.every(it=>{ const f=FOOD_BY_ID[it.id]; return f && f.recipe; });
  const snacks = meals.filter(m=>/snack/i.test(m.name||"") && !isTreat(m))
                      .sort((a,b)=>mealsTotals([b],false).kcal - mealsTotals([a],false).kcal);
  let changed = false;
  for(const m of snacks){
    if(over <= 0) break;
    const kc = mealsTotals([m],false).kcal; if(kc <= 0) continue;
    const factor = Math.max(0.5, 1 - over/kc);
    (m.items||[]).forEach(it=>{ if(it.manual) return; const f=FOOD_BY_ID[it.id]; if(!f) return;
      const u = unitGrams(f), fl = Math.min(leverFloor(it), it.grams);
      let g = Math.max(fl, Math.round(it.grams*factor));
      if(u > 0){ const step = u <= 50 ? u : u/2; g = Math.max(step, Math.round(g/step)*step); if(g < fl) g = Math.ceil(fl/step)*step; g = Math.min(g, it.grams); }
      it.grams = g; });
    changed = true;
    over = mealsTotals(meals,false).kcal - tgt;
  }
  return changed;
}
function settleCaloriesExact(meals, P){
  const tgt = +P.tCal||0; if(!tgt || !meals || !meals.length) return;
  const TOL = 2;
  const bk = meals.find(m=>/breakfast/i.test(m.name||""));
  const bkProtein = () => bk ? (bk.items||[]).reduce((a,x)=>{ const f=FOOD_BY_ID[x.id];
    return a + (f ? (f.protein_g||0)*x.grams/100 : 0); }, 0) : Infinity;
  const bk0 = bkProtein();
  const bkFloor = Math.min(25, bk0);
  const pool = free => meals.flatMap(m=>(m.items||[]).map(it=>({it, f:FOOD_BY_ID[it.id]})))
    .filter(x=>x.f && !x.f.recipe && !x.it.manual && (x.f.kcal||0) >= 15
              && !(unitGrams(x.f) > 0)
              && (free ? !x.it.fixed : !!x.it.fixed));
  const orig0 = new Map();
  meals.forEach(m=>(m.items||[]).forEach(it=>{ if(it.fixed) orig0.set(it, it.grams); }));
  const run = (floorG) => {
  const blocked = new Set();
  for(let pass=0; pass<24; pass++){
    const gap = tgt - mealsTotals(meals, false).kcal;
    if(Math.abs(gap) <= TOL) return;
    const cands = pool(true).concat(pool(false)).filter(x=>!blocked.has(x.it));
    const moves = [];
    cands.forEach(x=>{
      const per = (x.f.kcal||0)/100;
      const g0 = orig0.has(x.it) ? orig0.get(x.it) : x.it.grams;
      const hi = x.it.fixed ? Math.min(itemCap(x.it, x.f), Math.round(g0*1.15)) : itemCap(x.it, x.f);
      const lo = Math.min(hi, x.it.fixed ? Math.max(leverFloor(x.it), Math.round(g0*0.85)) : leverFloor(x.it));
      const g  = Math.round(Math.max(lo, Math.min(hi, x.it.grams + gap/per)));
      if(g === x.it.grams) return;
      moves.push({ x, g, resid: Math.abs(gap - (g - x.it.grams)*per) });
    });
    if(!moves.length) return;
    if(floorG < bkFloor){
      const keep = moves.filter(m=>{ const o0 = m.x.it.grams; m.x.it.grams = m.g; const ok = bkProtein() >= bkFloor - 0.01; m.x.it.grams = o0; return ok; });
      if(keep.some(m=>m.resid < Math.abs(gap) - 0.5)) moves.splice(0, moves.length, ...keep);
    }
    const bestResid = moves.reduce((a,m)=>Math.min(a, m.resid), Infinity);
    if(bestResid >= Math.abs(gap) - 0.5) return;
    let best = null;
    moves.filter(m=>m.resid <= bestResid + 1.5).forEach(m=>{
      const o0 = m.x.it.grams; m.x.it.grams = m.g;
      const cost = macroErrOfTotals(mealsTotals(meals, false), P) + (m.x.it.fixed ? 0.02 : 0);
      m.x.it.grams = o0;
      if(!best || cost < best.cost) best = Object.assign({ cost }, m);
    });
    if(!best) return;
    const o = best.x.it.grams;
    best.x.it.grams = best.g;
    if(floorG > 0 && bkProtein() < floorG - 0.01){
      best.x.it.grams = o;
      const pf = (best.x.f.protein_g||0)/100;
      if(best.g < o && pf > 0 && bk && (bk.items||[]).includes(best.x.it)){ const g2 = Math.ceil(o - (bkProtein() - floorG)/pf); if(g2 < o) best.x.it.grams = g2; }
      blocked.add(best.x.it); continue;
    }
  }
  };
  run(bkFloor);
  const gapNow = () => tgt - mealsTotals(meals, false).kcal;
  if(Math.abs(gapNow()) > Math.max(TOL, tgt*0.003)){
    if(gapNow() > 0 ? addCalorieSide(meals, P, gapNow()) : shrinkSnacksToFit(meals, P)) run(bkFloor);
  }
  const miss = () => Math.abs(tgt - mealsTotals(meals, false).kcal) > Math.max(TOL, tgt*0.003);
  if(miss()) run(Math.min(bkFloor, 23.5));
  if(miss()) run(0);
}
function balanceMacro(meals, P, key){
  if(!meals || !meals.length || !P) return;
  const cfg  = MACRO_FIT[key];
  const tgt  = key==="fat_g" ? (+P.tFat||0) : key==="carb_g" ? (+P.tCarb||0) : (+P.tPro||0);
  const oKey = key==="fat_g" ? "protein_g"  : "fat_g";
  const oTgt = key==="fat_g" ? (+P.tPro||0) : (+P.tFat||0);
  const tC   = +P.tCal||0;
  if(!tgt) return;
  const tol = Math.max(2.5, tgt*0.02);
  const tP0 = +P.tPro||0;
  const all = () => meals.flatMap(m=>(m.items||[]).map(it=>({it, f:FOOD_BY_ID[it.id]})))
                         .filter(x=>x.f && !x.f.recipe && !x.it.manual && (x.f.kcal||0) > 0);
  const perK = (x,k) => (x.f[k]||0)/(x.f.kcal||0);
  const floorOf = x => {
    if(!x.it.fixed) return leverFloor(x.it);
    if(x.it[cfg.orig]===undefined) x.it[cfg.orig] = x.it.grams;
    const hard = cfg.minFloor===null ? leverFloor(x.it) : cfg.minFloor;
    return Math.max(hard, Math.round(x.it[cfg.orig]*cfg.pinKeep));
  };
  const bkProtein = () => {
    const bk = meals.find(m=>/breakfast/i.test(m.name||"")); if(!bk) return Infinity;
    return (bk.items||[]).reduce((a,x)=>{ const f=FOOD_BY_ID[x.id]; return a + (f ? (f.protein_g||0)*x.grams/100 : 0); }, 0);
  };
  const kcalBand = tC ? Math.max(Math.abs(mealsTotals(meals,false).kcal - tC), tC*0.012) : Infinity;
  let addedSide = 0;
  for(let pass=0; pass<14; pass++){
    const t = mealsTotals(meals, false);
    const gap = t[key] - tgt;
    if(Math.abs(gap) <= tol) return;
    const plate0 = plateBreaks(meals);
    const over = gap > 0;
    const otherOver = oTgt ? (t[oKey] > oTgt) : false;
    const srcs = all()
      .filter(x=>(x.f[key]||0) >= cfg.dense && (over ? x.it.grams > floorOf(x) : x.it.grams < itemCap(x.it, x.f)))
      .sort((a,b)=>(a.it.fixed?1:0)-(b.it.fixed?1:0) || (a.it.titled?1:0)-(b.it.titled?1:0) || perK(b,key)-perK(a,key))
      .slice(0, 6);
    const dsts = all()
      .filter(x=>canCarryCalories(x.f) && !x.it.fixed)
      .filter(x=>over ? (x.it.grams < itemCap(x.it, x.f)) : (x.it.grams > leverFloor(x.it)))
      .sort((a,b)=>(perK(a,key) + (otherOver?perK(a,oKey):0)) - (perK(b,key) + (otherOver?perK(b,oKey):0)))
      .slice(0, 5);
    let moved = false;
    outer:
    for(const src of srcs){
      for(const dst of dsts){
        if(dst.it === src.it) continue;
        const mPer=(src.f[key]||0)/100, sKcal=(src.f.kcal||0)/100, dKcal=(dst.f.kcal||0)/100;
        const net = mPer - ((dst.f[key]||0)/100)*(sKcal/dKcal);
        if(net <= 0.02) continue;
        const srcRoom  = over ? (src.it.grams - floorOf(src)) : (itemCap(src.it, src.f) - src.it.grams);
        const dstRoomG = over ? (itemCap(dst.it, dst.f) - dst.it.grams) : (dst.it.grams - leverFloor(dst.it));
        const moveG = Math.min(Math.abs(gap)/net, srcRoom, dstRoomG*dKcal/sKcal);
        if(moveG < 3) continue;
        const before = { err:macroErrOfTotals(t, P), kcal:Math.abs(t.kcal-tC) };
        const oS=src.it.grams, oD=dst.it.grams;
        src.it.grams = quantizeG(src.it, src.f, over ? src.it.grams-moveG : src.it.grams+moveG, floorOf(src));
        const kcalDelta = (oS - src.it.grams) * sKcal;
        dst.it.grams = quantizeG(dst.it, dst.f,
          Math.min(itemCap(dst.it, dst.f), dst.it.grams + kcalDelta/dKcal), leverFloor(dst.it));
        const after = mealsTotals(meals, false);
        const better = macroErrOfTotals(after, P) < before.err - 1e-4;
        const proBefore = Math.abs(t.protein_g - tP0), proAfter = Math.abs(after.protein_g - tP0);
        const outOfBand = tP0 ? (after.protein_g < 0.88*tP0 || after.protein_g > 1.12*tP0) : false;
        const proRefused = outOfBand && proAfter >= proBefore;
        const worseKcal = tC ? Math.abs(after.kcal-tC) > kcalBand : false;
        if(src.it.grams===oS && dst.it.grams===oD) continue;
        if(!better || worseKcal || proRefused || plateBreaks(meals) > plate0 || bkProtein() < 25){ src.it.grams=oS; dst.it.grams=oD; continue; }
        moved = true; break outer;
      }
    }
    if(!moved){
      if(over && addedSide < 1 && (key==="protein_g" || key==="fat_g") && Math.abs(gap) > tgt*0.04){
        if(addBalancingSide(meals, P, key)){ addedSide++; continue; }
      }
      return;
    }
  }
}
function balanceProtein(meals, P){ balanceMacro(meals, P, "protein_g"); }
function balanceCarb(meals, P){ balanceMacro(meals, P, "carb_g"); }
function balanceFat(meals, P){ balanceMacro(meals, P, "fat_g"); }
function balanceDip(m){
  if(!m || !/dip|cup|stick|crudit|platter/i.test(m.dish||"")) return;
  const items=(m.items||[]).map(it=>({it, f:FOOD_BY_ID[it.id]})).filter(x=>x.f);
  const dip=items.filter(x=>DIPPY.test(x.f.name)).reduce((a,x)=>a+x.it.grams,0);
  const veh=items.filter(x=>x.f.cat==="Vegetables" && /raw/i.test(x.f.name));
  if(!dip || !veh.length) return;
  const have=veh.reduce((a,x)=>a+x.it.grams,0);
  if(dip <= have*1.8) return;
  const want=dip/1.8, share=(want-have)/veh.length;
  veh.forEach(x=>{ x.it.grams = Math.min(itemCap(x.it, x.f), Math.round(x.it.grams + share)); });
}

function leverFloor(it){
  const f=FOOD_BY_ID[it.id]; if(!f) return 5;
  let fl = leverFloorRaw(it, f);
  if(it.inSnack && !it.minUnits){
    const u = unitGrams(f);
    fl = u > 0 ? Math.max(u <= 50 ? u : u/2, Math.round(fl*0.5)) : Math.max(5, Math.round(fl*0.5));
    if(/^Egg, whole/i.test(f.name)) fl = Math.min(fl, 50);
  }
  return Math.min(fl, Math.max(5, maxServeG(f)));
}
function leverFloorRaw(it, f){
  if(it.floorG) return it.floorG;
  if(it.minUnits){ const u=unitGrams(f); if(u>0) return it.minUnits*u; }
  if(it.titled){
    const cap=maxServeG(f);
    if(f.cat==="Eggs & Dairy" && /yogurt|skyr|cottage cheese|kefir/i.test(f.name)) return Math.min(cap, 150);
    if(/tortilla|pita|\bbread\b|bagel|english muffin|naan|arepa/i.test(f.name)) return Math.min(cap, unitGrams(f)||48);
    if(f.cat==="Grains & Starches"||f.cat==="Legumes") return Math.min(cap, /oats|granola|rice cake/i.test(f.name) ? 40 : 100);
  }
  if(it.titled && (f.cat==="Protein"||f.cat==="Seafood") && !isProteinPowder(f) && (f.protein_g||0) > 0 && (f.protein_g||0) <= 40){
    const Pp=state.profile, nMeals=Math.max(+(Pp&&Pp.meals)||4,1), share=(+(Pp&&Pp.tPro)||0)/nMeals;
    const pr = PORTIONS[f.id];
    const hi = (pr && pr.star) || 85, lo = Math.round(hi*0.66);
    const pS = (+(Pp&&Pp.tPro)||0)*4/Math.max(+(Pp&&Pp.tCal)||1,1);
    const byShare = share > 0 ? Math.round(share*(pS < 0.25 ? 0.75 : 0.9)/((f.protein_g||1)/100)/5)*5 : hi;
    return Math.min(maxServeG(f), Math.max(lo, Math.min(hi, byShare)));
  }
  if(/mayonnaise|tahini|pesto|hummus|ranch|dressing|vinaigrette|tzatziki|aioli/i.test(f.name)) return Math.min(maxServeG(f), 15);
  if(f.cat==="Fats & Oils") return 5;
  if(f.cat==="Condiments & Misc") return 5;
  if(/\bbutter\b|\bghee\b/i.test(f.name) && !/peanut|almond|cashew|sunflower|nut butter|sesame/i.test(f.name)) return 5;
  if(/brazil nut/i.test(f.name)) return BRAZIL_NUT_G;
  if(f.cat==="Nuts & Seeds") return 10;
  if(/\bbread\b|tortilla|pita|bagel|english muffin|\bbun\b|naan/i.test(f.name)){ const u=unitGrams(f); return u>0 ? Math.min(u,30) : 30; }
  if(f.cat==="Grains & Starches"||f.cat==="Legumes"||f.cat==="Fruits") return 35;
  if(/^Egg, whole/i.test(f.name)) return Math.min(maxServeG(f), 100);
  if((f.cat==="Protein"||f.cat==="Seafood") && !isProteinPowder(f) && (f.protein_g||0)>0){
    const Pp=state.profile, nMeals=Math.max(+(Pp&&Pp.meals)||4,1), share=(+(Pp&&Pp.tPro)||0)/nMeals;
    if(share>0) return Math.max(30, Math.min(85, Math.round(share*0.5/(f.protein_g/100)/5)*5));
    return 60;
  }
  return 30;
}
function refineMeals(meals, P){
  const levers=[];
  meals.forEach(m=>m.items.forEach(it=>{ const f=FOOD_BY_ID[it.id]; if(f && !f.recipe && f.cat!=="Vegetables" && !it.fixed) levers.push(it); }));
  if(!levers.length) return;
  levers.forEach(it=>{ const fl=leverFloor(it); if(it.grams<fl) it.grams=fl; });
  const deltas=[-8,-4,-2,-1,1,2,4,8];
  let cur=macroErrOf(meals,P), pass=0;
  while(pass++ < 30 && cur > 0.006){
    let improved=false;
    for(const it of levers){
      const fl=leverFloor(it);
      const g0=it.grams; let best=g0, bestErr=cur;
      for(const d of deltas){ const ng=g0+d; if(ng<fl||ng>maxServeG(FOOD_BY_ID[it.id])) continue; it.grams=ng;
        const e=macroErrOf(meals,P); if(e<bestErr-1e-7){ bestErr=e; best=ng; } }
      it.grams=best; if(best!==g0){ cur=bestErr; improved=true; }
    }
    if(!improved) break;
  }
  levers.forEach(it=>{ const fl=leverFloor(it); it.grams=Math.max(fl, Math.round(it.grams)); });
  meals.forEach(mm=>mm.items.forEach(it=>{ const f=FOOD_BY_ID[it.id]; if(f && /^Egg, whole/i.test(f.name)){
    const cap=maxServeG(f), fl=leverFloor(it); let g=Math.round(it.grams/50)*50;
    if(g<fl) g=Math.ceil(fl/50)*50; if(g>cap) g=Math.floor(cap/50)*50; it.grams=Math.max(50, g); } }));
  meals.forEach(mm=>mm.items.forEach(it=>{ const f=FOOD_BY_ID[it.id]; const step=discreteUnitG(f); if(step>0){
    const cap=maxServeG(f); let g=Math.round(it.grams/step)*step; if(g>cap) g=Math.floor(cap/step)*step; it.grams=Math.max(step, g); } }));
}
function discreteUnitG(f){
  if(!f || f.cat!=="Grains & Starches") return 0;
  const n=f.name.toLowerCase();
  const whole = /bread|tortilla|rice cake|\bbun\b|\broll\b|waffle|pancake/.test(n);
  const half  = /bagel|english muffin|\bpita\b/.test(n);
  if(!whole && !half) return 0;
  const p=(f.portions||[]).find(x=>/\b(slice|tortilla|cake|bun|roll|bagel|muffin|pita|waffle|pancake|each|piece)\b/i.test(x.label));
  if(!p) return 0;
  const per = p.grams/(parseLeadQty(p.label)||1);
  return per>0 ? (half ? per/2 : per) : 0;
}
const fiberTargetG = P => { const g = Math.max(30, Math.round(14*(+P.tCal||2000)/1000)); return P && P.goal==="gain" ? Math.min(35, g) : g; };
const fibrePerKcal = f => (f.fiber_g||0) / Math.max((f.kcal||0)/100, 0.1);
const SHAKE_TITLE = /smoothie|shake(?!\s*salad)/i;
const PLANT_OF = [
  [/^normandy vegetable blend/i, ["broccoli","cauliflower","carrots"], "frozen blend"],
  [/^cream of rice/i, "rice", "cream of rice"], [/^corn tortilla/i, "corn", "tortilla"], [/^arepa/i, "corn", "arepa"], [/^grits/i, "corn", "grits"],
  [/^popcorn/i, "corn", "popcorn"], [/^sweet corn/i, "corn", "sweet corn"],
  [/\brye\b/i, "rye", ""],
  [/^chickpea pasta/i, "chickpeas", "pasta"], [/^hummus/i, "chickpeas", "hummus"], [/^falafel/i, "chickpeas", "falafel"],
  [/^edamame pasta/i, "soy", "edamame pasta"], [/^edamame/i, "soy", "edamame"], [/^soybeans/i, "soy", "soybeans"],
  [/^tofu/i, "soy", "tofu"], [/^tempeh/i, "soy", "tempeh"], [/^tvp\b/i, "soy", "TVP"],
  [/pbfit|powdered peanut/i, "peanuts", "powdered peanut butter"], [/^peanut butter/i, "peanuts", "peanut butter"],
  [/^almond butter/i, "almonds", "almond butter"], [/^tahini/i, "sesame", "tahini"],
  [/^granola, high-protein/i, null, ""],
  [/^catalina crunch/i, null, ""],
  [/^oat bran|^smartbran/i, "oats", "oat bran"], [/^granola/i, "oats", "granola"], [/^oats\b/i, "oats", "oats"],
  [/^wild rice/i, "wild rice", ""], [/^rice cake/i, "rice", "rice cakes"], [/^(white|brown) rice/i, "rice", ""],
  [/^buckwheat/i, "buckwheat", ""], [/^shirataki/i, "konjac", "shirataki noodles"], [/^seaweed/i, "seaweed", ""], [/^nori/i, "seaweed", "nori"],
  [/^hamburger bun/i, "wheat", "burger bun"], [/^naan\b/i, "wheat", "naan"],
  [/bread|pita|pasta|couscous|tortilla|bagel|english muffin|bulgur|seitan|wheat|bran|cereal/i, "wheat", ""],
  [/^refried beans/i, "pinto beans", "refried beans"], [/^(green|split) peas/i, "peas", ""],
  [/^raisins/i, "grapes", "raisins"], [/dates\b/i, "dates", ""], [/^pickles/i, "cucumber", "pickles"],
  [/^sauerkraut/i, "cabbage", "sauerkraut"], [/kimchi/i, "napa cabbage", "kimchi"],
  [/cauliflower/i, "cauliflower", ""], [/^broccoli/i, "broccoli", ""],
];
const PLANT_EXTRA = /^(tofu|tempeh|tvp\b|edamame|seitan|vital wheat gluten|falafel|olives)/i;
const GRAIN_FORMS = ["tortilla","pita","couscous","bagel","english muffin","pasta","crispbread","cereal","bread","bulgur","bran","seitan","gluten"];
function plantOf(f){
  const hit = PLANT_OF.find(([re]) => re.test(f.name));
  const plants = hit ? hit[1] : plainName(f);
  if(!plants) return null;
  let form = hit && hit[2] ? hit[2] : "";
  if(!form && hit && /^(wheat|rye)$/.test(hit[1])){ const w = GRAIN_FORMS.find(x => new RegExp("\\b"+x).test(f.name.toLowerCase())); form = w==="gluten" ? "wheat gluten" : w==="english muffin" ? "English muffin" : (w || ""); }
  return { plants: [].concat(plants), form: form || plainName(f) };
}
function plantVariety(week){
  const cats = window.OB_PLANT_CATS || [];
  const seen = new Map();
  (week||[]).forEach(d=>(d.meals||[]).forEach(m=>(m.items||[]).forEach(it=>{
    const f=FOOD_BY_ID[it.id]; if(!f || f.recipe) return;
    if(!cats.includes(f.cat) && !PLANT_EXTRA.test(f.name)) return;
    const p = plantOf(f); if(!p) return;
    p.plants.forEach(k => { if(!seen.has(k)) seen.set(k, new Set()); seen.get(k).add(p.form); });
  })));
  const label = k => { const stem = k.split(" ")[0].replace(/e?s$/,"");
    const forms = [...seen.get(k)].filter(x => !new RegExp("\\b"+stem).test(x));
    return forms.length ? `${k} (${forms.join(", ")})` : k; };
  const keys = [...seen.keys()].sort();
  return { count: seen.size, plants: keys.map(label), target: window.OB_PLANT_TARGET || 30 };
}
function fiberTypeCoverage(meals){
  const types = window.OB_FIBER_TYPES || [];
  const fib = new Map();
  (meals||[]).forEach(m=>(m.items||[]).forEach(it=>{ const f=FOOD_BY_ID[it.id]; if(f) fib.set(f, (fib.get(f)||0) + (f.fiber_g||0)*(+it.grams||0)/100); }));
  const foods = [...fib.keys()].sort((a,b)=>fib.get(b)-fib.get(a));
  const hit = (t, f) => t.re.test(normName(f)) && !(t.not && t.not.test(normName(f)));
  return types.map(t=>{
    const sources = [...new Set(foods.filter(f=>hit(t, f)).map(f=>lowerFoodName(plainName(f))))].slice(0, 4);
    return { label:t.label, what:t.what, whatCovered:t.whatCovered, plain:t.plain, covered: foods.some(f=>hit(t, f)), sources,
             claim: (t.claim && t.claimRe && foods.some(f=>t.claimRe.test(normName(f)))) ? t.claim : "" };
  });
}
function fiberRampNote(fiberG, P){
  const R = window.OB_FIBER_REFERENCE; if(!R) return "";
  if(P && +P.fiberNow > 0 && fiberG <= +P.fiberNow + R.rampPerWeek*2) return "";
  const jump = Math.round(fiberG - R.typicalIntake);
  if(jump < R.rampPerWeek*2) return "";
  const weeks = Math.ceil(jump / R.rampPerWeek);
  return `This plan runs about ${Math.round(fiberG)}g of fibre a day. A typical intake is around ${R.typicalIntake}g, and the usual advice is to add no more than about ${R.rampPerWeek}g a week. If you eat a lot less fibre than this now, tell me and I will set up your first ${weeks} weeks to build up to it.${window.OB_FIBER_WATER ? "" : " Drink more water as you go."}`;
}
function boostFiber(meals, P){
  boostFiberPass(meals, P, tightCarbTarget(P));
  if(!tightCarbTarget(P) && mealsTotals(meals,false).fiber_g < fiberTargetG(P) - 0.4) boostFiberPass(meals, P, true);
}
function boostFiberPass(meals, P, tight){
  const tgt = fiberTargetG(P);
  const legumes = tight
    ? allowedFoods(P).filter(f => ( /psyllium|wheat bran|oat bran/i.test(f.name)
          || (f.cat==="Vegetables" && (f.fiber_g||0)>=2 && netCarb(f)<=5 && !/sauerkraut|kimchi|pickle/i.test(f.name)) ))
        .sort((a,b)=> (/(psyllium|bran)/i.test(b.name)?1:0)-(/(psyllium|bran)/i.test(a.name)?1:0)
                   || (b.fiber_g/Math.max(netCarb(b),0.3)) - (a.fiber_g/Math.max(netCarb(a),0.3)))
    : allowedFoods(P).filter(f => /^(chickpeas|black beans|pinto beans|kidney beans|navy beans|white beans|lentils|split peas|edamame), /i.test(f.name))
        .sort((a,b)=> (/chickpea/i.test(a.name)?0:1)-(/chickpea/i.test(b.name)?0:1) || (b.fiber_g||0)-(a.fiber_g||0));
  if(!legumes.length) return;
  const proteinG = () => mealsTotals(meals, false).protein_g;
  const carbG    = () => mealsTotals(meals, false).carb_g;
  const protFloor = Math.min(proteinG(), 0.97*(+P.tPro||0));
  const carbCeil  = (+P.tCarb||0) ? 1.08*(+P.tCarb) : Infinity;
  const startKcal = mealsTotals(meals, false).kcal;
  const calCeil   = tight ? (startKcal + 50) : ((+P.tCal||0) ? 1.06*(+P.tCal) : Infinity);
  const addedIds = new Set();
  const tried = new Set();
  for(let attempt=0; attempt<8; attempt++){
    const cur = mealsTotals(meals, false).fiber_g;
    if(cur >= tgt - 0.4) return;
    const savory = meals.filter(m=>/dinner|lunch/i.test(m.name)
      && !/migas|scramble|omelet|omelette|frittata|huevos|benedict|quiche/i.test(m.dish||"")
      && !/poke|sushi|sandwich|\btoast\b|\bwrap\b|pasta|noodle|burger|pizza/i.test(m.dish||"")
      && !m.items.some(it=>{const f=FOOD_BY_ID[it.id];return f&&f.recipe;}));
    const LEG_FOR = [["asian",/^edamame/i],["mexican",/^(black beans|pinto beans|kidney beans)/i],["indian",/^(chickpeas|lentils|split peas)/i],
                     ["med",/^(chickpeas|lentils|white beans)/i],["italian",/^(white beans|navy beans|chickpeas)/i]];
    const proteinFull = proteinG() >= 0.98*(+P.tPro||Infinity);
    const fitFood = (m, f) => {
      const tg = dishContext(m);
      if(proteinFull && f.cat!=="Vegetables" && !/psyllium|bran/i.test(f.name)) return false;
      if(/psyllium|bran/i.test(f.name)) return tg.has("sweet");
      if(f.cat==="Vegetables") return !tg.has("sweet") && /dinner|lunch/i.test(m.name);
      if(tg.has("sweet") || tg.has("eggs")) return false;
      for(const [tag,re] of LEG_FOR) if(tg.has(tag)) return re.test(f.name);
      return /soup|stew|salad|bowl/i.test(m.dish||"") && /^(white beans|chickpeas|lentils)/i.test(f.name);
    };
    const hosts = tight ? meals.filter(m=>!m.items.some(it=>{const f=FOOD_BY_ID[it.id];return f&&f.recipe;})) : savory;
    let main = null, leg = null;
    const otherVeg = (m, x) => x.cat==="Vegetables" && m.items.some(it=>{ const g=FOOD_BY_ID[it.id]; return addedIds.has(it.id) && it.id!==x.id && g && g.cat==="Vegetables"; });
    for(let k=0; k<hosts.length && !leg; k++){
      const m = hosts[(attempt+k) % hosts.length];
      const fits = legumes.filter(x=>fitFood(m, x) && !tried.has(meals.indexOf(m)+"|"+x.id) && !otherVeg(m, x)
        && (roomFor(m) || m.items.some(it=>it.id===x.id && addedIds.has(it.id))));
      const cold = mealEatenCold(m);
      const tempOk = x => x.cat!=="Vegetables" || (cold ? /\braw\b/i.test(x.name) : !/\braw\b/i.test(x.name));
      const f = fits.find(tempOk) || fits.find(x=>x.cat!=="Vegetables");
      if(f){ main = m; leg = f; }
    }
    let asDrink = false;
    if((!main || !leg) && tight){
      const psy = legumes.find(f=>/psyllium/i.test(f.name) && !tried.has("drink|"+f.id));
      const host = meals.filter(m=>roomFor(m) && !m.items.some(it=>{const f=FOOD_BY_ID[it.id];return f&&f.recipe;}))
                        .sort((a,b)=> mealsTotals([a],false).kcal - mealsTotals([b],false).kcal)[0];
      if(psy && host){ main = host; leg = psy; asDrink = true; }
    }
    if(!main || !leg) return;
    const snapshot = meals.map(m=>m.items.map(it=>({id:it.id,grams:it.grams,fixed:it.fixed})));
    const perG = (leg.fiber_g||7)/100;
    const carbRoom = tight ? 400 : (carbCeil===Infinity ? 150 : Math.max(0, carbCeil - carbG()));
    const byCarb = (leg.carb_g||25)>0 ? Math.round(carbRoom/(leg.carb_g/100)) : 150;
    const need = Math.round((tgt-cur)/perG);
    const dense = (leg.fiber_g||0) >= 25;
    const leafyRaw = /\b(spinach|arugula|lettuce|romaine|kale|chard|watercress|spring mix|mixed greens|mesclun|spring greens|baby greens)\b/i.test(leg.name) && !/cooked/i.test(leg.name);
    const sideMax = leafyRaw ? 90 : (leg.cat==="Vegetables") ? 150 : 100;
    const addG = dense ? Math.min(20, Math.max(5, need)) : Math.min(sideMax, byCarb, Math.max(40, need));
    if(addG < (dense?4:25)){ return; }
    let have=null;
    meals.forEach(mm=>{ const h=mm.items.find(it=>addedIds.has(it.id)&&it.id===leg.id); if(h) have=h; });
    if(have){
      const lim = dense?30:Math.min(sideMax, maxServeG(leg));
      if((have.grams||0) >= lim - 0.5){ tried.add(meals.indexOf(main)+"|"+leg.id); meals.forEach(mm=>mm.items.forEach(it=>{ if(it.id===leg.id && addedIds.has(it.id)) tried.add(meals.indexOf(mm)+"|"+leg.id); })); continue; }
      have.grams = Math.min(lim, (have.grams||0)+addG);
    }
    else { main.items.push({id:leg.id, grams:addG, fixed:true}); addedIds.add(leg.id); }
    if(asDrink){ const g = (main.items.find(it=>it.id===leg.id)||{}).grams || addG;
      main.fiberNote = `Fibre: stir ${g}g (about ${Math.max(1, Math.round(g/5))} tsp) of psyllium husk into a full glass of water and drink it with this meal. It is counted in the macros above.`; }
    if(!dense){
      const pinned=[];
      meals.forEach(m=>m.items.forEach(it=>{ const f=FOOD_BY_ID[it.id];
        if(f && !it.fixed && (f.cat==="Protein"||f.cat==="Seafood"||isProteinPowder(f)||(f.cat==="Eggs & Dairy"&&(f.protein_g||0)>=7))){ it.fixed=true; pinned.push(it); } }));
      refineMeals(meals, P);
      pinned.forEach(it=>{ delete it.fixed; });
    }
    const blew = tight ? (mealsTotals(meals,false).kcal > calCeil) : (carbG() > carbCeil);
    if(proteinG() < protFloor - 0.5 || blew){
      meals.forEach((m,mi)=>{ m.items = snapshot[mi].map(s=>({id:s.id,grams:s.grams,fixed:s.fixed})); });
      if(asDrink) delete main.fiberNote;
      tried.add(asDrink ? "drink|"+leg.id : meals.indexOf(main)+"|"+leg.id);
      continue;
    }
  }
}

const AA_KEYS = ["leucine_g","lysine_g","isoleucine_g","valine_g","threonine_g","methionine_g",
                 "cystine_g","phenylalanine_g","tyrosine_g","tryptophan_g","histidine_g"];
const SUM_KEYS = ["kcal","protein_g","carb_g","fat_g","fiber_g","sugar_g","satfat_g","sodium_mg",
                  "omega3_g","omega6_g","omega9_g","epa_dha_mg","ala_g"].concat(MICRO_KEYS).concat(AA_KEYS);
function mealsTotals(meals, withSupp){
  const t={}; SUM_KEYS.forEach(k=>t[k]=0);
  meals.forEach(m=>m.items.forEach(it=>{
    const f=FOOD_BY_ID[it.id]; if(!f) return; const r=it.grams/100;
    SUM_KEYS.forEach(k=>{ if(typeof f[k]==="number") t[k]+=f[k]*r; });
  }));
  if(withSupp!==false) SUPPLEMENTS.forEach(s=>{
    if(state.profile.supplements && state.profile.supplements[s.key]){
      const add = suppFor(s, state.profile).add;
      for(const k in add){ if(k in t) t[k]+=add[k]; }
    }
  });
  return t;
}
function totals(){
  return mealsTotals(state.meals, true);
}
function mealMacros(m){
  const t={kcal:0,protein_g:0,carb_g:0,fat_g:0};
  m.items.forEach(it=>{const f=FOOD_BY_ID[it.id];if(!f)return;const r=it.grams/100;
    t.kcal+=f.kcal*r;t.protein_g+=f.protein_g*r;t.carb_g+=f.carb_g*r;t.fat_g+=f.fat_g*r;});
  return t;
}
function leucineFactor(f){
  const n=(f.name+" "+(f.usda||"")).toLowerCase();
  if(/whey|protein powder/.test(n)) return 0.105;
  if(/egg|milk|yogurt|kefir|cheese|cottage|skyr|casein/.test(n)) return 0.095;
  if(f.cat==="Protein"||f.cat==="Seafood") return /seitan/.test(n) ? 0.075 : 0.085;
  if(/tofu|tempeh|edamame|soy/.test(n)) return 0.078;
  return 0.072;
}
function mealLeucine(m){
  let leu=0; m.items.forEach(it=>{const f=FOOD_BY_ID[it.id]; if(!f) return; leu+=(f.protein_g*it.grams/100)*leucineFactor(f);});
  return leu;
}
function proteinTier(f){
  if(!f || (f.protein_g||0) < 3) return null;
  const n=(f.name+" "+(f.usda||"")).toLowerCase(), a=animalFlags(f);
  if(/pea & rice|pea and rice/.test(n)) return "medium";
  if(/seitan|wheat gluten/.test(n)) return "low";
  if(/whey|casein/.test(n)) return "high";
  if(a.meat || a.seafood || a.dairy || (/\begg\b/.test(n) && !/eggplant/.test(n))) return "high";
  if(/tofu|tempeh|edamame|soybean|\bsoy\b|\btvp\b|textured (?:soy|vegetable)/.test(n)) return "high";
  if(f.cat==="Legumes" || f.cat==="Protein" || /bean|lentil|chickpea|hummus|falafel|\bpea\b/.test(n)) return "low";
  if(f.cat==="Grains & Starches" && (f.protein_g||0) >= 5) return "low";
  return null;
}
const FAO_AA_PATTERN = { histidine:16, isoleucine:30, leucine:61, lysine:48, SAA:23, AAA:41, threonine:25, tryptophan:6.6, valine:40 };
const AA_LABEL = { histidine:"Histidine", isoleucine:"Isoleucine", leucine:"Leucine", lysine:"Lysine", SAA:"Methionine+Cysteine", AAA:"Phenylalanine+Tyrosine", threonine:"Threonine", tryptophan:"Tryptophan", valine:"Valine" };
function aminoBreakdown(meals){
  const t = mealsTotals(meals, false);
  const P = t.protein_g || 0;
  if(P < 1) return null;
  let Paa = 0;
  meals.forEach(m=>m.items.forEach(it=>{ const f=FOOD_BY_ID[it.id]; if(f && ((f.lysine_g||0)+(f.leucine_g||0)) > 0) Paa += (f.protein_g||0)*it.grams/100; }));
  if(Paa < 1) return null;
  const g = {
    histidine: t.histidine_g||0, isoleucine: t.isoleucine_g||0, leucine: t.leucine_g||0, lysine: t.lysine_g||0,
    SAA: (t.methionine_g||0)+(t.cystine_g||0), AAA: (t.phenylalanine_g||0)+(t.tyrosine_g||0),
    threonine: t.threonine_g||0, tryptophan: t.tryptophan_g||0, valine: t.valine_g||0,
  };
  const rows = []; let limiting=null, limScore=Infinity;
  for(const k in FAO_AA_PATTERN){
    const perG = (g[k]*1000) / Paa;
    const ratio = perG / FAO_AA_PATTERN[k];
    rows.push({ key:k, label:AA_LABEL[k], perG:Math.round(perG), target:FAO_AA_PATTERN[k], ratio });
    if(ratio < limScore){ limScore = ratio; limiting = k; }
  }
  let highP=0, lowP=0;
  meals.forEach(m=>m.items.forEach(it=>{ const f=FOOD_BY_ID[it.id]; if(!f) return; const tier=proteinTier(f); const pg=(f.protein_g||0)*it.grams/100;
    if(tier==="high") highP+=pg; else if(tier==="low") lowP+=pg; }));
  const highTierPct = P>0 ? Math.round(100*highP/P) : 0;
  return {
    rows, limiting, limitingLabel:AA_LABEL[limiting], allMet: limScore >= 1,
    leucineTotal: g.leucine, proteinG:P, highTierPct, lowTierG:Math.round(lowP),
  };
}
function swapSuggestions(it, P){
  const cur=FOOD_BY_ID[it.id]; if(!cur || cur.recipe) return [];
  const rl=role(cur);
  const key = rl==="protein"?"protein_g":rl==="carb"?"carb_g":rl==="fat"?"fat_g":"fiber_g";
  let pool=allowedFoods(P).filter(f=>!f.recipe && f.id!==cur.id && role(f)===rl && !/garlic|miso|sauerkraut|kimchi/i.test(f.name)
    && !(f.cat==="Vegetables" && f.sodium_mg>300 && !(cur.sodium_mg>300)));
  pool.sort((a,b)=> Math.abs((a[key]||0)-(cur[key]||0)) - Math.abs((b[key]||0)-(cur[key]||0)));
  pool=pool.slice(0,8).sort((a,b)=> ((isDisliked(a,P)?1:0)-(isDisliked(b,P)?1:0)) || ((isLiked(a,P)?0:1)-(isLiked(b,P)?0:1)));
  return pool.slice(0,3);
}
let _swapCloser=null;
function closeSwapMenu(){ const m=document.querySelector(".swap-menu"); if(m) m.remove(); if(_swapCloser){ document.removeEventListener("click",_swapCloser); _swapCloser=null; } }
function showSwapMenu(btn, mi, ii){
  closeSwapMenu();
  const it=state.meals[mi].items[ii], P=state.profile, cur=FOOD_BY_ID[it.id];
  const apply=id=>{ snapshotMeals(); state.meals[mi].items[ii].id=id; closeSwapMenu(); fitDayToTargets(); render(); };
  const sugs=swapSuggestions(it, P);
  const menu=document.createElement("div"); menu.className="swap-menu";
  menu.innerHTML = `<div class="sm-head">Swap “${esc(cur?cur.name:"")}” for an equal-${cur?role(cur):"role"} option</div>` +
    (sugs.length ? sugs.map(f=>`<button class="sm-opt" data-id="${f.id}"><b>${esc(f.name)}</b><span>${Math.round(f.protein_g)}P · ${Math.round(f.carb_g)}C · ${Math.round(f.fat_g)}F /100g</span></button>`).join("")
                 : `<div class="sm-none">No quick match, search instead.</div>`) +
    `<button class="sm-search">🔍 Search all foods…</button>`;
  document.body.appendChild(menu);
  const r=btn.getBoundingClientRect();
  menu.style.top=(r.bottom+window.scrollY+4)+"px";
  menu.style.left=Math.max(8, Math.min(r.right+window.scrollX-230, window.innerWidth-238))+"px";
  menu.querySelectorAll(".sm-opt").forEach(b=>b.addEventListener("click", e=>{ e.stopPropagation(); apply(b.dataset.id); }));
  menu.querySelector(".sm-search").addEventListener("click", e=>{ e.stopPropagation(); closeSwapMenu(); openPicker(f=>apply(f.id)); });
  _swapCloser=closeSwapMenu;
  setTimeout(()=>{ if(_swapCloser) document.addEventListener("click", _swapCloser, {once:true}); }, 0);
}
const HOT_RUB = /cayenne|chil[ei]|chipotle|scotch bonnet|habanero|jalape|red pepper flake|hot sauce|harissa|gochu|\bheat\b/i;
const DRI_51_70 = { female:{ calcium_mg:1200, iron_mg:8, magnesium_mg:320, vit_b6_mg:1.5, omega6_g:11 },
                    male:{ magnesium_mg:420, vit_b6_mg:1.7, omega6_g:14 } };
const driOf = P => Object.assign({}, DRI[(P&&P.sex)||"female"] || {}, (P && +P.age >= 51 && DRI_51_70[P.sex]) || {});
const driAgeLabel = P => P && +P.age >= 51 ? "adults 51-70" : "adults 19-50";
function microTarget(key){
  if (key==="fiber_g") return Math.max(30, Math.round(14*(+curTargets().tCal)/1000));
  return driOf(state.profile)[key];
}
const clamp01 = x => Math.max(0, Math.min(1, x));
function macroAccuracy(t){
  const T=curTargets();
  const items=[["protein_g",+T.tPro],["carb_g",+T.tCarb],["fat_g",+T.tFat]];
  let s=0,n=0; items.forEach(([k,tg])=>{ if(tg>0){ s+=clamp01(1-Math.abs(t[k]-tg)/tg); n++; } });
  return n ? s/n : 0;
}
function microScore(t){
  let s=0,n=0;
  MICRO_KEYS.forEach(k=>{ const tg=microTarget(k); if(!tg) return; s+=clamp01(t[k]/tg); n++; });
  { const tg=microTarget("epa_dha_mg"); if(tg){ s+=clamp01(t.epa_dha_mg/tg); n++; } }
  return n ? s/n : 0;
}

function renderDayTabs(){
  const wrap=$("dayTabs"); if(!wrap) return;
  wrap.innerHTML = state.week.map((d,i)=>{
    const cal = d.meals.length ? Math.round(mealsTotals(d.meals,false).kcal) : 0, miss = dayMisses(d,i);
    return `<button class="day-tab ${i===state.dayIdx?"on":""} ${d.meals.length?"filled":""}" data-i="${i}"${miss.length?` title="Off target: ${esc(miss.join(", "))}"`:""}>
      <b>${numberedDays() ? dayLabel(i) : d.name.slice(0,3)}${miss.length?" ⚠":""}</b><span>${cal?cal+" cal":"n/a"}</span></button>`;
  }).join("");
  wrap.querySelectorAll(".day-tab").forEach(b=>b.addEventListener("click",()=>switchDay(+b.dataset.i)));
  const cd=$("copyDayBtn"); if(cd) cd.style.display = state.meals.length ? "" : "none";
}
function render(){
  const has = state.meals.length>0;
  $("emptyPlan").style.display = has ? "none" : "block";
  renderDayTabs();
  renderMeals();
  renderScore();
}

function portionOptions(f, grams){
  let html = `<option value="">grams →</option>`;
  (f.portions||[]).forEach(p=>{
    html += `<option value="${p.grams}">${esc(p.label)} (${p.grams}g)</option>`;
  });
  return html;
}
function formBadge(f){
  const map={dry:"DRY",cooked:"COOKED",recipe:"RECIPE"};
  const t=map[f.form]; return t ? ` <span class="form-badge ${f.form}">${t}</span>` : "";
}
function recipeIng(i){ const g = foodByName(i.name); return g ? `${esc(i.name)}: ${bestPortion(g, i.g)}` : `${esc(i.name)} (${i.g}g)`; }
function recipeLine(f){
  if(!f.recipe) return "";
  const ings = (f.ingredients||[]).map(recipeIng).join(" · ");
  const makes = (f.makes>1) ? ` <span class="fr-makes">makes ${f.makes}</span>` : "";
  const steps = (f.steps&&f.steps.length) ? `<ol class="fr-steps">${safeSteps(f).map(s=>`<li>${esc(s)}</li>`).join("")}</ol>` : "";
  return `<div class="fr-recipe"><b>Recipe${makes}:</b> ${ings}</div>${steps}`;
}
function foodRow(mi, ii, it){
  const f=FOOD_BY_ID[it.id]; if(!f) return "";
  const r=it.grams/100;
  const mac=`${Math.round(f.kcal*r)} cal · P${Math.round(f.protein_g*r)} C${Math.round(f.carb_g*r)} F${Math.round(f.fat_g*r)}`;
  return `<div class="food-row" data-mi="${mi}" data-ii="${ii}">
    <div class="food-name"><b>${esc(f.name)}</b>${formBadge(f)}<span class="fr-portion">${esc(householdLabel(f, it.grams))}</span><span class="fr-macros">${mac}</span>${recipeLine(f)}</div>
    <input class="grams" type="number" min="0" step="5" value="${it.grams}" aria-label="Grams of ${esc(f.name)}">
    <select class="portion" aria-label="Portion preset for ${esc(f.name)}">${portionOptions(f, it.grams)}</select>
    <div class="fr-tools">
      <button class="info" title="Verify / details">ⓘ</button>
      <button class="swap" title="Swap food">⇄</button>
      <button class="del" title="Remove">✕</button>
    </div>
  </div>`;
}
const cleanSeason = s => String(s||"").replace(/^\s*optional\s*:?\s*/i,"").trim();
const SEASON_FAT_AMT = /\b(?:\d+(?:\.\d+)?|\d\/\d|a|one|two)\s*(?:tbsp|tablespoons?|tsp|teaspoons?)\s+(?:of\s+)?(?:melted\s+)?(?:butter|ghee|(?:(?:extra[- ]virgin\s+)?(?:olive|avocado|canola|coconut|vegetable)\s+)?oil)\b/i;
function seasonText(c, meal){
  const s = c && c.season; if(!s || !SEASON_FAT_AMT.test(s)) return s;
  const t = meal && meal.dish ? TEMPLATES.find(x=>x.title===meal.dish) : null;
  return t && t.season && t.season!==s && !SEASON_FAT_AMT.test(t.season) ? t.season : s;
}
function cookTemp(meal){
  if(!meal || !meal.items) return "";
  if(meal.cook && meal.cook.noTemp) return "";
  if(meal.cook && meal.cook.reheat) return "Reheat leftovers until steaming hot all the way through, <b>165&deg;F</b>. Use a food thermometer to be sure.";
  const n = meal.items.map(it=>(FOOD_BY_ID[it.id]||{}).name||"").filter(x=>!/\bcanned\b|\bbroth\b|\bstock\b|bouillon|smoked salmon|\blox\b/i.test(x)).join(" | ").toLowerCase();
  const tips=[];
  if(/chicken|ground turkey|turkey ground|ground chicken/.test(n)) tips.push("chicken &amp; ground poultry to <b>165&deg;F</b>");
  else if(/turkey/.test(n)) tips.push("turkey to <b>165&deg;F</b>");
  const gm = ["beef","pork","lamb","veal"].filter(k => new RegExp("ground "+k+"|"+k+", ground").test(n));
  if(gm.length) tips.push("ground " + (gm.length>1 ? gm.slice(0,-1).join(", ")+" and "+gm[gm.length-1] : gm[0]) + " to <b>160&deg;F</b>");
  if(/\bbeef\b|steak|sirloin|pork chop|pork tenderloin|\blamb\b|\bpork\b/.test(n) && !/ground/.test(n)) tips.push((bansOf(state.profile).has("pork") ? "steaks &amp; chops" : "steaks, chops &amp; pork")+" to <b>145&deg;F</b>, then rest 3 min");
  const rawFish = /sushi|sashimi|crudo|tartare|ceviche/i.test(meal.dish||"");
  if(!rawFish && /salmon|tuna|\bcod\b|tilapia|trout|mackerel|halibut|haddock|pollock|snapper|sardine|\bfish\b|shrimp|scallop|mussel|crab/.test(n)) tips.push("fish &amp; seafood to <b>145&deg;F</b> (opaque and flakes easily)");
  if(/\begg/.test(n) && !/eggplant/.test(n) && !mealEatenCold(meal))
    tips.push(/egg white/.test(n) && !/egg, whole|whole egg|egg yolk|hard-boiled|scrambled|fried egg/.test(n)
      ? "egg whites until firm, and egg dishes to <b>160&deg;F</b>"
      : "eggs until the yolks and whites are firm, and egg dishes to <b>160&deg;F</b>");
  if(!tips.length) return "";
  return "Cook " + tips.join("; ") + ". Use a food thermometer to be sure.";
}
const COOK_DISCLAIMER = "Cook times are a guide. Cook to safe internal temperatures with a thermometer; times vary by your equipment and cut.";
const PREP_DISCLAIMER = "These meal-prep, storage, freezing, and reheating times are general recommendations only, not food-safety guarantees. Actual safe storage life depends on your refrigerator and freezer temperature, how fresh the ingredients were, and how the food is handled and cooled. Follow USDA and FDA food-safety guidance, keep your fridge at or below 40°F, cool food within 2 hours, and when in doubt, throw it out. You prepare, store, and reheat this food at your own discretion; OB Health and your coach are not responsible for food handled or stored in your home.";
const PREP_SCHEDULES = {
  twice: { cooks:[{day:0, days:[0,1,2]}, {day:3, days:[3,4,5,6]}],
    title:"Meal-prep playbook: cook Sunday and Wednesday",
    cookDays:"Sunday's cook covers Sunday to Tuesday, and Wednesday's covers Wednesday to Saturday. Any meal that will not keep until Saturday says so on its card: freeze that container on Wednesday and move it to the fridge Friday night." },
  "3day": { cooks:[{day:0, days:[0,1,2]}, {day:3, days:[3,4,5]}, {day:6, days:[6], fresh:true}],
    title:"Meal-prep playbook: 3-day batches (cook Sunday and Wednesday, Saturday fresh)",
    cookDays:"Sunday's cook covers Sunday to Tuesday, and Wednesday's covers Wednesday to Friday. Saturday you cook fresh, one day's meals, no batch. Nothing in this plan is eaten more than 2 days after it was cooked, so nothing needs the freezer and every container tastes close to the day you made it. This is the schedule where fish and egg dishes hold up best." },
  batch3: { cooks:[{day:0, days:[0,1,2]}],
    title:"Meal-prep playbook: one 3-day batch",
    cookDays:"One cook covers this whole plan: cook on Day 1 and it feeds you Day 1 to Day 3. The last container is eaten 2 days after it was cooked, inside the USDA 3 to 4 day window for cooked food." },
  "4day": { cooks:[{day:0, days:[0,1,2,3]}, {day:4, days:[4,5,6]}],
    title:"Meal-prep playbook: 4-day batches (cook Sunday and Thursday)",
    cookDays:"Sunday's cook covers Sunday to Wednesday, and Thursday's covers Thursday to Saturday. Your oldest container is eaten 3 days after it was cooked, inside the USDA 3 to 4 day window for cooked leftovers. Any meal that should not sit that long says so on its card: freeze that one container on the cook day and move it to the fridge the night before." },
};
const prepSchedule = P => { P = P || state.profile; return (P && P.prep && PREP_SCHEDULES[P.prepCook]) || null; };
const prepTwice = () => !!prepSchedule();
const prepTitle = () => { const S = prepSchedule();
  if(numberedDays()) return S ? dayWords(S.title) : "Meal-prep playbook: cook on Day 1";
  return S ? S.title : "Sunday meal-prep playbook"; };
const prepCookDaysText = () => { const S = prepSchedule();
  if(S && S===PREP_SCHEDULES.batch3) return S.cookDays;
  if(numberedDays()) return "Day 1 is your first cook: make it the day off before a run of shifts and count the rest from there. "
    + (S ? dayWords(S.cookDays) : "Everything in this plan is cooked on Day 1 and eaten through Day 7.");
  if(S && S===PREP_SCHEDULES["3day"]){
    const has = re => (state.week||[]).some(d=>(d.meals||[]).some(m=>(m.items||[]).some(it=>{ const f=FOOD_BY_ID[it.id]; return f && re(f); })));
    const fish = has(f=>f.cat==="Seafood"), eggs = has(f=>/^egg/i.test(f.name));
    const holds = fish && eggs ? "fish and egg dishes" : fish ? "fish" : eggs ? "egg dishes" : "";
    return S.cookDays.replace(" This is the schedule where fish and egg dishes hold up best.", holds ? ` This is the schedule where ${holds} hold up best.` : "")
      + " If a cook-day morning is rushed, cook the evening before: the last container is then 3 days old, still inside the USDA 3 to 4 day window for cooked food.";
  }
  return S ? S.cookDays : ""; };
const prepCookOfDay = (S, di) => S ? S.cooks.find(c => c.days.indexOf(di) >= 0) || null : null;
function prepDayOfMeal(meal){
  const W = state.week || [];
  for(let di=0; di<W.length; di++) if((W[di].meals||[]).indexOf(meal) >= 0) return di;
  if(meal && meal.dish) for(let di=0; di<W.length; di++) if((W[di].meals||[]).some(m=>m.dish===meal.dish)) return di;
  return -1;
}
const STORAGE_MAP = {
  poultry:   {fridge:3, freezer:4, freeze:true,  label:"cooked chicken/turkey"},
  redmeat:   {fridge:3, freezer:2, freeze:true,  label:"cooked beef/pork"},
  groundmeat:{fridge:3, freezer:2, freeze:true,  label:"cooked ground meat"},
  fish:      {fridge:2, freezer:2, freeze:true,  label:"cooked fish/shrimp", note:"safe 3 to 4 days, best within 2"},
  fishsalad: {fridge:3, freezer:0, freeze:false, label:"canned-fish salad"},
  hbegg:     {fridge:7, freezer:0, freeze:false, label:"hard-boiled eggs"},
  eggdish:   {fridge:3, freezer:2, freeze:true,  label:"baked egg dish (bites, frittata, burritos)"},
  eggsoft:   {fridge:3, freezer:0, freeze:false, label:"deviled eggs/egg salad"},
  tofu:      {fridge:3, freezer:3, freeze:true,  label:"cooked tofu/tempeh/seitan"},
  grain:     {fridge:4, freezer:3, freeze:true,  label:"cooked grains"},
  pasta:     {fridge:3, freezer:1, freeze:true,  label:"cooked pasta"},
  beans:     {fridge:3, freezer:3, freeze:true,  label:"cooked beans/lentils"},
  potato:    {fridge:3, freezer:1, freeze:true,  label:"cooked potato"},
  rveg:      {fridge:3, freezer:1, freeze:true,  label:"cooked vegetables or fruit"},
  rawveg:    {fridge:3, freezer:0, freeze:false, label:"cut raw vegetables"},
  fruit:     {fridge:3, freezer:0, freeze:false, label:"cut fruit"},
  dairy:     {fridge:7, freezer:0, freeze:false, label:"yogurt/cottage cheese"},
  jar:       {fridge:3, freezer:0, freeze:false, label:"overnight oats/chia jars"},
  cheese:    {fridge:21, freezer:3, freeze:true, label:"cheese/butter"},
  baked:     {fridge:4, freezer:2, freeze:true,  label:"pancakes/muffins/baked oats"},
  dip:       {fridge:5, freezer:0, freeze:false, label:"hummus/dips"},
};
const PREP_GUIDE = window.OB_PREP_GUIDE || {};
function refBannedRe(P){
  const kw = [];
  ALLERGENS.forEach(a=>{ if(P && P.allergens && P.allergens[a.key]) kw.push(...a.kw); });
  (P && P.cantHave || []).forEach(x=>{ const t=String(x||"").trim(); if(t.length>2) kw.push(t); });
  const bans = bansOf(P), typed = (P && P.cantHave || []).filter(Boolean);
  if(!kw.length && !bans.size) return null;
  const re = kw.length ? new RegExp("\\b("+kw.map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")+")e?s?\\b","i") : null;
  return { test: x => !!(re && re.test(x)) || textBanned(x, bans) || typed.some(c=>avoidText(x, c, true)) };
}
function safeSauce(s, P, ban){
  const b = bansOf(P); if(!ban && !b.size) return s;
  const off = x => (ban && ban.test(x)) || textBanned(x, b);
  const ingredients = (s.ingredients||[]).map(i=>Object.assign({}, i, { item:swapWords(String(i.item||""), b) }));
  if(off(s.name||"") || ingredients.some(i=>off(i.item))) return null;
  return Object.assign({}, s, { ingredients, method:safeWords(s.method, P), flavor_why:safeWords(s.flavor_why, P, true), meal_prep_note:safeWords(s.meal_prep_note, P), calories_note:safeWords(s.calories_note, P, true) });
}
function safeGuide(G, P){
  const ban = refBannedRe(P); if(!ban) return G; const b = bansOf(P);
  const lines = a => (a||[]).map(x=>safeWords(x, P)).filter(Boolean), rows = (a, k) => (a||[]).map(x=>Object.assign({}, x, { [k]:swapWords(String(x[k]||""), b) })).filter(x=>!ban.test(x[k]));
  const only = (a, k, t) => rows(a, k).map(x=>Object.assign({}, x, { [t]:cutBanned(x[t]||"", y=>textBanned(y, b)) }));
  return Object.assign({}, G, { equipment:lines(G.equipment), before_you_start:lines(G.before_you_start), storage:only(G.storage, "food", "tip"),
    reheating:only(G.reheating, "food", "how"), troubleshooting:only(G.troubleshooting, "problem", "fix"), labeling:b.has("meat") ? String(G.labeling||"").replace("Chicken + Rice", "Beans + Rice") : G.labeling, timeline:(G.timeline||[]).map(x=>Object.assign({}, x, { step:safeWords(x.step, P) })).filter(x=>x.step), keep_it_tasty:lines(G.keep_it_tasty), freezing:lines(G.freezing) });
}
function refStripList(text, re){
  if(!re || !text) return text||"";
  const kept = String(text).split(/,\s*/).filter(x=>!re.test(x));
  return kept.join(", ");
}
const PREP_TIMELINE_NO_OVEN = [
  {when:"0:00", step:"Fill the large pot with water, add a big pinch of salt, and set it on high heat for your rice or grains. Preheat the air fryer to 380F if yours needs it."},
  {when:"0:05", step:"Wash and chop the vegetables on the VEG board, and keep them away from the raw meat."},
  {when:"0:10", step:"On the RAW-MEAT board, trim and pat the chicken dry, then rub it with a little oil and the seasoning. Wash your hands and the meat board with hot soapy water right now."},
  {when:"0:12", step:"Cook the rice or grains by the package, lid on, with a timer set."},
  {when:"0:15", step:"Air-fry the chicken in one layer with space between the pieces, about 16 to 22 minutes, flipping halfway. Cook it in two rounds if it does not all fit."},
  {when:"0:15", step:"At the same time, heat the 12 inch skillet on medium-high for any ground beef or steak: break ground meat up and cook it until no pink remains and it reads 160F; sear steak and check it with the thermometer."},
  {when:"0:32", step:"Check the chicken with the thermometer in the thickest part: it must read 165F. If it is under, give it 3 to 5 more minutes and check again."},
  {when:"0:35", step:"Steam or saute the vegetables in the skillet 4 to 6 minutes, until just tender with a little bite left."},
  {when:"0:40", step:"Move everything into clean bowls to cool, spread out, not stacked, so the heat escapes fast. Rice and grains go in the fridge within 1 hour."},
  {when:"0:55", step:"Portion into containers by the Pack each container amounts on each meal card, lid them, label the date, and put them in the fridge."}
];
function prepGuideFor(P){
  const G0 = prepGuideKitchen(P);
  if(!numberedDays(P)) return G0;
  const walk = v => typeof v==="string" ? dayWords(v, P) : Array.isArray(v) ? v.map(walk)
    : (v && typeof v==="object") ? Object.fromEntries(Object.entries(v).map(([k,x])=>[k, walk(x)])) : v;
  return walk(G0);
}
function prepGuideKitchen(P){
  const G = PREP_GUIDE || {};
  if(!P || !P.noOven) return G;
  const noOven = x => !/oven|sheet pan|parchment/i.test(String(x));
  const equipment = (G.equipment||[]).filter(noOven).concat(["A kitchen timer (your phone works)"])
    .concat(P.airFryer ? ["Your air fryer, for any recipe or swap that uses it"] : []);
  return Object.assign({}, G, { equipment, before_you_start:(G.before_you_start||[]).filter(noOven), timeline:PREP_TIMELINE_NO_OVEN });
}
function prepGuideHTML(){
  const G = safeGuide(prepGuideFor(state.profile), state.profile);
  const sub = (t,inner) => inner ? `<div style="margin:.7em 0 .3em"><div style="font-weight:700;color:#2f6b34">${t}</div>${inner}</div>` : "";
  const ul = (arr,sty="") => (arr&&arr.length) ? `<ul style="margin:.2em 0;padding-left:20px${sty}">${arr.map(s=>`<li>${esc(s)}</li>`).join("")}</ul>` : "";
  const box="background:#eef6ee;border:1px solid #cfe6cf;border-radius:10px;padding:12px 14px;margin:0 0 14px;font-size:13px;line-height:1.5;color:#234";
  const tdL="padding:3px 8px 3px 0;vertical-align:top", tdR="padding:3px 0;vertical-align:top";
  const timeline = (G.timeline&&G.timeline.length)
    ? `<table style="border-collapse:collapse;margin:.2em 0">${G.timeline.map(t=>`<tr><td style="${tdL};font-weight:700;color:#2f6b34;white-space:nowrap">${esc(t.when)}</td><td style="${tdR}">${esc(t.step)}</td></tr>`).join("")}</table>` : "";
  const banRef = refBannedRe(state.profile);
  const storage = (G.storage&&G.storage.length)
    ? `<table style="border-collapse:collapse;margin:.2em 0;font-size:12.5px"><thead><tr style="color:#666"><td style="${tdL}"><b>Food</b></td><td style="${tdL}"><b>Fridge</b></td><td style="${tdL}"><b>Freezer</b></td><td style="${tdR}"><b>Tip</b></td></tr></thead><tbody>${G.storage.filter(s=>!banRef||!banRef.test(s.food||"")).map(s=>`<tr><td style="${tdL}">${esc(s.food)}</td><td style="${tdL};white-space:nowrap">${esc(s.fridge||"")}</td><td style="${tdL};white-space:nowrap">${esc(s.freezer||"-")}</td><td style="${tdR}">${esc(s.tip||"")}</td></tr>`).join("")}</tbody></table>` : "";
  const reheat = (G.reheating&&G.reheating.length)
    ? `<ul style="margin:.2em 0;padding-left:20px">${G.reheating.map(r=>`<li><b>${esc(r.food)}:</b> ${esc(r.how)}</li>`).join("")}</ul>` : "";
  const trouble = (G.troubleshooting&&G.troubleshooting.length)
    ? `<ul style="margin:.2em 0;padding-left:20px">${G.troubleshooting.map(t=>`<li><b>${esc(t.problem)}:</b> ${esc(t.fix)}</li>`).join("")}</ul>` : "";
  const disc = `<div style="margin:8px 0;padding:8px 10px;background:#fff7e6;border:1px solid #f0d9a8;border-radius:8px;font-size:11.5px;color:#6b5310;line-height:1.45"><b>Please read, recommendations only:</b> ${esc(PREP_DISCLAIMER)}</div>`;
  return `<details class="prep-guide" style="${box}"><summary style="cursor:pointer;font-weight:700;color:#2f6b34;font-size:14px">${esc(prepTitle())} (open for the full step-by-step)</summary>
    <div style="margin-top:8px">
      ${disc}
      ${(prepTwice() || numberedDays())?`<p style="margin:.2em 0"><b>Your cook days:</b> ${esc(prepCookDaysText())}</p>`:""}
      ${sub("What you need", ul(G.equipment))}
      ${G.containers?sub("Containers", `<p style="margin:.2em 0">${esc(G.containers)}</p>`):""}
      ${sub("Before you start", ul(G.before_you_start))}
      ${sub(prepTwice() ? "Each cook day, step by step (overlap everything, ~90 min)" : numberedDays() ? "The cook-day timeline (overlap everything, ~90 min)" : "The Sunday timeline (overlap everything, ~90 min)", timeline)}
      ${sub("Cool it down safely (do not skip)", ul(G.cooling))}
      ${G.labeling?sub("Label every container", `<p style="margin:.2em 0">${esc(G.labeling)}</p>`):""}
      ${sub("How long each food keeps", storage)}
      ${sub("Reheating without ruining it", reheat)}
      ${sub("Keeping it tasty", ul(G.keep_it_tasty))}
      ${sub("Troubleshooting", trouble)}
      ${sub("Freezing & thawing right", ul(G.freezing))}
    </div></details>`;
}
const SAUCE_CATS = [["spice-blend","Dry spice blends & rubs"],["marinade","Marinades"],["vinaigrette","Vinaigrettes"],["creamy","Creamy Greek-yogurt dressings"],["asian","Asian sauces"],["latin","Latin & Southwest"],["mediterranean","Mediterranean & Middle-Eastern"],["finisher","Finishers & flavor boosters"]];
function sauceLibraryHTML(){
  const banS = refBannedRe(state.profile), S = (window.OB_SAUCES || []).map(x=>safeSauce(x, state.profile, banS)).filter(Boolean); if(!S.length) return "";
  const by = {}; S.forEach(s=>{ (by[s.category]=by[s.category]||[]).push(s); });
  const groups = SAUCE_CATS.filter(([k])=>by[k]).map(([k,label])=>{
    const items = by[k].map(s=>{
      const ings = (s.ingredients||[]).map(i=>`${esc(i.amount)} ${esc(i.item)}`).join(", ");
      const meta = [s.fridge_days?`keeps ${s.fridge_days}d`:"", s.calories_note?esc(s.calories_note):""].filter(Boolean).join(" · ");
      return `<div style="margin:.5em 0;padding:.4em .6em;background:#fff;border:1px solid #eee;border-radius:8px">
        <div><b>${esc(s.name)}</b>${meta?` <span style="color:#777;font-size:12px">${meta}</span>`:""}</div>
        <div style="font-size:12.5px">${ings}.${s.method?` ${esc(s.method)}`:""}</div>
        ${(()=>{ const bp=refBannedRe(state.profile), pw=refStripList(s.pairs_with, bp); return pw?`<div style="font-size:12.5px;color:#356"><b>Pairs:</b> ${esc(pw)}</div>`:""; })()}
        ${s.flavor_why?`<div style="font-size:12px;color:#666"><i>Why it works: ${esc(s.flavor_why)}</i></div>`:""}
        ${s.meal_prep_note?`<div style="font-size:12px;color:#666">${esc(s.meal_prep_note)}</div>`:""}</div>`;
    }).join("");
    return `<div style="margin:.6em 0"><div style="font-weight:700;color:#2f6b34;margin:.3em 0">${esc(label)}</div>${items}</div>`;
  }).join("");
  const box="background:#fbf4ea;border:1px solid #ecd9bd;border-radius:10px;padding:12px 14px;margin:0 0 14px;font-size:13px;line-height:1.5;color:#332";
  return `<details class="sauce-lib" style="${box}"><summary style="cursor:pointer;font-weight:700;color:#9a6a1c">Sauces, dressings &amp; seasonings (make it taste unreal): ${S.length} options</summary><div style="margin-top:8px">${groups}</div></details>`;
}
function foodStorageCat(f, ctx){
  if(!f) return null; const n=(f.name||"").toLowerCase(); const c=f.cat; ctx = ctx || {};
  if(isProteinPowder(f)) return null;
  if(/\bbroth\b|\bstock\b|bouillon/.test(n)) return null;
  if(/\begg/.test(n) && !/eggplant/.test(n)){
    if(ctx.deviled) return "eggsoft";
    if(/hard.?boiled/.test(n) || ctx.boiled) return "hbegg";
    return "eggdish";
  }
  if(/tofu|tempeh|seitan|\btvp\b|textured (soy|vegetable)/.test(n)) return "tofu";
  if(/ground (beef|pork|chicken|turkey|lamb)|beef, ground|turkey, ground|chicken, ground|pork, ground/.test(n)) return "groundmeat";
  if(/chicken|turkey|duck/.test(n)) return "poultry";
  if(/beef|steak|sirloin|pork|lamb|bison|ham\b/.test(n)) return "redmeat";
  if(c==="Seafood" || /salmon|tuna|cod|tilapia|trout|shrimp|scallop|crab|sardine|mackerel|halibut|haddock|pollock|snapper|mussel|oyster/.test(n))
    return (ctx.cold && /canned|in water|in oil|sardine|smoked/.test(n)) ? "fishsalad" : "fish";
  if(c==="Vegetables") return /potato/.test(n) ? "potato" : ctx.cold ? "rawveg" : "rveg";
  if(c==="Fruits") return ctx.cold ? "fruit" : "rveg";
  if(/pasta|noodle/.test(n)) return "pasta";
  if(/potato/.test(n)) return "potato";
  if(/hummus|bean dip|tzatziki|guacamole|baba ghan/.test(n)) return "dip";
  if(c==="Legumes" || /beans|lentil|chickpea|edamame|\bpeas\b/.test(n)) return "beans";
  if(c==="Grains & Starches" || /quinoa|\brice\b|\boats\b|barley|bulgur|couscous|granola|bread/.test(n)) return "grain";
  if(c==="Eggs & Dairy" && /cheese|butter|parmesan|feta|mozzarella|cheddar|ghee/.test(n) && !/cottage|cream cheese|ricotta|buttermilk/.test(n)) return "cheese";
  if(c==="Eggs & Dairy") return "dairy";
  return null;
}
const PREP_SEPARATE = /chobani|avocado(?!\s*oil)|dressing|ranch|vinaigrette|salsa|guacamole|hot sauce|sriracha|lettuce, raw|spinach, raw|arugula|spring mix|romaine|nuts|almonds|walnuts|pecans|cashews|granola|croutons|(?<!chocolate )chips|crackers|berries|banana/i;
const EGG_BAKE = /egg muffin cups?|egg cups?|egg(?:[- ]white)? bites|frittata|egg bake|breakfast bake|quiche|strata|omelet/i;
const stepKeptApart = text => { const out = [];
  String(text||"").replace(/keep (?:the |your )?([^.;:]+?) (?:in separate|separate)\b/gi, (m, list) => {
    list.split(/,|\band\b/).map(x=>x.trim().toLowerCase().split(/\s+/).pop()).filter(Boolean)
      .forEach(w => out.push(/ss$/.test(w) ? w : w.replace(/s$/, "")));
    return m; });
  return out; };
const keptApart = (f, kept) => !!(kept && kept.length && f.cat!=="Fats & Oils" && kept.some(w => w.length>=3 && f.name.toLowerCase().includes(w)));
const stepCookedIn = text => String(text||"").split(/(?<=[.!?;])\s+|\n/)
  .filter(x => /\b(simmer|boil|braise|into the pot|to the pot|in the pot)\b/i.test(x) && !/\b(keep|top|garnish|serving|when you eat|after reheating)\b/i.test(x))
  .join(" ").toLowerCase();
const cookedInPot = (f, cooked) => !!cooked && /salsa|hot sauce|sriracha/i.test(f.name) && cooked.includes(f.name.split(",")[0].toLowerCase().replace(/\s*\(.*\)/,"").trim());
const prepSeparate = (f, dish, kept, cooked) => !!(f && f.name && !cookedInPot(f, cooked) && ((PREP_SEPARATE.test(f.name) && !(/spinach|kale/i.test(f.name) && EGG_BAKE.test(dish||""))) || keptApart(f, kept)));
const BAKED_DISH = /pancake|waffle|muffin(?!\s*cups?)|baked oat|oat cups?|\bbars?\b|loaf|banana bread|blondie|brownie|cookie/i;
const SAUCE_DAIRY = /yogurt|sour cream|skyr|kefir|tzatziki/i;
const JAR_DISH = /overnight|chia|bircher|parfait|\bjars?\b|muesli/i;
const BOILED_EGG = /(hard|soft).?boil|boiled eggs?|boil (the |your )?eggs?|jammy/i;
const DEVILED = /deviled|egg salad|scramble(?!.*(burrito|wrap))/i;
function dishStorageCtx(dish, text, cold){
  const t = (dish||"") + " " + (text||"");
  return { dish:dish||"", kept:stepKeptApart(text), cookedIn:stepCookedIn(text), cold:!!cold, boiled:BOILED_EGG.test(t), deviled:DEVILED.test(dish||""), jar:!!cold && JAR_DISH.test(dish||""), baked:BAKED_DISH.test(dish||"") };
}
const BRAND_CASE = {"carbe diem":"Carbe Diem", "dave's killer":"Dave's Killer", "bitchin'":"Bitchin'", "pbfit":"PBfit", "david":"DAVID", "premier":"Premier", "ezekiel":"Ezekiel"};
const lowerFoodName = n => String(n).toLowerCase().replace(/\b(greek|chobani|yasso|fairlife|italian|parmesan|dijon|cajun|mission|tillamook|royo|sealtest)\b/g, w => w.charAt(0).toUpperCase()+w.slice(1))
  .replace(/\bcarbe diem\b|\bdave's killer\b|\bbitchin'|\bpbfit\b|\bdavid\b|\bpremier\b|\bezekiel\b/g, w => BRAND_CASE[w] || w);
function storageOfFoods(foods, ctx){
  ctx = ctx || {};
  const cats = foods.map(f=>foodStorageCat(f, ctx));
  const cookedProt = cats.some(c=>/^(poultry|redmeat|groundmeat|fish|tofu)$/.test(c||""));
  let fridge=99, freezeAll=true, freezeMonths=99; const used=new Set(), sep=new Set();
  foods.forEach((f,i)=>{
    if(prepSeparate(f, ctx.dish, ctx.kept, ctx.cookedIn)){ sep.add(lowerFoodName(f.name.split(",")[0])); return; }
    let cat = cats[i]; if(!cat) return;
    if(/^egg/.test(cat) && cat!=="hbegg" && ctx.baked) cat = "baked";
    if(cat==="dairy" && cookedProt && SAUCE_DAIRY.test(f.name)){ sep.add(lowerFoodName(f.name.split(",")[0])); return; }
    const st=STORAGE_MAP[cat]; used.add(cat);
    fridge=Math.min(fridge,st.fridge); if(!st.freeze) freezeAll=false; if(st.freeze) freezeMonths=Math.min(freezeMonths,st.freezer);
  });
  if(ctx.jar){ const j=STORAGE_MAP.jar; used.add("jar"); fridge=Math.min(fridge,j.fridge); freezeAll=false; }
  return { fridgeDays: fridge===99 ? 3 : fridge, freezeOk:freezeAll, freezeMonths: freezeMonths===99 ? 2 : freezeMonths, separate:[...sep], cats:[...used],
           fishNote: used.has("fish") && fridge===STORAGE_MAP.fish.fridge };
}
function mealStorage(meal){
  const foods = (meal.items||[]).map(it=>FOOD_BY_ID[it.id]).filter(Boolean);
  const c = meal.cook || {};
  return storageOfFoods(foods, dishStorageCtx(meal.dish, (c.method||"")+" "+(c.prepMethod||""), mealEatenCold(meal)));
}
const prepOverFridge = (batchDays, fridgeDays) => Math.max(0, (batchDays - 1) - fridgeDays);
const _tplKeepCache = new Map();
function tplKeep(t, pool){
  const key = t.id + "|" + pool.length;
  if(_tplKeepCache.has(key)) return _tplKeepCache.get(key);
  const foods = [];
  [t.reP, t.reC, t.reProd, t.reF].forEach(re=>{ const f = reHits(re, pool)[0]; if(f) foods.push(f); });
  if(t.eggBase) foods.push({ name:"Egg, whole", cat:"Eggs & Dairy" });
  (t.reExtra||[]).forEach(x=>{ const f = pool.find(ff=>x.re.test(normName(ff))); if(f) foods.push(f); });
  const text = (t.method||"")+" "+(t.prepMethod||"");
  const cold = COLD_DISH.test(t.title||"") || (!!text.trim() && !HEAT_STEP.test(text));
  const st = storageOfFoods(foods, dishStorageCtx(t.title, text, cold));
  const out = { fridge: st.fridgeDays, freeze: st.freezeOk };
  _tplKeepCache.set(key, out);
  return out;
}
const BATCH_GOOD = /\b(stew|chili|curry|braise[d]?|tikka|masala|korma|dal|dahl|chana|tagine|bolognese|ragu|marinara|meatball|meatloaf|pulled|shredded|carnitas|barbacoa|enchilada|casserole|bake|soup|gumbo|jambalaya|teriyaki|adobo|picadillo|burrito bowl|taco (skillet|meat)|sloppy|overnight|chia pudding|egg roll in a bowl|stroganoff|goulash|shakshuka|lasagna|ziti|sauce[d]?|glazed|marinated|jerk|satay|peanut)\b/i;
const BATCH_WEAK = /\b(crispy|crusted|breaded|fried|nuggets|tempura|seared|poached|steamed|sushi|poke|ceviche|salad|toast|sandwich|wrap|pita|tacos?|avocado|fresh)\b/i;
function tplBatchCost(t, pool, batchDays){
  const k = tplKeep(t, pool);
  let cost = prepOverFridge(batchDays, k.fridge) > 0 ? 0.6 : 0;
  const q = (typeof t.batchQ === "number") ? t.batchQ
    : 1.5 + (BATCH_GOOD.test(t.title) ? 1 : 0) - (BATCH_WEAK.test(t.title) ? 1 : 0);
  cost += (3 - Math.max(0, Math.min(3, q))) * 0.25 * (batchDays >= 4 ? 1.5 : 1);
  return cost;
}
function prepBatchCount(dish, meal){
  if(!dish) return 1;
  const S = prepSchedule(), W = state.week || [];
  if(S && meal){
    const c = prepCookOfDay(S, prepDayOfMeal(meal));
    if(c) return c.days.reduce((n,di)=>n + (((W[di]||{}).meals||[]).some(m=>m.dish===dish)?1:0), 0) || 1;
  }
  return W.reduce((n,d)=>n + ((d.meals||[]).some(m=>m.dish===dish)?1:0), 0) || 1;
}
const batchLabel = (meal, makes) => {
  if(!makes) return "";
  const n = prepBatchCount(meal && meal.dish, meal);
  if(n===makes) return ` (makes ${makes} servings)`;
  return ` (written for ${makes} servings, scaled here to ${n})`;
};
const isFreshRecipeMeal = m => !!m && !m.dish && (m.items||[]).length>0 && m.items.every(it=>{ const f=FOOD_BY_ID[it.id]; return f && f.recipe; });
const containersLine = (txt, days) => {
  const batchMeals = ds => (ds||[]).reduce((a,d)=>a+((d&&d.meals)||[]).filter(m=>m.dish && !m.fresh && !m.open && !isReadyMeal(m) && m.cook && (m.cook.prepMethod||m.cook.method)).length, 0);
  const S = prepSchedule(), cooks = S ? S.cooks.filter(c=>!c.fresh) : [];
  const n = cooks.length ? Math.max(...cooks.map(c=>batchMeals(c.days.map(i=>(state.week||[])[i])))) : batchMeals(days);
  return n && n < 8 ? String(txt).replace(/^Buy 10 to 12 single-meal containers/, `Buy ${n} to ${n+2} single-meal containers`) : txt; };
const isReadyMeal = m => !!m && (m.items||[]).length>0 && m.items.every(it=>{ const f=FOOD_BY_ID[it.id];
  return f && f.brands && (f.portions||[]).some(p=>/^1 (bar|bottle|shake|can|pouch)\b/i.test(p.label)); });
function cookDayRunSheet(days){
  const S = prepSchedule(), W = state.week || [];
  const cooks = S ? S.cooks.filter(c=>!c.fresh) : [{ day:0, days:W.map((_,i)=>i), week:true }];
  const NOT_COOKING = /\b(within|fridge|refrigerat\w*|freez\w*|frozen|cool\w*|rest(?!\s+of\b)\w*|chill\w*|stand|soak\w*|thaw\w*|reheat\w*|microwave|storage|overnight|marinat\w*|ice water)\b/i;
  const BARE_TIME = /^\s*(?:about|roughly|another|for)?\s*\d+(?:\.\d+)?(?:\s*(?:to|-)\s*\d+(?:\.\d+)?)?\s*(?:hours?|hrs?|minutes?|mins?)\s*[.,;!?]?\s*$/i;
  const cookText = txt => { let dropped = false;
    return String(txt).replace(/\((?:or\b|[^)]*\b(?:slow cooker|pressure cooker|instant pot)\b)[^)]*\)/gi, " ").split(/(?<=[.!?;,])\s+|\n|\s+then\s+/)
      .filter(x => { if(BARE_TIME.test(x)) return !dropped; dropped = /^\s*or\b/i.test(x) || NOT_COOKING.test(x); return !dropped; }).join(" "); };;
  const minutesOf = txt => { let max = 0;
    cookText(txt).replace(/(\d+(?:\.\d+)?)(?:\s*(?:to|-)\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|minutes?|mins?)\b/gi, (m, a, b, u) => { const v = (+(b||a)) * (/^h/i.test(u) ? 60 : 1); if(v > max) max = v; return m; });
    return max; };
  const tempsOf = txt => { const out = []; cookText(txt).replace(/\b([34]\d{2})\s*°?F\b/g, (m, t) => { if(!out.includes(+t)) out.push(+t); return m; }); return out; };
  const timeTxt = mins => !mins ? "" : mins >= 60 ? `${fmtQty(mins/60)} hour${mins >= 90 ? "s" : ""}` : `${mins} minutes`;
  const sections = cooks.map(c => {
    const seen = new Set(), items = [];
    c.days.forEach(di => ((W[di]||{}).meals||[]).forEach(m => {
      const steps = m.cook && (m.cook.prepMethod || m.cook.method);
      if(!m.dish || !steps || m.fresh || isReadyMeal(m) || seen.has(m.dish)) return; seen.add(m.dish);
      const n = prepBatchCount(m.dish, m), txt = planSteps(steps, m, n);
      const cold = mealEatenCold(m) || !HEAT_STEP.test(txt);
      const ct = cookText(txt);
      const slow = /slow cooker|pressure cooker|braise|dutch oven/i.test(ct);
      const oven = /\b(oven|roast|roasts|bake|bakes|baked|baking)\b/i.test(ct);
      const temps = oven ? tempsOf(txt) : [];
      const ovenMins = oven ? minutesOf(cookText(txt).split(/(?<=[.;])\s+/).filter(x=>/\b(oven|roast|roasts|bake|bakes|baked|baking)\b/i.test(x)).join(" ")) : 0;
      items.push({ dish:dishTitle(m), n, mins:minutesOf(txt), ovenMins, temp:temps.length ? Math.max(...temps) : 0, temps, cold, slow, oven });
    }));
    if(!items.length) return "";
    const rank = x => x.cold ? 3 : x.slow ? 0 : x.oven ? 1 : 2;
    items.sort((a,b) => rank(a)-rank(b) || b.temp-a.temp || b.mins-a.mins);
    const ovens = items.filter(x=>x.oven && !x.slow && x.temp);
    let firstOven = true, firstStove = true, firstTemp = 0, firstOvenMins = 0, shared = 0;
    const anyOven = items.some(x=>x.oven || x.slow);
    const sameHeat = x => firstOvenMins && x.ovenMins && x.ovenMins <= firstOvenMins - 5
      ? `It shares the heat with the first: put it in on the other rack when the first has about ${x.ovenMins} minutes left, so both come out together.`
      : "It shares the heat with the first: get it in at the same time, on the other rack.";
    const lines = items.map(x => {
      const t = timeTxt(x.mins), long = t ? ` Its longest step is ${t}.` : "";
      const serv = ` (${x.n} serving${x.n>1?"s":""})`;
      if(x.cold) return `<b>${esc(x.dish)}</b>${serv}: no cooking. Make it last, once the hot food is cooling, so it stays cold.`;
      if(x.slow) return `<b>${esc(x.dish)}</b>${serv}: start it first.${long} In a slow cooker or pressure cooker it leaves the oven and the stove free for the rest.`;
      if(x.oven){ const same = !firstOven && x.temps.length && x.temps[0] === firstTemp && !shared++;
        const line = `<b>${esc(x.dish)}</b>${serv}: the oven${x.temps.length?` at ${x.temps.map(t=>t+"F").join(", then ")}`:""}.${long} ${firstOven ? "Get it in first and prep the next dish while it cooks." : same ? sameHeat(x) : "Get it in as soon as the oven is free."}`;
        if(firstOven){ firstTemp = x.temps[0]; firstOvenMins = x.ovenMins; } firstOven = false; return line; }
      const when = anyOven ? "Do it while the oven is busy." : firstStove ? "Start it first." : "Start it once the first pot is on.";
      firstStove = false;
      return `<b>${esc(x.dish)}</b>${serv}: the stove.${long} ${when}`;
    });
    const head = c.week ? (numberedDays() ? "Day 1 cook, in order" : "Your cook day, in order") : `${dayLabel(c.day)} cook, in order`;
    const allT = [...new Set(ovens.flatMap(x=>x.temps))].sort((a,b)=>b-a);
    const downOnly = ovens.every(x=>x.temps.every((t,i)=>!i || t < x.temps[i-1]));
    const ovenNote = allT.length < 2 || ovens.length < 2 ? "" : downOnly
      ? `<li>The oven is shared: run it hottest to coolest, ${allT.map(t=>`${t}F for ${joinNames(ovens.filter(x=>x.temps.includes(t)).map(x=>esc(x.dish)))}`).join(", then ")}.</li>`
      : `<li>The oven is shared: ${joinNames(ovens.filter((x,i,a)=>a.findIndex(y=>y.temp===x.temp)===i).map(x=>`${esc(x.dish)} wants ${x.temp}F`))}. Run the hottest first and drop the heat for the next.</li>`;
    return `<p style="margin:.4em 0 .1em"><b>${head}:</b></p><ol style="margin:.2em 0;padding-left:18px"><li>${items.length>2 ? `Read all ${items.length} recipes` : items.length===2 ? "Read both recipes" : "Read the recipe"} before you start, and set everything out: the pans, the containers, every ingredient.</li>${lines.map(l=>`<li>${l}</li>`).join("")}${ovenNote}<li>Cool everything with the lids off until it stops steaming, pack it, write the date on each container, and get it in the fridge within 2 hours (1 hour for rice and cooked grains).</li></ol>`;
  }).filter(Boolean).join("");
  return sections;
}
function prepPackHTML(meal){
  if(!meal || meal.fresh || !(meal.items||[]).length || isFreshRecipeMeal(meal) || isReadyMeal(meal)) return "";
  const batch = prepBatchCount(meal.dish, meal);
  const S = prepSchedule(), ck = S && prepCookOfDay(S, prepDayOfMeal(meal));
  const items = meal.items.map(it=>({f:FOOD_BY_ID[it.id], g:it.grams})).filter(x=>x.f && x.g>0);
  if(!items.length) return "";
  const shortName = f => f.name.split(",")[0].replace(/\s*\(.*\)/,"").trim();
  const kept = stepKeptApart(meal.cook && meal.cook.prepMethod), cookedIn = stepCookedIn(meal.cook && meal.cook.prepMethod);
  const fresh = items.filter(x=>prepSeparate(x.f, meal.dish, kept, cookedIn));
  const cooked = items.filter(x=>!prepSeparate(x.f, meal.dish, kept, cookedIn));
  const per = items.map(x=>`${esc(shortName(x.f))} <b>${bestPortion(x.f, x.g)}</b>`).join(", ");
  const startWith = x => { const g = Math.round(x.g*batch), form = (x.f.name.match(/\b(cooked|baked|grilled|roasted|boiled|broiled|steamed)\b/i)||[])[1];
    if(!form) return "";
    const b = purchaseAmount(x.f, g); if(!b || !b.form || b.form==="cooked" || Math.abs(b.grams-g) < 5) return ` ${form.toLowerCase()}`;
    const r = Math.ceil(b.grams/5 - 0.02)*5, amt = r>=200 ? (Math.round(r/45.4)/10)+" lb ("+r+"g)" : r+"g";
    if(x.f.cat==="Legumes" && b.form==="dry") return /kidney/i.test(x.f.name) ? ` ${form.toLowerCase()} (canned and drained)` : ` ${form.toLowerCase()} (canned and drained, or from about ${amt} dry)`;
    return ` ${form.toLowerCase()}, from about ${amt} ${b.form}`; };
  const batchTot = cooked.map(x=>`${esc(shortName(x.f))} ${bestPortion(x.f, Math.round(x.g*batch))}${startWith(x)}`).join("; ");
  let s = `<div><b>Pack each container (1 serving):</b> ${per}.</div>`;
  if(batch>1) s += `<div><b>${mealEatenCold(meal)?"Make":"Cook"} ${batch}x ${ck?`on ${dayLabel(ck.day)}`:prepTwice()?"on its cook day":"for the week"}:</b> ${batchTot}${fresh.length?`. Add fresh at serving: ${fresh.map(x=>esc(shortName(x.f))).join(", ")}`:""}.</div>`;
  return s;
}
function mealPrepNote(meal){
  if(!state.profile || !state.profile.prep || !meal || !(meal.items||[]).length || isFreshRecipeMeal(meal) || isReadyMeal(meal)) return "";
  if(/^coffee$/i.test(meal.name||"")) return "";
  const S = prepSchedule(), di = prepDayOfMeal(meal), ck = S && prepCookOfDay(S, di);
  if(ck && ck.fresh)
    return `<b>${mealEatenCold(meal)?"Make":"Cook"} this fresh on ${dayLabel(di>=0?di:6)}</b>, no batch.`;
  if(meal.fresh) return `<b>${mealEatenCold(meal)?"Make":"Cook"} this fresh each time</b>, no batch.`;
  const batch=prepBatchCount(meal.dish, meal), st=mealStorage(meal), cold=mealEatenCold(meal);
  const over = prepOverFridge(batch, st.fridgeDays), verb = cold ? "Make" : "Batch-cook";
  const keeps = `Keeps <b>${st.fridgeDays} day${st.fridgeDays>1?"s":""} after ${cold?"you make it":"cooking"}</b> in the fridge${st.fishNote?` (cooked fish is ${STORAGE_MAP.fish.note})`:""}`;
  let s;
  if(ck){
    const first = dayLabel(ck.days[0]), last = dayLabel(ck.days[ck.days.length-1]);
    s = `<b>${verb} ${batch} serving${batch>1?"s":""} on ${dayLabel(ck.day)}</b>${batch>1?` (one a day, ${first} to ${last})`:""}. ${keeps}`;
  } else {
    s = `<b>${verb} ${batch} serving${batch>1?"s":""}</b> on prep day (you eat this ${batch}x this week). ${keeps}`;
  }
  if(ck && over>0){
    const idx = Array.from({length:over}, (_,i)=>ck.days[st.fridgeDays+1+i]).filter(x=>x!=null);
    const names = idx.map(x=>dayLabel(x)).join(" and ");
    if(st.freezeOk) s+=`; on ${dayLabel(ck.day)}, put ${names}'s container${over>1?"s":""} straight in the freezer and move ${over>1?"them":"it"} to the fridge the night before`;
    else s+=`. It does not freeze well, so cook ${names}'s serving${over>1?"s":""} fresh that day instead of in the batch`;
  } else if(st.freezeOk && !ck) s+=`; freeze any portion you won't eat within ${st.fridgeDays} day${st.fridgeDays>1?"s":""} of cooking (good ~${st.freezeMonths} month${st.freezeMonths>1?"s":""}) and thaw it in the fridge overnight`;
  s+= cold ? ". Seal each one, keep it in the coldest part of the fridge, and label the date." : ". Cool it within 2 hours, store in airtight containers, and label the date.";
  if(st.separate.length) s+=` Add these FRESH each day, do not mix in ahead: ${st.separate.join(", ")}.`;
  return s;
}
const ACID_RE = /lemon|lime|vinegar|\bacid|citrus|balsamic|juice of|squeeze|pickl|yogurt|tzatziki|ponzu|salsa|pico|chimichurri|kimchi|sauerkraut|tomato|\borange\b|mustard|hot sauce|sriracha|capers|marinara|enchilada|bitchin/i;
function finishingTip(meal, c){
  if(!meal || !/lunch|dinner/i.test(meal.name||"")) return "";
  const txt = (((c&&c.season)||"")+" "+((c&&c.method)||"")+" "+((c&&c.note)||""));
  const foods = (meal.items||[]).map(it=>{const f=FOOD_BY_ID[it.id];return f?f.name:"";}).join(" ");
  if(ACID_RE.test(txt) || ACID_RE.test(foods)) return "";
  return "A squeeze of lemon or a splash of vinegar right before you eat.";
}
const STEP_SKIP = /^(toast|butter|honey|maple syrup|salsa|hummus|pesto|tzatziki|marinara|mayo|mayonnaise|nuts|cheese|yogurt|beans|fish|steak|noodles|rice|dates)$/;
function stepsMismatch(meal, c){
  const NOUNS = window.OB_FOOD_NOUNS, FREE = window.OB_FREE_WORDS; if(!NOUNS || !meal || !c) return [];
  const src = [planSteps(c.method, meal), planSteps(c.prepMethod, meal)].filter(Boolean).join(" ");
  const text = " "+(window.OB_PROSE_CLEAN ? window.OB_PROSE_CLEAN(src) : src).toLowerCase().replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ")+" ";
  const t = meal.dish ? TEMPLATES.find(x=>x.title===meal.dish) : null;
  const noOil = x => !/\boil\b/i.test(x);
  const offered = (t ? ["protein","carb","fat","produce"].map(k=>t[k]||"").join("|")+"|"+(t.extras||[]).map(e=>e[0]).join("|") : "").split("|").filter(noOil).join("|");
  const inList = (meal.items||[]).map(it=>{ const f=FOOD_BY_ID[it.id]; return f ? normName(f) : ""; }).filter(noOil).join(" | ");
  let low = text; const out = [];
  [...NOUNS].sort((a,b)=>b[0].length-a[0].length).forEach(([w, re])=>{
    if(STEP_SKIP.test(w) || FREE.test(w)) return;
    const wre = new RegExp("\\b"+w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"s?\\b");
    if(!wre.test(low)) return;
    low = low.replace(new RegExp(wre.source,"g")," ");
    const fre = new RegExp(re,"i");
    if(fre.test(inList) || fre.test(offered.replace(/\\/g,""))) return;
    out.push(w);
  });
  const seen = new Set(), keep = [];
  out.forEach(w=>{ const stem = w.replace(/ies$/,"y").replace(/es$/,"").replace(/s$/,"");
    if(seen.has(stem)) return; seen.add(stem); keep.push(w); });
  return keep;
}
const EXTRA_WORD_SKIP = new Set(["cooked","baked","raw","lowfat","nonfat","plain","whole","flesh","large","small",
  "grated","fat","free","skim","dry","canned","drained","sliced","diced","ground","lean","light","reduced",
  "sodium","unsweetened","roasted","boiled","fresh","frozen","shredded","chopped","with","without","skin","and","the","for"]);
function wordInText(w, text){
  const esc2 = x => x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const stem = w.replace(/ies$/,"y").replace(/es$/,"").replace(/s$/,"");
  return new RegExp("\\b("+esc2(w)+"|"+esc2(stem)+")(s|es|ies)?\\b").test(text);
}
function listExtras(meal, c){
  if(!meal || !c) return [];
  const text = " "+[planSteps(c.method, meal), c.season, planSteps(c.prepMethod, meal), c.note].filter(Boolean).join(" ").toLowerCase()
    .replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ")+" ";
  const out = [];
  (meal.items||[]).forEach(it=>{
    const f = FOOD_BY_ID[it.id]; if(!f || f.recipe) return;
    const fibre = /psyllium|wheat bran|oat bran/i.test(f.name);
    if((f.kcal||0)*it.grams/100 < (f.cat==="Fats & Oils" ? 20 : 60) && (f.protein_g||0)*it.grams/100 < 8 && !fibre) return;
    if(fibre && meal.fiberNote) return;
    const words = normName(f).toLowerCase().replace(/[^a-z0-9\s]/g," ").split(/\s+/)
      .filter(w=>w.length>2 && !EXTRA_WORD_SKIP.has(w));
    if(!words.length) return;
    if(words.some(w=>wordInText(w, text))) return;
    if(Object.entries(STEP_WORD_ALIAS).some(([w, re])=>re.test(f.name) && wordInText(w, text))) return;
    out.push({f, g:it.grams});
  });
  return out;
}
const blankMeal = m => !(m.items||[]).length && Object.keys(m).every(k => k==="name" || k==="items" || m[k]==null || m[k]==="" || m[k]===false);
const READY_STARCH = /\b(bread|bagel|muffin|tortilla|naan|pita|bun|cereal|granola|grape-nuts|popcorn|rice cake|crispbread|crackers?|arepa|hummus)\b/i;
function listExtrasLine(meal, c){
  const x = listExtras(meal, c); if(!x.length) return "";
  const drink = /smoothie|shake/i.test(meal.dish||"");
  const how = (f,n,g) => drink && f.cat!=="Fats & Oils" ? `blend in the ${n} (${g}g)`
    : /^egg/i.test(f.name) && /\braw\b/i.test(f.name) ? `scramble the ${/^egg white/i.test(f.name) ? "egg whites" : "eggs"} (${g}g) in a nonstick pan until set (160F) and have them alongside`
    : /psyllium/i.test(f.name) ? `stir the ${n} (${g}g) into a full glass of water and drink it with this meal`
    : /\bbran\b/i.test(f.name) ? `sprinkle the ${n} (${g}g) over the top`
    : f.cat==="Fats & Oils" ? `use the ${n} (${g}g) when you cook`
    : READY_STARCH.test(f.name) ? `have the ${n} (${g}g) alongside`
    : /\bcanned\b/i.test(f.name) ? `warm the ${n} (${g}g) and have it alongside`
    : (f.cat==="Grains & Starches"||f.cat==="Legumes") ? `cook the ${n} (${g}g) plain and pack it alongside`
    : f.cat==="Fruits" ? `have the ${n} (${g}g) on the side`
    : f.cat==="Vegetables" ? `add the ${n} (${g}g) fresh at serving`
    : `have the ${n} (${g}g) alongside`;
  const parts = x.map(o=>how(o.f, plainName(o.f), Math.round(o.g)));
  const line = parts.join(", and ");
  return line.charAt(0).toUpperCase()+line.slice(1)+".";
}
function stepsMismatchLine(meal, c){
  const miss = stepsMismatch(meal, c); if(!miss.length) return "";
  const list = miss.length===1 ? miss[0] : miss.slice(0,-1).join(", ")+" and "+miss[miss.length-1];
  return `Yours has no ${list}, so skip that part of the recipe.`;
}
const LEGACY_STEP_FIXES = [
  [/\s*\(it is a cooked slot, so use florets\)/gi, " florets"],
  [/\s*\(from the carb slot, the protein slot, or both, whatever your plan lists\)/gi, ""],
  [/If your carb slot is black beans instead of a tortilla,/gi, "If there is no tortilla on your list,"],
  [/\s*\(If almond butter is the slot, it does double duty as fat too\.\)/gi, ""],
  [/ if that's your protein slot\./gi, "."],
  [/\s*\(if that is your pick\)/gi, ""],
  [/(cook the (?:quinoa|rice)) if that is your carb\./gi, "$1 if it is on your list."],
  [/ is your fat slot/gi, " is on your list"],
  [/\(If mozzarella is on your list, the cheese carries the fat and you only need a teaspoon of oil to keep the pan from sticking\.\)/gi, "(With the mozzarella carrying most of the fat, a teaspoon of oil is enough to keep the pan from sticking.)"],
];
const KITCHEN_NAME = [
  [/^egg, whole/i, "eggs"], [/^egg white/i, "egg whites"],
  [/^(turkey|beef|chicken|pork|bison|lamb|venison), ground/i, m => "ground "+m[1].toLowerCase()],
  [/^(tuna|salmon|mackerel|sardines), [^|]*(canned|in oil|in water)/i, m => "canned "+m[1].toLowerCase()],
  [/^bell pepper, red/i, "red bell pepper"], [/^enchilada sauce, red/i, "red enchilada sauce"],
  [/^tofu, (firm|silken)/i, m => m[1].toLowerCase()+" tofu"], [/^mayonnaise, light/i, "light mayonnaise"],
  [/^teriyaki sauce, sugar-free/i, "sugar-free teriyaki sauce"], [/^hot sauce, cayenne/i, "hot sauce"],
  [/^sriracha \/ hot sauce/i, "sriracha"], [/^mission carb balance tortilla, whole wheat/i, "whole wheat tortilla"],
];
function kitchenName(f){
  for(const [re, to] of KITCHEN_NAME){ const m = f.name.match(re); if(m) return typeof to==="function" ? to(m) : to; }
  return stepName(f);
}
const KEEP_CAPS = /^(Greek|Dijon|Swiss|Parmesan|Normandy|English|Montreal|Cajun|Buffalo|Caesar|Italian|Mexican|Thai|Indian|Japanese|Korean|Chinese|French|Medjool|Brussels|Brazil|Kalamata)\b/;
let DB_PROSE = null;
function dbProse(){
  if(DB_PROSE) return DB_PROSE;
  const full = new Map(), heads = new Map();
  FOODS.forEach(f => { if(f.recipe) return;
    const segs = f.name.split(", ");
    for(let k=segs.length; k>=2; k--){ const pre = segs.slice(0,k).join(", "); if(!full.has(pre)) full.set(pre, kitchenName(f)); }
    if(/\(/.test(f.name) && !full.has(f.name)) full.set(f.name, kitchenName(f));
    const h = f.name.split(",")[0].replace(/\s*\(.*\)/,"").trim();
    if(/^[A-Z][a-z][^A-Z]*$/.test(h) && !KEEP_CAPS.test(h) && !heads.has(h))
      heads.set(h, KITCHEN_NAME.some(([re]) => re.test(f.name)) ? kitchenName(f) : h.charAt(0).toLowerCase()+h.slice(1)); });
  const alt = keys => [...keys].sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|");
  DB_PROSE = { full, heads,
    fullRe: new RegExp("(?<![\\w-])(?:"+alt(full.keys())+")(?![\\w-]|\\s+(?:wheat|grain))", "g"),
    headRe: new RegExp("(?<=[a-z0-9,;)] )(?:"+alt(heads.keys())+")(?![\\w-])", "g") };
  return DB_PROSE;
}
function dbNamesToKitchen(text){
  if(!text || typeof FOODS==="undefined") return text;
  const D = dbProse(), one = x => D.full.get(x) || D.heads.get(x) || x;
  let s = String(text);
  if(s.indexOf("|") >= 0){
    const opts = s.split("|").map(x=>x.trim()).filter(Boolean).map(one).map(x => KEEP_CAPS.test(x) || !/^[A-Z][a-z]/.test(x) ? x : x.charAt(0).toLowerCase()+x.slice(1));
    s = opts.length > 1 ? opts.slice(0,-1).join(", ")+" or "+opts[opts.length-1] : (opts[0]||"");
    return s.charAt(0).toUpperCase()+s.slice(1);
  }
  s = s.replace(D.fullRe, (m, off, all) => { const to = D.full.get(m) || m;
    const start = off===0 || /(?:[.!?]|\d\.)\s+$/.test(all.slice(Math.max(0,off-6), off));
    return start ? to.charAt(0).toUpperCase()+to.slice(1) : to; });
  return s.replace(D.headRe, m => D.heads.get(m) || m);
}
function mealHasWord(meal, w){
  const names = (meal && meal.items || []).map(it=>{ const f=FOOD_BY_ID[it.id]; return f ? f.name.toLowerCase() : ""; }).join(" | ");
  return new RegExp("\\b"+String(w).toLowerCase().replace(/s$/,"")+"s?\\b").test(names);
}
const pbGone = m => bansOf(state.profile).has("peanut") && !(m && m.items || []).some(it => { const f=FOOD_BY_ID[it.id]; return f && allergenHit(f, "peanut"); });
const safeMeal = (text, m) => safeWords(text && /\bPB\b/.test(text) && pbGone(m) ? text.replace(/\bPB(?= jars?\b)/g, "cinnamon") : text);
function dishTitle(m){
  let t = String((m && m.dish) || "");
  if(/\bPB\b/.test(t) && pbGone(m)) t = t.replace(/\bPB\b/, "Cinnamon");
  if(/\bKimchi\b/.test(t) && textBanned("kimchi", bansOf(state.profile)) && mealHasWord(m, "vegan kimchi")) t = t.replace(/\b(?:Vegan )?Kimchi\b/, "Vegan Kimchi");
  if(/\bRice\b/.test(t) && !/cauliflower/i.test(t) && !mealHasWord(m, "rice") && (m.items||[]).some(it=>{ const f=FOOD_BY_ID[it.id]; return f && /riced cauliflower/i.test(f.name); }))
    t = t.replace(/\bRice\b/, "Cauliflower Rice");
  if(!/\sor\s/i.test(t)) return t;
  return t.replace(/\b([A-Z][a-z]+) or ([A-Z][a-z]+)\b/g, (m0,a,b)=>{ const ha=mealHasWord(m,a), hb=mealHasWord(m,b);
    return ha && !hb ? a : hb && !ha ? b : m0; });
}
function planText(text, meal, raw){
  if(!text) return text;
  let s = dbNamesToKitchen(String(text))
    .replace(/\b(\d+ to \d+)( minutes)? for ([a-z]+) or (\d+ to \d+)( minutes)? for ([a-z]+)\b/gi, (m0,t1,u1,a,t2,u2,b)=>{
      if(!meal) return m0; const ha=mealHasWord(meal,a), hb=mealHasWord(meal,b);
      return ha && !hb ? t1+" minutes" : hb && !ha ? t2+" minutes" : m0; }).replace(/\s*\([^()]*whichever your plan lists[^()]*\)/gi, "")
    .replace(/,?\s*use whichever your plan lists/gi, "").replace(/,\s*whichever your plan lists/gi, "");
  for(const [re, to] of LEGACY_STEP_FIXES) s = s.replace(re, to);
  const hasDairy = meal && (meal.items||[]).some(it=>{ const f=FOOD_BY_ID[it.id]; return f && isDairyText(foodText(f)); });
  if(hasDairy) s = s.replace(/\s*\(if you eat dairy\)/gi, "");
  s = dayWords(s);
  s = s.replace(/ {2,}/g, " ").replace(/ +([,.;:])/g, "$1");
  return raw ? s : safeWords(s);
}
function oilLine(text, meal){
  if(meal){ const listed = (meal.items||[]).map(it=>FOOD_BY_ID[it.id]).filter(isCookFat).map(f=>/^butter/i.test(f.name) ? "Butter" : f.name);
    return [...new Set(listed)].join(" and "); }
  const t = planText(text, meal); if(!t) return t;
  const pos = String(t).replace(/\b(skip|avoid|instead of|rather than|not|don't|do not|never|no)\b[^.;:]*?\b(oil|butter|ghee)\b/gi, " ");
  const oils = [], fam = o => o.toLowerCase().replace(/^extra[- ]virgin /, "");
  (pos.match(/\b(extra[- ]virgin olive|olive|avocado|canola|coconut|toasted sesame|sesame|peanut|vegetable|grapeseed|sunflower|spray) oil\b|\bcooking spray\b|(?<!(?:peanut|almond|cashew|nut|sunflower|seed|apple|cocoa|shea) )\bbutter\b|\bghee\b/gi) || [])
    .forEach(o => { if(!oils.some(x => fam(x)===fam(o))) oils.push(o); });
  if(!oils.length) return "";
  const list = oils.slice(0, 3).map((o,i) => i===0 ? o.charAt(0).toUpperCase()+o.slice(1).toLowerCase() : o.toLowerCase());
  return list.length === 1 ? list[0] : list.slice(0,-1).join(", ") + " or " + list[list.length-1];
}
const STEP_NOUNS_EXTRA = [["soybeans","\\bsoybean"], ["seaweed","seaweed|nori"], ["sweet corn","sweet corn"], ["pollock","pollock"], ["haddock","haddock"], ["daikon","daikon"], ["hazelnuts","hazelnut"], ["ham","\\bham\\b"],
  ["collard greens","collard"], ["greens","spinach|kale|arugula|romaine|lettuce|collard|chard|bok choy|greens"],
  ["leeks","leek"], ["radishes","radish"], ["beets","beet"], ["kimchi","kimchi"], ["sauerkraut","sauerkraut"], ["pickles","pickle"],
  ["nut butter","peanut butter|almond butter|cashew butter|pbfit"], ["sardines","sardine"], ["mussels","mussel"], ["scallops","scallop"],
  ["bacon","bacon"], ["paneer","paneer"], ["goat cheese","goat cheese"], ["halloumi","halloumi"], ["oat bran","oat bran"],
  ["sesame seeds","sesame seed"], ["pine nuts","pine nut"], ["red pepper","bell pepper"], ["green pepper","bell pepper"], ["yellow pepper","bell pepper"],
  ["red peppers","bell pepper"], ["snap peas","snap pea|sugar snap"], ["split peas","split pea"], ["navy beans","navy|white beans"],
  ["buckwheat groats","buckwheat"], ["brussels sprouts","brussels"], ["pears","pear"], ["figs","\\bfig"], ["cherries","cherr"], ["kiwi","kiwi"],
  ["plums","plum"], ["melon","melon|cantaloupe|honeydew"], ["pomegranate","pomegranate"], ["grapefruit","grapefruit"], ["pumpkin","pumpkin"],
  ["okra","okra"], ["artichoke","artichoke"], ["fennel","fennel"], ["chard","chard"], ["watercress","watercress"], ["parsnips","parsnip"],
  ["iceberg","lettuce|romaine"], ["rye","\\brye\\b|pumpernickel"], ["prunes","prune"], ["apricots","apricot"], ["nectarines","nectarine"]];
const STEP_FREE_WORDS = ["garlic","ginger","onions","red onion","white onion","yellow onion","shallots","scallions","green onions","chives","herbs",
  "basil","cilantro","parsley","dill","mint","rosemary","thyme","oregano","lemons","limes","salt","pepper","honey","maple syrup","salsa",
  "hot sauce","sriracha","cocoa","cinnamon","vanilla","spices",
  "sesame seeds"];
const STEP_KEEP_PLURAL = /^(peppers|greens|oats|grits|peas|dates|beans|nuts|brussels|chives|herbs|spices|pickles)$/;
const STEP_ROLE = "proteins?|produce|vegetables?|veg|veggies?|greens|fat|carbs?|grains?|starch|fruits?|beans|cheese|nut butter";
const STEP_MODWORD = "the|a|an|some|your|sliced|diced|chopped|minced|grated|shredded|fresh|raw|cooked|baked|roasted|steamed|frozen|canned|drained|rinsed|crumbled|toasted|thin|thinly|finely|roughly|halved|cherry|grape|red|green|yellow|baby|plain|light|reduced-fat|extra|leftover|warm|cold|crispy|crunchy|pickled|wilted|little|small|large|big|whole|ripe|flaked|shaved|mashed|smashed|hard-boiled|boiled|poached|scrambled|nonfat|lowfat|low-fat|greek|dill|salted|unsalted|few|seasoned|grilled|seared|marinated|spiced|glazed|charred|sauteed|sautéed|blanched|pan-seared|fried|air-fried|soft|creamy|hot|chilled|lean";
const STEP_MODPHRASE = "(?:(?:a|an|some)\\s+)?(?:(?:small|big|generous|little|good)\\s+)?(?:sprinkle|handful|drizzle|spoonful|spoon|scoop|pinch|dash|splash|dollop|bit|squeeze|couple|cup|slice|slices|piece|pieces|wedge|wedges)\\s+of";
const STEP_MOD = "(?:\\b(?:"+STEP_MODWORD+")\\b|"+STEP_MODPHRASE+")";
const STEP_MOD_RE = new RegExp("(?:"+STEP_MOD+"\\s+)+$", "i");
const STEP_SEP_RE = new RegExp("^(?:\\s*,\\s*|\\s+)(?:(?:and\\/or|and|or|&|plus)\\s+)?(?:"+STEP_MOD+"\\s+)*$", "i");
const STEP_VERB = "add|top|finish|sprinkle|scatter|garnish|serve|drizzle|stir|fold|toss|layer|pile|spoon|crumble|dice|slice|chop|cube|grate|mash|spread|save|warm|cook|roast|steam|simmer|saute|sauté|bake|place|arrange|season|squeeze|halve|quarter|cut|tear|shred|mix|whisk|blend|pour|heat|melt|wilt|char|grill|sear|brown|keep|set|pack|reheat|microwave|boil|fry|pan-fry|drain|rinse|peel|core|pit|scoop"
  + "|lay|transfer|return|flip|let|rest|cover|remove|divide|pat|broil|poach|scramble|beat|rub|marinate|bring|reduce|tuck|nestle|trim|soak|steep";
let STEP_NOUNS = null, TPL_BY_TITLE = null;
function stepForms(w){
  const f = [w];
  if(!STEP_KEEP_PLURAL.test(w)){
    if(/ies$/.test(w)) f.push(w.replace(/ies$/,"y"));
    else if(/oes$/.test(w) || /(ch|sh|x|ss)es$/.test(w)) f.push(w.replace(/es$/,""));
    else if(/[^s]s$/.test(w)) f.push(w.slice(0,-1));
    else if(!/s$/.test(w)){ f.push(w+"s"); if(/(o|ch|sh|x)$/.test(w)) f.push(w+"es"); }
  }
  return f;
}
function stepNouns(){
  if(STEP_NOUNS) return STEP_NOUNS;
  const seen = new Set(); STEP_NOUNS = [];
  const FREE = new Set(STEP_FREE_WORDS);
  const add = (w, re, free) => { if(seen.has(w)) return; seen.add(w); let rx; try{ rx = new RegExp(re,"i"); }catch(e){ return; }
    free = free || FREE.has(w);
    STEP_NOUNS.push({ w, re:rx, free, len:w.length, wre:new RegExp("\\b(?:"+stepForms(w).map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")+")\\b","gi") }); };
  [...(window.OB_FOOD_NOUNS||[]), ...STEP_NOUNS_EXTRA].forEach(([w,re])=>add(w, w==="avocado" ? "avocado(?! oil)" : re, false));
  STEP_FREE_WORDS.forEach(w=>add(w, w.replace(/s$/,"").replace(/^(red|white|yellow) /,""), true));
  STEP_NOUNS.sort((a,b)=>b.len-a.len);
  return STEP_NOUNS;
}
const tplByTitle = title => { if(!TPL_BY_TITLE){ TPL_BY_TITLE = {}; TEMPLATES.forEach(t=>{ TPL_BY_TITLE[t.title]=t; }); } return TPL_BY_TITLE[title]; };
function stepName(f){
  const full = f.name.toLowerCase();
  let n = f.name.split(",")[0].replace(/\s*\(.*\)/,"").trim();
  if(/^egg white/i.test(n)) return "egg whites";
  if(/^egg$/i.test(n)) return "eggs";
  if(/^(turkey|beef|chicken|pork|bison|lamb|venison)$/i.test(n) && /\bground\b/.test(full)) n = "ground "+n;
  n = n.replace(/^(mission carb balance|pbfit|dave's killer|carbe diem|ezekiel 4:9)\s+/i, "");
  if(/english muffin/i.test(n)) return "English muffin";
  return properCase(n.toLowerCase());
}
const joinNames = (a, conj) => a.length<=1 ? (a[0]||"") : a.slice(0,-1).join(", ")+" "+(conj||"and")+" "+a[a.length-1];
function stepRoleFoods(meal, role){
  const t = tplByTitle(meal.dish);
  const fs = (meal.items||[]).map(it=>FOOD_BY_ID[it.id]).filter(f=>f && !f.recipe);
  const by = re => re ? fs.filter(f=>re.test(normName(f))) : [];
  const cats = (...c) => fs.filter(f=>c.includes(f.cat));
  role = role.toLowerCase().replace(/s$/,"");
  let out = [];
  if(role==="protein") out = t && by(t.reP).length ? by(t.reP) : fs.filter(f=>f.cat==="Protein"||f.cat==="Seafood"||(f.cat==="Eggs & Dairy" && f.protein_g>=8));
  else if(/^(produce|vegetable|veg|veggie)$/.test(role)){
    const veg = cats("Vegetables").filter(f=>!/kimchi|sauerkraut|pickle/i.test(f.name) || (t && t.reProd && t.reProd.test(normName(f))));
    const own = t && t.reProd ? veg.filter(f=>t.reProd.test(normName(f))) : [];
    out = own.length ? own : veg.length ? veg : (role==="produce" ? cats("Fruits") : []); }
  else if(role==="green") out = fs.filter(f=>f.cat==="Vegetables" && /spinach|kale|arugula|romaine|lettuce|collard|chard|bok choy|greens/i.test(f.name));
  else if(role==="fat") out = t && by(t.reF).length ? by(t.reF) : cats("Fats & Oils","Nuts & Seeds");
  else if(/^(carb|grain|starch)$/.test(role)) out = t && by(t.reC).length ? by(t.reC) : cats("Grains & Starches");
  else if(role==="fruit") out = cats("Fruits");
  else if(role==="bean") out = cats("Legumes");
  else if(role==="cheese") out = fs.filter(f=>/cheese|feta|mozzarella|cheddar|parmesan|ricotta/i.test(f.name) && !/cottage/i.test(f.name));
  else if(role==="nut butter") out = fs.filter(f=>/peanut butter|almond butter|cashew butter|pbfit/i.test(f.name));
  const seen = new Set();
  return out.filter(f=>{ const n=stepName(f); if(seen.has(n)) return false; seen.add(n); return true; });
}
function stepNounHits(s){
  const blank = m => " ".repeat(m.length);
  let w = String(s).toLowerCase()
    .replace(/\b(extra[- ]virgin )?(olive|avocado|coconut|toasted sesame|sesame|canola|peanut|grapeseed|sunflower|vegetable|walnut|chili|flaxseed|flax|cooking|spray) oil\b/g, blank)
    .replace(/\b(fish|oyster|soy|hoisin|worcestershire|hot|buffalo|bbq|barbecue|teriyaki|enchilada|pizza|taco|curry|tomato|pasta|chili|sriracha|pesto|apple) (sauce|paste|puree)\b/g, blank)
    .replace(/\b[a-z]+ (broth|stock|vinegar|juice|zest|extract|seasoning|flakes)\b/g, blank)
    .replace(/\b(garlic|onion|chili|chilli|cocoa|curry|baking|mustard|ginger|paprika) powder\b/g, blank)
    .replace(/\b(?:(?:almond|soy|oat|cashew|coconut|rice|dairy|skim)(?:,\s*|,?\s+or\s+|\s+))+milks?\b/g, blank)
    .replace(/\b(black|white|cayenne|lemon) pepper\b|\bcrushed red pepper\b|\bpeppercorns?\b/g, blank)
    .replace(/\b[a-z]+-(like|free)\b/g, blank)
    .replace(/\b(skip|avoid|no|not|never|instead of|rather than|in place of|without|swap)\b[^.;,)]*/g, blank)
    .replace(/\btoast(ed|ing|s)?\b/g, (m, suf, off, str) => (!suf && /\b(on|with|of|the|your|some|grain|wheat|sourdough|rye|slices? of|piece of)\s+$/.test(str.slice(Math.max(0,off-26), off))) ? m : blank(m));
  const hits = [];
  stepNouns().forEach(n=>{ w = w.replace(n.wre, (m, off)=>{ hits.push({ w:n.w, re:n.re, free:n.free, start:off, end:off+m.length, txt:m }); return blank(m); }); });
  hits.sort((a,b)=>a.start-b.start);
  for(let i=hits.length-1;i>0;i--){ const a=hits[i-1], b=hits[i];
    if(/^[\s-]+$/.test(String(s).slice(a.end, b.start)) || a.end===b.start){ b.start = a.start; b.txt = String(s).slice(a.start, b.end); hits.splice(i-1,1); } }
  const low = String(s).toLowerCase();
  hits.forEach(h=>{ const t = low.slice(h.end).match(/^(?:\s+(?:seeds|hearts|groats|florets|leaves|fillets?|breasts?|thighs?|slices|strips|wedges|cubes|chunks|halves|sticks|coins|rounds|spears|kernels|pieces|chips)\b|, (?:red|green|yellow|raw|cooked|smooth|plain|nonfat|2% lowfat|lowfat|dry|canned)\b(?!\s+(?:and|or)\b))/);
    if(t && !hits.some(o=>o!==h && o.start>=h.end && o.start<h.end+t[0].length)) h.end += t[0].length; });
  return hits.sort((a,b)=>a.start-b.start);
}
function stepKind(f){
  const n = f.name.toLowerCase();
  if(/avocado(?! oil)/.test(n)) return "avocado";
  if(/riced cauliflower|cauliflower rice/.test(n)) return "grain";
  if(f.cat==="Grains & Starches" || /potato|\byam\b/.test(n))
    return /potato|\byam\b/.test(n) ? "potato" : /bread|pita|tortilla|bagel|english muffin|\bwrap|\bbun\b|naan|arepa|rice cake|cracker|\brye\b/.test(n) ? "bread"
      : /\boat|granola|muesli|cereal|\bbran\b/.test(n) ? "oats" : "grain";
  if(f.cat==="Vegetables") return /spinach|kale|arugula|romaine|lettuce|collard|chard|bok choy|greens|watercress/.test(n) ? "leafy" : "veg";
  if(f.cat==="Fruits") return "fruit";
  if(f.cat==="Legumes") return /edamame|tofu|tempeh/.test(n) ? "plantprotein" : "legume";
  if(f.cat==="Nuts & Seeds") return /butter|pbfit/.test(n) ? "nutbutter" : "nut";
  if(f.cat==="Seafood") return "fish";
  if(f.cat==="Protein") return /tofu|tempeh|seitan|edamame/.test(n) ? "plantprotein" : /powder|whey|isolate/.test(n) ? "powder" : "meat";
  if(f.cat==="Eggs & Dairy") return /\begg/.test(n) ? "egg" : /yogurt|skyr|cottage|kefir/.test(n) ? "dairyprotein"
      : /cheese|feta|mozzarella|cheddar|parmesan|ricotta|halloumi|paneer/.test(n) ? "cheese" : "dairy";
  return "";
}
const STEP_NOUN_KIND = {};
const STEP_WORD_ALIAS = { steak:/sirloin|ribeye|tenderloin|top round|flank|strip|filet|steak/i,
  kiwi:/kiwi/i };
function stepWordNames(h, f){
  if(!h.re.test(normName(f))) return false;
  const head = h.w.split(" ").pop().replace(/s$/,"");
  if(STEP_WORD_ALIAS[head] && STEP_WORD_ALIAS[head].test(f.name)) return true;
  const n = stepName(f).toLowerCase()+" | "+normName(f).toLowerCase();
  return stepForms(h.w.split(" ").pop()).some(w=>new RegExp("\\b"+w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\b","i").test(n));
}
function stepNounKind(h){
  if(h.w in STEP_NOUN_KIND) return STEP_NOUN_KIND[h.w];
  const cands = FOODS.filter(x=>!x.recipe && h.re.test(normName(x)));
  const head = h.w.split(" ").pop();
  const f = cands.find(x=>stepForms(head).some(w=>new RegExp("\\b"+w+"$","i").test(stepName(x)))) || cands.find(x=>stepWordNames(h, x)) || cands[0];
  return (STEP_NOUN_KIND[h.w] = f ? stepKind(f) : "");
}
const STEP_COOK_VERB = /\b(saut[eé]|cook|steam|roast|wilt|simmer|stir-fry|sear|grill|bake|boil|braise|blanch|fry|char|heat|warm|microwave)/i;
function stepSwaps(text, meal){
  const fs = (meal.items||[]).map(it=>FOOD_BY_ID[it.id]).filter(f=>f && !f.recipe);
  const inList = " "+fs.map(f=>normName(f)).join(" | ")+" ";
  const all = stepNounHits(text), hits = all.filter(h=>!h.free && h.w!=="butter");
  const inParen = h => { const o = text.lastIndexOf("(", h.start), c = text.lastIndexOf(")", h.start); return o > c; };
  const inCond = h => /\bif (?:your [a-z ]+? (?:is|are|includes?)|it is|it's|they are|you have|you chose) (?:the |a |an )?(?:[a-z-]+ ){0,3}$/i.test(text.slice(Math.max(0, h.start-80), h.start));
  const strays = hits.filter(h=>!fs.some(f=>stepWordNames(h, f)) && !inParen(h) && !inCond(h));
  if(!strays.length) return text;
  const roleNamed = new Set();
  (String(text).match(new RegExp("\\byour ("+STEP_ROLE+")\\b|\\bthe (vegetables?)\\b", "gi"))||[])
    .forEach(m=>stepRoleFoods(meal, m.replace(/^(your|the)\s+/i,"")).forEach(f=>roleNamed.add(f.id)));
  const named = f => roleNamed.has(f.id) || all.some(h=>stepWordNames(h, f));
  const tp = tplByTitle(meal.dish);
  const freeFood = f => STEP_FREE_WORDS.some(w=>new RegExp("^"+w.replace(/s$/,"")+"s?\\b","i").test(f.name))
    && !(tp && tp.reProd && tp.reProd.test(normName(f)) && /^(onion|red onion|shallot|scallion|green onion|leek)/i.test(f.name));
  const extras = fs.filter(f=>!named(f) && !freeFood(f) && stepKind(f) && !/kimchi|sauerkraut|pickle/i.test(f.name));
  if(!extras.length) return text;
  const cookedVeg = f => /\b(cooked|boiled|steamed|roasted|frozen|canned)\b/i.test(f.name);
  const sentenceOf = h => { const a = text.lastIndexOf(".", h.start)+1, b = text.indexOf(".", h.end); return text.slice(a, b<0 ? text.length : b); };
  const pick = {}, byWord = {};
  let out = text;
  strays.forEach(h=>{
    if(h.re.source in byWord) return;
    const k = stepNounKind(h); if(!k) return;
    const vegRole = k==="leafy" || k==="veg";
    const raw = vegRole && !STEP_COOK_VERB.test(sentenceOf(h)) && /\b(raw|layer|shred|crunch|fresh|salad|slaw|dippers?|sticks|sandwich|wrap)\b/i.test(sentenceOf(h));
    const slot = vegRole ? k+(raw?":r":"") : k;
    if(!(slot in pick)) pick[slot] = extras.find(f=>stepKind(f)===k && (!raw || !cookedVeg(f)) && !Object.values(pick).includes(f)) || null;
    byWord[h.re.source] = pick[slot];
  });
  strays.slice().reverse().forEach(h=>{
    const x = byWord[h.re.source]; if(!x) return;
    let nm = stepName(x); if(/^[A-Z]/.test(text.slice(h.start, h.end)) && !/^[A-Z]/.test(nm)) nm = nm.charAt(0).toUpperCase()+nm.slice(1);
    const opt = out.slice(h.end).match(/^\s*\((?:[a-z-]+(?:,\s*|,? or |,? and ))+[a-z-]+\)/i);
    const pre = h.w==="fish" ? (out.slice(0, h.start).match(/\b(white|firm|flaky|mild)\s+$/i)||[""])[0] : "";
    out = out.slice(0, h.start - pre.length) + nm + out.slice(h.end + (opt ? opt[0].length : 0));
  });
  return out;
}
function fitSteps(text, meal, servings){
  if(!text || !meal || !(meal.items||[]).length) return text;
  const fs = (meal.items||[]).map(it=>FOOD_BY_ID[it.id]).filter(Boolean);
  const inList = " "+fs.map(f=>normName(f)).join(" | ")+" ";
  const onList = h => h.re.test(inList);
  text = stepSwaps(String(text), meal);
  const fullText = text;
  const keepable = h => h.free || onList(h);
  const soft = h => h.w==="butter";
  const foodOf = h => { const c = fs.filter(f=>h.re.test(normName(f))); const t = (h.txt||"").toLowerCase();
    return c.find(f=>{ const n = stepName(f).toLowerCase(); return t.includes(n) || n.includes(t); }) || c[0]; };
  const diet = (state.profile && state.profile.diet) || "";
  const dairyOn = fs.some(f=>isDairyText(foodText(f)));
  const cookFat = fs.find(isCookFat), cookFats = fs.filter(isCookFat);
  const ROLE_RE = new RegExp("\\byour ("+STEP_ROLE+")\\b(?!\\s+(?:powder|shake|bar|bars|scoop))|\\bthe (vegetables?)\\b(?! (?:broth|stock))", "gi");
  const offeredRaw = (()=>{ const t = tplByTitle(meal.dish); return t ? ["protein","carb","fat","produce"].map(k=>t[k]||"").join("|") : ""; })();
  const offeredTxt = offeredRaw.replace(/\\/g,"");
  const condHit = c => stepNounHits(c).filter(h=>!h.free)[0] || (offeredTxt ? stepNounHits(c).filter(h=>h.free && h.re.test(offeredTxt))[0] : null) || null;
  const condTrue = c => {
    const oil = String(c).match(/\b(olive|avocado|coconut|sesame|canola|peanut|grapeseed|sunflower|vegetable|walnut|flaxseed)\s+oil\b/i);
    if(oil) return fs.some(f => /\boil\b/i.test(f.name) && new RegExp("\\b"+oil[1]+"\\b","i").test(f.name));
    const hs = stepNounHits(c).filter(h=>!h.free);
    if(!hs.length){
      const fh = offeredTxt ? stepNounHits(c).filter(h=>h.free && h.re.test(offeredTxt)) : [];
      if(fh.length) return fh.some(h=>fs.some(f=>h.re.test(normName(f))));
      const lc = String(c).toLowerCase();
      const opts = offeredRaw.split("|").map(o=>o.trim()).filter(o => { const w = o.replace(/\\/g,"").toLowerCase().replace(/[^a-z ]/g," ").trim().split(/\s+/)[0];
        return w && w.length >= 4 && new RegExp("\\b"+w+"\\b").test(lc); });
      if(!opts.length) return null;
      return opts.some(o => { try { const re = new RegExp(o, "i"); return fs.some(f=>re.test(normName(f))); } catch(e){ return false; } });
    }
    { const words = o => o.toLowerCase().replace(/[^a-z]+/g," ").trim().split(" ").filter(w=>w.length>2 && !/^(cooked|raw|lean|roasted|grilled|the|high|fiber)$/.test(w)).map(w=>w.replace(/s$/,""));
      const on = o => { try { const re = new RegExp(o,"i"); return fs.some(f=>re.test(normName(f))); } catch(e){ return false; } };
      const other = part => { const pw = words(part), ph = stepNounHits(part).filter(h=>!h.free); if(!ph.length) return false;
        const O = offeredRaw.split("|").filter(o=>o.trim() && ph.some(h=>h.re.test(o.toLowerCase()))).map(o=>({ o, n:words(o).filter(w=>pw.includes(w)).length }));
        const mx = Math.max(0, ...O.map(x=>x.n)); const full = words(fullText);
        return mx > 1 && !O.some(x=>x.n===mx && on(x.o)) && O.some(x=>on(x.o) && words(x.o).some(w=>!pw.includes(w) && full.includes(w))); };
      if(c.split(/,?\s+or\s+|,\s*/).filter(x=>x.trim()).every(other)) return false; }
    if(/\bregular pasta\b/i.test(c) && !fs.some(f=>/^pasta\b/i.test(f.name))) return false;
    return hs.some(h=>{ const q = (c.toLowerCase().slice(Math.max(0,h.start-8), h.start).match(/\b(cooked|raw|canned)\s*$/)||[])[1];
      return fs.some(f=>h.re.test(normName(f)) && (!q || new RegExp("\\b"+q+"\\b","i").test(f.name))); });
  };
  const COND = "(?:if (?:your plan lists |your pick (?:is|are) |your (?:"+STEP_ROLE+") includes? (?:the )?|your (?:"+STEP_ROLE+")(?: pick)? (?:is|are) |(?:it'?s|it is) (?:the )?|you chose |you eat |you'?re adding |you are adding |using |you have |(?=[^,;:]*? (?:is|are) your (?:"+STEP_ROLE+")))|for (?:the )?)([^,;:()]+?)(?: (?:is|are) your (?:"+STEP_ROLE+")(?: pick)?| as your (?:"+STEP_ROLE+"))?(?: instead)?(?: and you eat dairy)?,\\s*";
  const fixPronoun = (act, cond) => { const h = condHit(cond); if(!h) return act;
    return act.replace(/^((?:gently |just |simply )?[a-z-]+(?:(?:,\s*| and | then )[a-z-]+){0,2}) (them|it)\b/i, (m, v) => `${v} the ${h.txt}`)
      .replace(/^(?:it|they)\b(?=\s+(?:is|are|was|should|will|needs?|reads?|takes?|cooks?)\b)/i, `the ${h.txt}`); };
  const cap = s => s.replace(/^(\s*)([a-z])/, (m,a,b)=>a+b.toUpperCase());
  const clean = s => s.replace(/\(\s*[.,;]?\s*\)/g,"").replace(/ {2,}/g," ").replace(/ +([,.;:])/g,"$1").replace(/([,;:])\1+/g,"$1").replace(/,\s*\./g,".").replace(/;\s*\./g,".").replace(/:\s*\./g,".").trim();
  function settleConds(s){
    s = s.replace(new RegExp("\\s*\\(\\s*"+COND+"([^()]*)\\)", "gi"), (m, cond, act) => {
      const v = condTrue(cond); if(v===null) return m; return v ? " "+cap(fixPronoun(act, cond)).replace(/\s*$/,"") : ""; });
    const re = new RegExp("(^|[:;]\\s*)"+COND+"([^;]*?)(?=;|$)", "gi");
    const branches = []; s.replace(re, (m, lead, cond, act, off) => { branches.push({ m, lead, cond, act, off, v:condTrue(cond), fr:/^[:;\s]*for\b/i.test(m.slice(lead.length)) }); return m; });
    for(let i=branches.length-1;i>=0;i--) if(branches[i].fr && branches[i].v===null) branches.splice(i,1);
    if(!branches.length) return s;
    if(branches.some(b=>b.v===null)) return s;
    const trueN = branches.filter(b=>b.v).length;
    if(!trueN && !branches[0].lead.trim() && branches[0].off===0) return null;
    let outS = s, shift = 0, carry = "";
    branches.forEach(b=>{
      const at = b.off + shift;
      const h = condHit(b.cond);
      const lead = carry && b.v ? carry : b.lead;
      if(!b.v && /:/.test(b.lead)) carry = b.lead; else if(b.v) carry = "";
      let rep;
      if(!b.v) rep = "";
      else {
        const a = fixPronoun(b.act, b.cond);
        const named = h && (new RegExp("\\byour (?:"+STEP_ROLE+")\\b", "i").test(a) || stepNounHits(a).some(x=>x.w===h.w || (!x.free && !h.free && foodOf(x) && foodOf(x)===foodOf(h))));
        rep = lead + (h && (trueN>1 || !named) ? `for the ${h.txt}, ` : "") + a;
      }
      if(/^\s*$/.test(b.lead) && rep) rep = cap(rep);
      outS = outS.slice(0, at) + rep + outS.slice(at + b.m.length); shift += rep.length - b.m.length;
    });
    outS = outS.replace(/;\s*(?=;|$)/g, "").replace(/^\s*;\s*/, "");
    if(/^\s*[A-Z(]/.test(s)) outS = cap(outS);
    const endP = (s.match(/[.!?]\)?\s*$/)||[""])[0].trim();
    if(endP && !/[.!?]\)?\s*$/.test(outS)) outS = outS.replace(/\s*$/, "") + endP;
    return outS;
  }
  function roles(s){
    s = s.replace(/\s+as (?:the |your )(?:protein|carb|fat|produce|vegetable)( instead)?\b/gi, "$1");
    s = s.replace(new RegExp("\\bthe rest of your ("+STEP_ROLE+")\\b(\\s*\\([^)]*\\))?", "gi"), (m, role) => {
      const rest = stepRoleFoods(meal, role).filter(f=>!stepNounHits(fullText).some(h=>stepWordNames(h, f)));
      return rest.length ? "the rest of the " + joinNames(rest.map(stepName)) : "\u0002";
    });
    if(s.includes("\u0002")) return null;
    s = s.replace(new RegExp("\\b(your (?:"+STEP_ROLE+"))(?:,\\s*(?:the\\s+)?[a-z ,]+?(?= and (?:the )?[a-z]+\\b(?! (?:it|them)\\b))(?: and (?:the )?[a-z]+)?(?=[.;]|$)|\\s*\\([^)]*\\))", "gi"), "$1");
    return s.replace(ROLE_RE, (m, r1, r2) => {
      const foods = stepRoleFoods(meal, r1||r2);
      if(!foods.length) return r1 ? "\u0003" : m;
      const names = foods.map(stepName);
      const fresh = names.filter(n=>!new RegExp("\\b"+n.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\b","i").test(s));
      return (/^[A-Z]/.test(m) ? "The " : "the ") + joinNames(fresh.length ? fresh : names);
    }).replace(/, ([^,.;]+?),?\s+(?:and|or)\s+\u0003/g, " and $1")
      .replace(/,?\s+(?:and|or)\s+\u0003/g, "").replace(/\u0003,?\s*(?:and\s+)?/g, "");
  }
  function fatSwap(s){
    if(!cookFat) return s;
    const oil = stepName(cookFat);
    if(cookFats.length===1 && !/butter/i.test(cookFat.name)){
      const mine = cookFat.name.toLowerCase().replace(/ oil$/,"");
      s = s.replace(/\b(?:extra[- ]virgin\s+)?(olive|avocado|canola|vegetable|neutral)\s+oil\b/gi, (m, kind) =>
        kind.toLowerCase()===mine ? m : (/^[A-Z]/.test(m) ? oil.charAt(0).toUpperCase()+oil.slice(1) : oil));
    }
    if(cookFats.some(f=>/butter/i.test(f.name))) return s;
    return s.replace(/\b(melt(?:s|ing)?\s+)?((?:about )?half (?:of )?the |the rest of the |a (?:knob|pat|tablespoon|teaspoon|tbsp|tsp) of |a little |the |some )?((?:salted |unsalted )?(?<!(?:peanut|almond|cashew|nut|seed|sunflower|sesame|pecan|hazelnut|walnut|pistachio|macadamia|coconut|cocoa|apple|soy)[\s-])butter)\b(?! beans)/gi, (m, verb, qty, b, off, str) => {
      if(/\b(in place of|instead of|rather than|not|no|skip|swap)\s+(?:the\s+)?$/i.test(str.slice(Math.max(0, off-20), off))) return m;
      const v = verb ? (verb[0]==="M" ? "Heat " : "heat ") : "";
      const q = !qty ? (verb ? "the " : "") : /^a (knob|pat|tablespoon|teaspoon|tbsp|tsp) of /i.test(qty) ? (verb ? "the " : "a little ") : qty;
      return v + q + oil;
    });
  }
  function pruneRuns(s){
    const hs = stepNounHits(s); const groups = []; let g = [];
    hs.forEach(h=>{ const sep = g.length ? s.slice(g[g.length-1].end, h.start) : "";
      if(g.length && STEP_SEP_RE.test(sep) && /,|\b(and|or|plus)\b|&/.test(sep)) g.push(h); else { if(g.length>1) groups.push(g); g=[h]; } });
    if(g.length>1) groups.push(g);
    const split = [];
    groups.forEach(gr=>{ const seps = gr.slice(1).map((h,i)=>s.slice(gr[i].end, h.start));
      if(!seps.some(x=>/\bor\b/i.test(x)) || !seps.some(x=>/\band\b(?!\/)/i.test(x))){ split.push(gr); return; }
      let cur = [gr[0]]; seps.forEach((x,i)=>{ if(/\band\b(?!\/)/i.test(x)){ if(cur.length>1) split.push(cur); cur=[gr[i+1]]; } else cur.push(gr[i+1]); });
      if(cur.length>1) split.push(cur); });
    split.sort((a,b)=>a[0].start-b[0].start).reverse().forEach(gr=>{
      const seenF = new Set();
      const keepI = gr.map(h=>{ if(!keepable(h)) return false; const k = h.free ? "w:"+h.w : "f:"+((foodOf(h)||{}).id||h.w); if(seenF.has(k)) return false; seenF.add(k); return true; });
      if(!keepI.some(Boolean) || keepI.every(Boolean)) return;
      const mods = gr.map(h=>{ const pre = s.slice(0, h.start).match(STEP_MOD_RE); return pre ? h.start-pre[0].length : h.start; });
      const txt = gr.map((h,i)=>s.slice(mods[i], h.end).replace(/^(and\/or|and|or|plus|&)\s+/i,""));
      const conj = /\bor\b/i.test(s.slice(gr[gr.length-2].end, gr[gr.length-1].start)) ? "or" : "and";
      const parts = txt.filter((x,i)=>keepI[i]);
      const lead = (s.slice(mods[0], gr[0].start).match(new RegExp("^(?:(?:the|a|an|your|some)\\s+)?(?:"+STEP_MODPHRASE+"\\s+)?", "i"))||[""])[0];
      if(lead && !keepI[0] && !/^(the|a|an|your|some)\s/i.test(parts[0])) parts[0] = lead + parts[0];
      s = s.slice(0, mods[0]) + joinNames(parts, conj) + s.slice(gr[gr.length-1].end);
    });
    return s;
  }
  function pruneChoices(s0){
    const par = []; const masked = s0.replace(/\([^()]*\)/g, m => { par.push(m); return "\u0001"+(par.length-1)+"\u0001"; });
    return choices(masked).replace(/\u0001(\d+)\u0001/g, (m,i)=>par[+i]);
  }
  function choices(s){
    const ci = s.lastIndexOf(":", s.search(/,?\s+or\s/i));
    if(ci > 0){ const head = s.slice(0, ci+1), rest = s.slice(ci+1); const lead = rest.match(/^\s*/)[0]; return head + lead + choices(rest.slice(lead.length)); }
    const endP = (s.match(/[.!?]\s*$/)||[""])[0]; if(endP) s = s.slice(0, s.length-endP.length);
    const segs = s.split(new RegExp("(,\\s+|\\s+(?=or\\s+(?:(?:just|simply|instead)\\s+)?(?:(?:"+STEP_VERB+")\\b|(?:a|an|the|some)\\s)))", "i"));
    const pieces = []; for(let i=0;i<segs.length;i+=2) pieces.push({ txt:segs[i], sep:segs[i+1]||"" });
    const act = new RegExp("^or\\s+(?:(?:just|simply|instead)\\s+)?(?:(?:"+STEP_VERB+")\\b|(?:a|an|the|some)\\s)", "i");
    let lastOr = -1; pieces.forEach((p,i)=>{ if(act.test(p.txt)) lastOr = i; });
    if(lastOr < 1) return s + endP;
    const words = t => t.replace(/\([^)]*\)/g,"").split(/\s+/).filter(Boolean).length;
    let first = lastOr; while(first>0 && !/[:(]\s*$/.test(pieces[first-1].txt) && words(pieces[first-1].txt)<=16 && first>lastOr-3) first--;
    const run = pieces.slice(first, lastOr+1);
    const bad = run.map(p=>{ const hs = stepNounHits(p.txt).filter(h=>!h.free && !soft(h)); return hs.length>0 && !hs.some(onList); });
    if(!bad.some(Boolean) || bad.every(Boolean)) return s + endP;
    const kept = run.filter((p,i)=>!bad[i]).map(p=>p.txt.replace(/^or\s+/i,""));
    const rebuilt = kept.length===1 ? kept[0] : kept.slice(0,-1).join(", ")+", or "+kept[kept.length-1];
    const before = pieces.slice(0, first).map(p=>p.txt+p.sep).join(""), after = pieces.slice(lastOr+1).map(p=>p.txt+p.sep).join("");
    return before + rebuilt + (after ? run[run.length-1].sep + after : "") + endP;
  }
  function pruneParens(s){
    return s.replace(/\s*\(([^()]*)\)/g, (m, inner) => {
      const parts = inner.split(/;\s*/); if(parts.length < 2) return m;
      const keep = parts.filter(p=>{ const hs = stepNounHits(p).filter(h=>!h.free && !soft(h)); return !hs.length || hs.some(onList); });
      if(keep.length===parts.length) return m;
      return keep.length ? m.replace(inner, keep.join("; ")) : "";
    });
  }
  function pruneClauses(s0){
    const par = []; const s = s0.replace(/\([^()]*\)/g, m => { par.push(m); return "\u0001"+(par.length-1)+"\u0001"; });
    const unmask = x => x.replace(/\u0001(\d+)\u0001/g, (m,i)=>par[+i]);
    const parts = s.split(new RegExp("(;\\s+|,?\\s+(?:and|then|and then)\\s+(?=(?:"+STEP_VERB+")\\b)|,\\s+(?=(?:"+STEP_VERB+")\\b))", "i"));
    if(parts.length < 3) return s0;
    const cl = []; for(let i=0;i<parts.length;i+=2) cl.push({ txt:parts[i], sep:parts[i-1]||"" });
    const bad = cl.map(c=>{ const hs = stepNounHits(c.txt).filter(h=>!h.free && !soft(h)); return hs.length>0 && !stepNounHits(c.txt).some(onList); });
    if(!bad.some(Boolean) || bad.every(Boolean)) return s0;
    let outS = ""; let started = false;
    cl.forEach((c,i)=>{ if(bad[i]) return; outS += started ? c.sep + c.txt : cap(c.txt.replace(/^(?:and|then)\s+/i,"")); started = true; });
    const endP = (s.match(/[.!?]\s*$/)||[""])[0].trim();
    return unmask(/[.!?]\s*$/.test(outS) ? outS : outS.replace(/\s*$/, "") + endP);
  }
  const ONE_VERB = { are:"is", were:"was", do:"does", go:"goes", come:"comes", char:"chars", soften:"softens", turn:"turns", release:"releases" };
  const MANY = { tomato:"tomatoes", onion:"onions", cucumber:"cucumbers", "bell pepper":"bell peppers", potato:"potatoes", "sweet potato":"sweet potatoes" };
  const ones = [...new Set(fs.map(f=>stepName(f)).filter(n=>!/s$/i.test(n) || /couscous|asparagus|hummus/i.test(n)).filter(n=>!/^shrimp/i.test(n)))];
  function agree(s){
    ones.forEach(n=>{ s = s.replace(new RegExp("(^|[.;:,(]\\s*|\\b(?:until|because|though|before|while|and|when|once)\\s+)(the\\s+)?("+n.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+") ("+Object.keys(ONE_VERB).join("|")+")\\b([^.;:,]*)", "gi"), (m, lead, the, name, verb, rest, off, str) => {
      if(!the && (/^and/i.test(lead) || !/^(are|were|soften)$/i.test(verb))) return m;
      if(/^and/i.test(lead)){ const cl = str.slice(0, off).split(/[.;:,]|\b(?:until|because|though|before|while|so)\b/).pop(); if(!/\b(is|are|splits?|thins?|turns?|goes)\b/i.test(cl)) return m; }
      const many = MANY[name.toLowerCase()];
      if(many) return lead + (the||"") + (/^[A-Z]/.test(name) ? many.charAt(0).toUpperCase()+many.slice(1) : many) + " " + verb + rest;
      return lead + (the||"") + name + " " + ONE_VERB[verb.toLowerCase()] + rest.replace(/^( (?:or|but) )(wilt|stay)\b/, "$1$2s").replace(/\btheir\b/g, "its"); }); });
    return s;
  }
  const steps = String(text).split(/\n+/);
  const out = [];
  steps.forEach(step=>{
    const parts = step.split(/\s(?=(?<![\d\/])\d{1,2}[.)]\s)/);
    parts.forEach(part=>{
      const num = (part.match(/^\s*(\d{1,2}[.)])\s+/)||[])[1] || "";
      const body = num ? part.replace(/^\s*\d{1,2}[.)]\s+/, "") : part;
      const kept = [];
      body.split(/(?<=[.!?])\s+(?=[A-Z(])/).forEach(s0=>{
        let s = s0;
        const alt = s.match(/^\(?\s*for (?:a|the) (?:fully )?(vegan|vegetarian|plant-based|dairy-free)\b/i);
        if(alt){ const k = alt[1].toLowerCase();
          const mine = k==="vegan"||k==="plant-based" ? diet==="vegan" : k==="vegetarian" ? /^(vegetarian|vegan|ovo)$/.test(diet) : !dairyOn;
          if(!mine) return; }
        s = s.replace(/\s*\((if (it'?s|it is|that'?s|that is) (your|what your plan lists)[^)]*|if your plan lists (it|them)[^)]*|if (it'?s|it is) your \w+)\)/gi, "")
             .replace(/;?\s*otherwise [^.;]*\byour (protein|carb|fat|produce|vegetable)\b[^.;]*/gi, "")
             .replace(/\s+if your plan lists (it|them)( as (the |your )?[a-z]+)?( and you eat dairy)?/gi, "")
             .replace(/\b(the|a) ([a-z]+) your plan lists\b/gi, "$1 $2 on your list");
        s = s.replace(new RegExp("\\s+if you chose [a-z ]+? as your (?:"+STEP_ROLE+")\\b", "gi"), "");
        s = settleConds(s); if(s===null) return;
        s = roles(s); if(s===null) return;
        s = fatSwap(s);
        { const hs = stepNounHits(s), ci = s.indexOf(":");
          if(ci>0){ const tail = hs.filter(h=>h.start>ci);
            if(tail.length>=2 && !/[a-z]/i.test(s.slice(tail[tail.length-1].end).replace(/[.!?)]/g,"").replace(/\s/g,""))
              && new RegExp("^[\\s:]*(?:"+STEP_MOD+"\\s+)*$","i").test(s.slice(ci, tail[0].start))
              && tail.every((h,i)=> i===0 || STEP_SEP_RE.test(s.slice(tail[i-1].end, h.start))))
              s = s.slice(0, ci) + s.slice(tail[tail.length-1].end); } }
        s = pruneParens(s);
        s = pruneRuns(s);
        s = pruneChoices(s);
        s = pruneClauses(s);
        const hs = stepNounHits(s), hard = hs.filter(h=>!h.free && !soft(h));
        if(hard.length && !hs.some(onList)) return;
        s = agree(clean(s)); if(s && !/^[.,;:!?)]+$/.test(s)) kept.push(s);
      });
      if(kept.length) out.push({ num, body: kept.join(" ") });
    });
  });
  if(!out.length) return fitAmounts(text, meal, servings);
  let n = 0;
  const lines = out.map(o=>o.num ? `${++n}${o.num.slice(-1)} ${o.body}` : o.body);
  return fitAmounts(lines.join(/\n/.test(String(text)) ? "\n" : " "), meal, servings);
}
function planSteps(text, meal, servings){ return safeMeal(listSteps(text, meal, servings), meal); }
function listSteps(text, meal, servings){
  if(meal && meal.cook && meal.cook.verbatim) return text ? fitStorageDays(planText(text, meal, true), meal) : text;
  let out = fitSteps(planText(text, meal, true), meal, servings);
  if(!out || !meal || !(meal.items||[]).length) return out;
  out = fitBatchCounts(out, meal, servings);
  out = fitStorageDays(out, meal);
  return weighSoakedDry(ensureCookSteps(out, meal), meal, servings);
}
function weighSoakedDry(text, meal, servings){
  const n = Math.max(1, servings||1), grams = new Map();
  (meal.items||[]).forEach(it=>{ const f = FOOD_BY_ID[it.id]; if(f && /^(couscous|bulgur), cooked/i.test(f.name)) grams.set(f, (grams.get(f)||0) + it.grams); });
  let out = String(text);
  grams.forEach((g, f)=>{ const y = window.OB_COOK_YIELD && window.OB_COOK_YIELD[f.name]; if(!y) return;
    const w = f.name.split(",")[0].toLowerCase(), dry = Math.round(g*y.factor), on = `${Math.round(g)}g cooked on your list`;
    const say = n>1 ? `Measure the ${w} dry: ${dry*n}g dry for all ${n} containers (${dry}g each, which is the ${on}).` : `Measure the ${w} dry: ${dry}g dry is the ${on}.`;
    const end = n>1 ? "Divide it evenly between them, whatever it weighs once cooked." : "Eat all of it, whatever it weighs once cooked.";
    const parts = out.split(/(\n+|\s+(?=(?<![\d\/])\d{1,2}[.)]\s+[A-Z]))/);
    const at = parts.findIndex(l=>new RegExp("\\b"+w+"\\b","i").test(l) && /water/i.test(l)); if(at < 0) return;
    parts[at] = parts[at].replace(/(\bthen [^.,;]*)?, (fluff it(?: with a fork)?)(?:,? and|, then) weigh (?:it|the \w+) cooked\b/i, (m, t, v)=>t ? `${t} and ${v}` : `, then ${v}`).replace(/,? (?:and|then) weigh (?:it|the \w+) cooked\b/i, "")
      .replace(/\bWeigh (?:it|the \w+) cooked, then ([a-z])/i, (m, c)=>c.toUpperCase()).replace(/\s*\bWeigh (?:it|the \w+) cooked\.?/i, "").replace(/\s*$/, "") + " " + end;
    const num = (parts[at].match(/^\s*\d{1,2}[.)]\s*/) || [""])[0], sn = parts[at].slice(num.length).split(/(?<=[.!?])\s+(?=[A-Z])/);
    let k = sn.findIndex(x=>/water/i.test(x) && new RegExp("\\b"+w+"\\b","i").test(x)); if(k < 0) k = sn.findIndex(x=>/water/i.test(x));
    sn.splice(k, 0, say); parts[at] = num + sn.join(" ");
    out = parts.join(""); });
  return out;
}
const AMT_QTY = "(\\d+\\s+\\d\\/\\d|\\d+\\/\\d+|\\d+(?:\\.\\d+)?\\s*[½¼¾⅓⅔]?|[½¼¾⅓⅔]|half an?|an?|one|two|three)";
const AMT_UNIT = "(tablespoons?|tbsps?|teaspoons?|tsps?|cups?|oz|ounces?)\\b(?:\\.(?=\\s+[a-z]))?(?!\\s+each\\b)";
const AMT_NOT_FOOD = "(?!\\s+(?:vinegar|flour|wine|milk|syrup|paste|powder|sauce|juice|water|extract|seeds?|oil|butter|cakes?|noodles?|zest|starch)\\b)";
function sentenceAround(str, i){
  const head = str.slice(0, i), end = /[.!?;](?=\s)|\n/g; let st = 0, m;
  while((m = end.exec(head))) st = m.index + 1;
  const tail = str.slice(i).match(/^[^\n]*?(?:[.!?;](?=\s|$)|$)/m);
  return head.slice(st) + (tail ? tail[0] : "");
}
function amtValue(q){
  q = String(q).trim().toLowerCase();
  const U = {"½":0.5, "¼":0.25, "¾":0.75, "⅓":1/3, "⅔":2/3};
  if(/^half/.test(q)) return 0.5;
  if(/^(an?|one)$/.test(q)) return 1;
  if(q==="two") return 2; if(q==="three") return 3;
  let m = q.match(/^(\d+)\s+(\d)\/(\d)$/); if(m) return +m[1] + m[2]/m[3];
  m = q.match(/^(\d+)\/(\d+)$/); if(m) return m[1]/m[2];
  m = q.match(/^(\d+(?:\.\d+)?)?\s*([½¼¾⅓⅔])?$/); if(m && (m[1] || m[2])) return (+m[1]||0) + (m[2] ? U[m[2]] : 0);
  return NaN;
}
function tbspGrams(f){
  if(/^butter|^ghee/i.test(f.name)) return 14.2;
  if(f.cat==="Fats & Oils") return 13.5;
  const p = (f.portions||[]).find(x=>/\btbsp\b|tablespoon/i.test(x.label)); if(p) return p.grams/(parseLeadQty(p.label)||1);
  const q = (f.portions||[]).find(x=>/\btsp\b|teaspoon/i.test(x.label)); if(q) return 3*q.grams/(parseLeadQty(q.label)||1);
  return 0;
}
function fitAmounts(text, meal, servings){
  if(!text || !meal) return text;
  const n = Math.max(1, servings||1), listed = new Map();
  (meal.items||[]).forEach(it=>{ const f=FOOD_BY_ID[it.id]; if(f && !f.recipe) listed.set(f, (listed.get(f)||0) + it.grams); });
  const fats = [...listed.keys()].filter(isCookFat);
  const rest = /\b(the rest|remaining|remainder|leftover)\b/i.test(text);
  let s = String(text);
  for(const [f, g] of listed){
    const tb = tbspGrams(f);
    const cupP = (f.portions||[]).find(x=>/^1 cup\b/i.test(x.label)), cupG = cupP ? cupP.grams : 0;
    const per = u => /^(tab|tbsp)/i.test(u) ? tb : /^(tea|tsp)/i.test(u) ? tb/3 : /^cup/i.test(u) ? cupG : /^(oz|ounce)/i.test(u) ? 28.35 : 0;
    const names = [stepName(f).toLowerCase()];
    if(isCookFat(f) && fats.length===1) names.push(/^butter|^ghee/i.test(f.name) ? "butter" : "oil");
    const nameRe = names.map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|");
    const re = new RegExp("(?<![\\w/.])"+AMT_QTY+"\\s+"+AMT_UNIT+"(\\s+(?:of\\s+)?(?:the\\s+|your\\s+)?(?:(?!(?:and|or|with|plus|to|in|on|for|then|over|into)\\b)[a-z-]+\\s+){0,2}?(?:"+nameRe+")s?\\b"+AMT_NOT_FOOD+")", "gi");
    const rawAmt = (str, i) => /cooked/i.test(f.name) && /\b(dry|uncooked|raw)\b/i.test(sentenceAround(str, i));
    const hits = [...s.matchAll(re)].filter(m=>!rawAmt(s, m.index)).map(m=>({ q:amtValue(m[1]), g1:per(m[2]), spoon:/^(tab|tbsp|tea|tsp)/i.test(m[2]) }))
      .filter(h=>isFinite(h.q) && h.q>0 && h.g1>0);
    if(!hits.length) continue;
    const sum = hits.reduce((a,h)=>a + h.q*h.g1, 0);
    const want = g*n*(rest ? 0.5 : 1);
    const over = sum > want*1.33, under = sum < want*0.75;
    const main = /^(Grains & Starches|Legumes|Protein|Seafood)$/.test(f.cat) && hits.length===1 && !hits[0].spoon;
    if(!over && !(under && !rest && ((isCookFat(f) && hits.every(h=>h.spoon)) || main))) continue;
    const k = want/sum;
    s = s.replace(re, (all, q, unit, tail, off, str) => {
      const v = amtValue(q), g1 = per(unit); if(!isFinite(v) || v<=0 || !g1 || rawAmt(str, off)) return all;
      const grams = v*g1*k, word = /^(tablespoon|teaspoon|ounce)/i.test(unit);
      if(/^(oz|ounce)/i.test(unit)){ const qty = fmtQty(grams/28.35); return qty+" "+(word ? "ounce"+(/^(1|½|¼|¾)$/.test(qty) ? "" : "s") : "oz")+tail; }
      if(/^cup/i.test(unit)){ const qty = fmtQty(grams/cupG, true); return qty+" cup"+(/^(1|½|¼|¾|⅓|⅔)$/.test(qty) ? "" : "s")+tail; }
      const big = grams >= tb*0.95, qty = fmtQty(big ? grams/tb : grams/(tb/3));
      const u = big ? (word ? "tablespoon" : "tbsp") : (word ? "teaspoon" : "tsp");
      return qty+" "+u+(word && !/^(1|½|¼|¾|⅓|⅔)$/.test(qty) ? "s" : "")+tail;
    });
  }
  return scaleUnlistedAmounts(s, meal, n, [...listed.keys()]);
}
function scaleUnlistedAmounts(s, meal, n, listed){
  const makes = meal && meal.cook && +meal.cook.makes;
  if(!makes || !n || n===makes) return s;
  const k = n/makes;
  const names = listed.map(f=>stepName(f).toLowerCase()).concat(listed.some(isCookFat) ? ["oil","butter"] : []);
  const nameRe = names.length ? new RegExp("^\\s*(?:of\\s+)?(?:the\\s+|your\\s+)?(?:[a-z-]+\\s+){0,2}?(?:"+names.map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")+")s?\\b", "i") : null;
  const re = new RegExp("(?<![\\w/.])"+AMT_QTY+"\\s+"+AMT_UNIT, "gi");
  return String(s).split("\n").map(line => line.split(/(?<=[.!?;])\s+/).map(sent => {
    if(/\b(each|per|every|apiece)\b/i.test(sent)) return sent;
    return sent.replace(re, (all, q, unit, off, str) => {
      const tail = str.slice(off + all.length, off + all.length + 60);
      if(nameRe && nameRe.test(tail)) return all;
      if(/^(an?|one|two|three|half an?)$/i.test(String(q).trim())) return all;
      const v = amtValue(q); if(!isFinite(v) || v<=0) return all;
      const word = /^(tablespoon|teaspoon|ounce)/i.test(unit);
      let x = v*k;
      if(/^cup/i.test(unit)){ const qty = fmtQty(x, true); return qty+" cup"+(/^(1|½|¼|¾|⅓|⅔)$/.test(qty) ? "" : "s"); }
      if(/^(oz|ounce)/i.test(unit)){ const qty = fmtQty(x); return qty+" "+(word ? "ounce"+(/^(1|½|¼|¾)$/.test(qty) ? "" : "s") : "oz"); }
      let tsp = /^(tea|tsp)/i.test(unit) ? x : x*3;
      const big = tsp >= 2.95, qty = fmtQty(big ? tsp/3 : tsp);
      const u = big ? (word ? "tablespoon" : "tbsp") : (word ? "teaspoon" : "tsp");
      return qty+" "+u+(word && !/^(1|½|¼|¾|⅓|⅔)$/.test(qty) ? "s" : "");
    });
  }).join(" ")).join("\n");
}
function splitSteps(text){
  const t = String(text);
  let parts = t.split(/\n+/).map(x=>x.trim()).filter(Boolean);
  if(parts.length < 3){ const dot = t.split(/\s*(?=(?<![\d\/])(?<![Ss]tep\s)\d{1,2}\.\s)/).map(x=>x.trim()).filter(Boolean); if(dot.length > parts.length) parts = dot; }
  if(parts.length < 3){ const par = t.split(/\s*(?=(?:^|(?<=[.!?:]\s))\d{1,2}\)\s)/).map(x=>x.trim()).filter(Boolean); if(par.length > parts.length) parts = par; }
  return parts;
}
const stepsNumbered = parts => parts.length >= 3 && parts.filter(x=>/^\d{1,2}[.)]\s/.test(x)).length >= parts.length - 1;
const stripStepNo = x => x.replace(/^\d{1,2}[.)]\s*/,"");
function sentenceSteps(text){
  const out = [];
  String(text).split(/(?<=[.!?])(?<!\b(?:e\.g|i\.e|approx|vs|etc)\.)\s+(?=[A-Z0-9])/).map(x=>x.trim()).filter(Boolean)
    .forEach(x => { if(out.length && x.length < 30) out[out.length-1] += " " + x; else out.push(x); });
  return out;
}
function stepList(text){
  if(!text) return "";
  let parts = splitSteps(text);
  const numbered = parts.length >= 2 && parts.every(x=>/^\d{1,2}[.)]\s/.test(x));
  if(parts.length < 3 && !numbered && !/(^|\s)\d{1,2}[.)]\s/.test(String(text))){ const ss = sentenceSteps(text); if(ss.length >= 3) parts = ss; }
  if(parts.length < 3 && !numbered) return esc(text);
  return `<ol class="steps">${parts.map(x=>`<li>${esc(stripStepNo(x))}</li>`).join("")}</ol>`;
}
const COUNT_NOUN = "(containers?|jars?|servings?|bowls?|portions?|boxes|packets?|bags?|tubs?|wraps?|burritos?|muffins?|bites|balls|bars|meals?|lunches|dinners|breakfasts|squares|wedges|slices|pieces|patties|fillets|(?:small|tiny|sauce|dip|lidded) cups)";
const COUNT_MOD = "(?:of\\s+(?:the|your)\\s+)?(?:(?:equal|even|small|large|tiny|single-serve|single-serving|lidded|glass|meal|meal-prep|pint|half-pint|quart|wide-mouth|mason|zip|zip-top|freezer|shallow|foil|8 to 12 oz|16 oz)\\s+){0,3}";
const NUM_WORD = { three:3, four:4, five:5, six:6, seven:7, eight:8 };
function fitBatchCounts(s, meal, servings){
  const n = Math.max(1, servings||1), makes = meal && meal.cook && +meal.cook.makes;
  if(!makes || n===makes) return s;
  const word = Object.keys(NUM_WORD).find(w=>NUM_WORD[w]===makes);
  const numRe = word ? `(?:${makes}|${word})` : String(makes);
  const FRAC = { 3:["a third","one third","1/3"], 4:["a quarter","one quarter","1/4"], 5:["a fifth","one fifth","1/5"], 6:["a sixth","one sixth","1/6"], 7:["a seventh"], 8:["an eighth"] };
  const share = FRAC[n] ? FRAC[n][0] : null;
  if(FRAC[makes] && share){
    const fracRe = new RegExp("\\b("+FRAC[makes].map(x=>x.replace("/","\\/")).join("|")+")(\\s+of\\b)", "gi");
    s = String(s).split("\n").map(line => line.split(/(?<=[.!?])\s+/).map(sent =>
      /\b(each|every|per)\b|\bcontainers?\b|\bjars?\b|\bboxes\b|\bbowls?\b/i.test(sent)
        ? sent.replace(fracRe, (m, f, of) => (/^[A-Z]/.test(f) ? share.charAt(0).toUpperCase()+share.slice(1) : share) + of) : sent).join(" ")).join("\n");
  }
  return String(s)
    .replace(new RegExp("(?<![\\d/.])"+numRe+"(\\s+"+COUNT_MOD+COUNT_NOUN+"\\b)", "gi"), (m, tail) => n + tail)
    .replace(new RegExp("(?<![\\d/.])"+(2*makes)+"(\\s+"+COUNT_MOD+COUNT_NOUN+"\\b[^.;\\n]{0,40}?\\((?:two|2) (?:per|for each|a) (?:serving|container|jar|box)\\))", "gi"), (m, tail) => (2*n) + tail)
    .replace(new RegExp("\\b(makes|yields|fills)\\s+"+numRe+"\\b(?!\\s*(?:to|-)\\s*\\d)", "gi"), (m, v) => v + " " + n)
    .replace(new RegExp("\\(\\s*"+numRe+"\\s+total\\s*\\)", "gi"), `(${n} total)`);
}
function fitStorageDays(s, meal){
  if(!meal || !(meal.items||[]).length) return s;
  const st = mealStorage(meal); if(!st || !st.fridgeDays) return s;
  const D = st.fridgeDays;
  const unit = (n, w) => n===1 ? w.replace(/(day|month)s\b/i, "$1") : w.replace(/\b(day|month)\b/i, "$1s");
  let out = String(s)
    .replace(/(\b(?:fridge|refrigerat\w*)\b[^.;:\n]{0,40}?)(?<![\d/.])\d{1,2}(?:\s*(?:to|-)\s*\d{1,2})?(\s*days?\b)/gi, (m, a, b) => a + D + unit(D, b))
    .replace(/(?<![\d/.])\d{1,2}(?:\s*(?:to|-)\s*\d{1,2})?(\s*days?)(\s+(?:in\s+the\s+(?:fridge|refrigerator)|refrigerated|chilled))/gi, (m, b, c) => D + unit(D, b) + c)
    .replace(/\b(not (?:eaten|eat|reach))\s+by\s+day\s+\d{1,2}\b/gi, (m, a) => `${a} within ${D} day${D===1?"":"s"} of cooking`);
  if(st.freezeOk && st.freezeMonths)
    out = out.replace(/(\bfreez\w*\b[^.;:\n]{0,30}?)(?<![\d/.])\d{1,2}(?:\s*(?:to|-)\s*\d{1,2})?(\s*months?\b)/gi, (m, a, b) => a + st.freezeMonths + unit(st.freezeMonths, b));
  const S = prepSchedule(), ck = S ? prepCookOfDay(S, prepDayOfMeal(meal)) : null;
  if(ck && Math.max(...ck.days) - ck.day <= D)
    out = out.replace(/;\s*freeze on the cook day any container not eaten within \d+ days? of cooking(?=[.;\n]|$)/gi, "")
      .replace(/(^|[.!?]\s+)Freeze on the cook day any container not eaten within \d+ days? of cooking\.[ \t]*/gim, "$1");
  return out;
}
const COOK_HOWTO = [
  [/\bground\b.*\b(chicken|turkey)\b|\b(chicken|turkey)\b.*\bground\b/i, "heat a large skillet over medium-high with a little oil, add the meat in one layer and leave it 2 minutes to brown before breaking it up. Cook 6 to 8 minutes more, stirring, until no pink is left and it reads 165F. Salt it as it cooks."],
  [/^chicken breast/i, "pat it dry and season it with salt and pepper. Sear it in a hot pan over medium-high with a little oil, 5 to 7 minutes a side (or roast it at 425F, 18 to 22 minutes), until it reads 165F in the thickest part. Rest it 5 minutes before slicing so the juices stay in the meat. The list weighs it cooked."],
  [/^chicken leg quarters/i, "season them with salt and pepper and roast them at 425F, 35 to 45 minutes, until they read 165F near the bone and the skin is browned. Rest them 5 minutes, then pull the meat off the bone. The list weighs the cooked meat only, without the skin or bone."],
  [/^chicken (thigh|drumstick|leg)/i, "season it with salt and pepper and roast it at 425F, 25 to 35 minutes, until it reads 165F at the bone and the skin is browned. Rest it 5 minutes. The list weighs it cooked."],
  [/^turkey (breast|thigh)/i, "season it and roast it at 375F, 45 to 60 minutes for a 2 lb piece, until it reads 165F in the thickest part. Rest it 10 minutes before slicing. The list weighs it cooked."],
  [/^duck/i, "score the skin, season it, and start it skin-side down in a cold pan over medium, 8 to 10 minutes, until the fat renders and the skin is crisp; turn it and cook until it reads 165F. Rest it 5 minutes and slice it."],
  [/\bground\b.*\b(beef|bison|lamb|pork|venison)\b|\b(beef|bison|lamb|pork|venison)\b.*\bground\b/i, "heat a large skillet over medium-high, add the meat in one layer and leave it 2 to 3 minutes to brown before breaking it up. Cook 5 to 7 minutes more, stirring, until no pink is left and it reads 160F. Salt it as it cooks and drain off any fat."],
  [/^(beef sirloin|ribeye|lamb loin chop|pork chop)/i, "pat it dry and season it with salt and pepper. Sear it in a very hot pan, 3 to 5 minutes a side, until it reads 145F in the thickest part, then rest it 3 to 5 minutes before slicing. The list weighs it cooked."],
  [/^beef tenderloin/i, "season it and sear it in a very hot pan on all sides, 6 to 8 minutes, then roast it at 425F, 15 to 20 minutes, until it reads 145F. Rest it 10 minutes before slicing. The list weighs it cooked."],
  [/^beef, top round/i, "season it and roast it at 325F, about 20 to 25 minutes per pound, until it reads 145F; rest it 10 minutes and slice it thin against the grain, which keeps a lean cut tender. The list weighs it cooked."],
  [/^pork tenderloin/i, "season it, sear it in a hot pan on all sides, 5 to 6 minutes, then roast it at 425F, 12 to 18 minutes, until it reads 145F. Rest it 5 minutes and slice it. The list weighs it cooked."],
  [/^bacon/i, "lay it in a cold skillet and cook it over medium, 8 to 10 minutes, turning once, until crisp. Drain it on paper towels."],
  [/^shrimp/i, "pat it dry and season it. Cook it in a hot pan over medium-high, 1 to 2 minutes a side, until pink, opaque and curled into a C (an O is overcooked); it reads 145F."],
  [/^scallops/i, "pat them very dry, season them, and sear them in a very hot pan, 2 minutes a side, until browned outside and just opaque inside (145F)."],
  [/^(mussels|oysters)/i, "scrub them, discard any that are open and stay open when tapped, and steam them covered in a little simmering liquid, 5 to 7 minutes, until the shells open. Throw away any that stay shut."],
  [/^(crab|lobster)/i, "it is usually sold already cooked: steam it 4 to 5 minutes to heat it through, or serve it cold.", "The"],
  [/^octopus/i, "simmer it gently in salted water, 45 to 60 minutes, until a knife slides in easily, then slice it and sear it 2 minutes a side in a hot pan."],
  [/^(cod|haddock|pollock|tilapia|halibut|snapper|flounder|trout|salmon|mackerel|tuna)/i, "pat it dry and season it. Roast it at 400F, 10 to 14 minutes (or pan-sear it 3 to 4 minutes a side), until it reads 145F and flakes easily with a fork. The list weighs it cooked."],
  [/^edamame/i, "boil it from frozen, 4 to 5 minutes (5 to 6 in the pod), drain it and salt it."],
  [/^white rice/i, "rinse it until the water runs clear, then put it in a pot with 1 1/2 cups of water per cup of rice and a pinch of salt. Bring it to a boil, cover, and simmer on the lowest heat 18 minutes. Rest it 5 minutes off the heat and fluff it. Weigh it cooked."],
  [/^brown rice/i, "rinse it, then simmer it covered in 2 cups of water per cup of rice with a pinch of salt, 40 to 45 minutes, until the water is absorbed and the grains are tender. Rest it 10 minutes off the heat and fluff it. Weigh it cooked."],
  [/^wild rice/i, "simmer it in 3 cups of water per cup of rice, 45 to 55 minutes, until the grains split and are tender; drain any extra water. Weigh it cooked."],
  [/^quinoa/i, "rinse it well (that washes off its bitter coating), then simmer it covered in 2 cups of water per cup of quinoa, 15 minutes, until the water is absorbed. Rest it 5 minutes and fluff it. Weigh it cooked."],
  [/^barley/i, "simmer it in 3 cups of water per cup of barley with a pinch of salt, 25 to 30 minutes, until tender but still chewy; drain it. Weigh it cooked."],
  [/^bulgur/i, "pour 1 1/2 cups of boiling water over each cup of bulgur, cover, and let it stand 15 to 20 minutes until tender; fluff it with a fork. Weigh it cooked."],
  [/^couscous/i, "pour 1 1/4 cups of boiling water over each cup of couscous, cover, and let it stand 5 minutes; fluff it with a fork. Weigh it cooked."],
  [/^millet/i, "toast it in the dry pot 2 minutes, then simmer it covered in 2 cups of water per cup of millet, 18 to 20 minutes. Rest it 10 minutes and fluff it. Weigh it cooked."],
  [/^buckwheat/i, "simmer it covered in 2 cups of water per cup of groats, 12 to 15 minutes, until tender; drain any extra water. Weigh it cooked."],
  [/^grits/i, "bring 4 cups of salted water per cup of grits to a boil, whisk the grits in, and simmer 15 to 20 minutes, stirring often, until thick and creamy."],
  [/^oats/i, "simmer rolled oats in 2 cups of water per cup of oats, 5 minutes, stirring (steel-cut take 25 to 30), until creamy. Weigh them cooked."],
  [/^(chickpea|edamame) pasta/i, "cook it in plenty of salted boiling water, 6 to 8 minutes, until just tender; it goes from done to mushy fast, so taste it early. Drain it. Weigh it cooked."],
  [/pasta/i, "cook it in plenty of salted boiling water until just tender with a little bite, 8 to 11 minutes (check the package). Drain it. Weigh it cooked."],
  [/^potato/i, "scrub it, prick it a few times, and bake it at 400F, 45 to 60 minutes, until a knife slides in with no resistance (or microwave it 5 to 8 minutes, turning once). The list weighs the cooked flesh."],
  [/^sweet potato/i, "scrub it, prick it a few times, and bake it at 400F, 45 to 55 minutes, until soft all the way through (or microwave it 5 to 8 minutes, turning once). Weigh it cooked."],
  [/^lentils/i, "rinse them (no soaking needed) and simmer them in 3 cups of water per cup of lentils, 18 to 25 minutes for brown or green and 12 to 15 for red, until tender; drain them. Weigh them cooked."],
  [/^split peas/i, "rinse them and simmer them in 3 cups of water per cup of peas, 25 to 40 minutes, until soft. Weigh them cooked."],
  [/^green peas/i, "cook them from frozen, 3 to 4 minutes in boiling water or the microwave, and drain them."],
  [/^kidney beans/i, "canned ones need only draining and rinsing. From dry, soak them overnight, boil them hard for 10 minutes (raw kidney beans carry a toxin that a hard boil destroys), then simmer 60 to 90 minutes until tender.", "The"],
  [/^(black|navy|pinto|white|lima) beans|^black-eyed peas|^chickpeas|^soybeans/i, "canned ones need only draining and rinsing (that washes off most of the added salt). From dry, soak them overnight, then simmer 60 to 90 minutes until tender.", "The"],
];
const READY_LEGUME = /^(black|navy|pinto|white|lima|kidney) beans|^black-eyed peas|^chickpeas|^soybeans/i;
const COOK_CATS = /^(Protein|Seafood|Grains & Starches|Legumes)$/;
const COOK_FORM = /\b(cooked|baked|grilled|roasted|boiled|broiled|steamed)\b/i;
const COOK_VERB_RE = /\b(cook|cooks|bake|bakes|roast|roasts|sear|sears|grill|grills|simmer|simmers|boil|boils|poach|poaches|brown|browns|saute|sautes|sauté|sautés|air-?fry|air-?fries|steam|steams|braise|braises|stir-?fry|stir-?fries|fry|fries|pan-?fry|scramble|scrambles|crisp|crisps|char|chars|griddle|griddles|slow cook|pressure cook|steep|steeps|boiling water)\b(?!\s+(?:days?|date))/i;
const COOK_MOD = /^(ground|breast|thigh|thighs|drumstick|leg|quarters|lean|loin|chop|cooked|baked|flesh|white|brown|wild|whole|wheat|sweet|black|green|navy|pinto|kidney|lima|split|atlantic|farmed|sockeye|rainbow|king|alaska|yellowfin|top|round|steak|groats|only|meat)$/i;
function cookHowTo(f){
  const n = f.name.toLowerCase().replace(/,/g, "");
  const hit = COOK_HOWTO.find(([re]) => re.test(n));
  return hit ? { text: hit[1], lead: hit[2] || "Cook the" } : null;
}
function ensureCookSteps(text, meal){
  const foods = (meal.items||[]).map(it=>FOOD_BY_ID[it.id]).filter(f=>f && !f.recipe && COOK_CATS.test(f.cat) && COOK_FORM.test(f.name) && !isProteinPowder(f));
  if(!foods.length) return text;
  const parts = splitSteps(text);
  const numbered = stepsNumbered(parts);
  const units = parts.length >= 3 ? parts.slice() : [String(text)];
  const low = units.map(u=>u.toLowerCase());
  const esc_ = w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const inserts = [];
  foods.forEach(f=>{
    const how = cookHowTo(f); if(!how) return;
    const kn = stepName(f).toLowerCase(), ready = READY_LEGUME.test(f.name);
    const words = [kn].concat(kn.split(/\s+/).filter(w=>w.length>=4 && !COOK_MOD.test(w)));
    const re = new RegExp("(?<!\\b(?:cooked|pre-cooked|precooked|leftover|canned|drained|rotisserie|deli|store-bought|ready-cooked)\\s)\\b(?:"+words.map(esc_).join("|")+")(?:s|es)?\\b", "i");
    const mentions = low.map((u,i)=>re.test(u) ? i : -1).filter(i=>i>=0);
    const flesh = /^(Protein|Seafood)$/.test(f.cat) && !/edamame|tofu|tempeh|seitan|tvp/i.test(f.name), MEAT = /\b(meat|fish|protein|fillets?|pieces)\b/;
    const isF = h => h.re.test(normName(f)), named = x => stepNounHits(x).filter(h=>!h.free);
    const ownVerbs = (u, next) => !flesh ? u : u.replace(/\bboiling water\b/g, "water").replace(new RegExp(COOK_VERB_RE.source, "gi"), (m, v, off, str) => {
      const obj = str.slice(off+m.length).split(/[.;:!?(]|\b(?:until|till|while|with|in|into|on|onto|over|at|for|about|then|\d+)\b/)[0], hs = named(obj);
      if(MEAT.test(obj) || hs.some(isF)) return m;
      const pre = str.slice(0, off).split(/[.;!?]\s/).pop();
      const other = hs.length ? !/\b(it|them)\b/.test(obj) : next && !MEAT.test(pre) && named(pre).length && !named(pre).some(isF);
      return other ? " ".repeat(m.length) : m; });
    const cookVerb = (u0, next) => { const u = ownVerbs(u0.replace(/\bbrown rice\b/g, "rice"), next); return COOK_VERB_RE.test(u) || /\bmicrowave\b[^.]*?\b(?:[3-9]|1\d|20)\s*(?:to\s*\d+\s*)?minutes?\b|\bmicrowave\b[^.]*\buntil (?:soft|tender|cooked)/i.test(u); };
    const cooks = mentions.some(i => (cookVerb(low[i]) && !/^\s*(?:\d{1,2}[.)]\s*)?reheat/i.test(low[i])) || (i+1 < low.length && cookVerb(low[i+1], !re.test(low[i+1])) && !/\breheat/i.test(low[i+1])));
    if(cooks || (ready && mentions.length)) return;
    const anyRe = new RegExp("\\b(?:"+words.map(esc_).join("|")+")(?:s|es)?\\b", "i");
    if(low.some(u => anyRe.test(u) && /rotisserie|deli|store-bought|ready-cooked|canned|from a can/i.test(u))) return;
    const first = low.findIndex(u => anyRe.test(u));
    const at = first >= 0 ? first : (units.length > 1 && /^\s*(?:\d{1,2}[.)]\s*)?equipment\b/i.test(low[0]) ? 1 : 0);
    inserts.push([at, `${how.lead} ${stepName(f).toLowerCase()}: ${how.text}`]);
  });
  if(!inserts.length) return text;
  if(units.length === 1 && parts.length < 3){
    const lead = inserts.map(x=>x[1]).join(" ");
    return lead + " " + String(text);
  }
  const out = units.slice();
  inserts.sort((a,b)=>b[0]-a[0]).forEach(([at, step]) => out.splice(at, 0, step));
  const sep = /\n/.test(String(text)) ? "\n" : " ";
  return numbered ? out.map((u,i)=>`${i+1}. ${stripStepNo(u)}`).join(sep) : out.join(sep);
}
function cookBlock(c, meal){
  c = c || {};
  const shake = meal && meal.shakeNote && (meal.items||[]).some(it=>{ const f=FOOD_BY_ID[it.id]; return f && isProteinPowder(f); });
  const fibreDrink = meal && meal.fiberNote && (meal.items||[]).some(it=>{ const f=FOOD_BY_ID[it.id]; return f && /psyllium/i.test(f.name); }) ? meal.fiberNote : "";
  const prep = mealPrepNote(meal);
  const inPrep = state.profile && state.profile.prep;
  const batch = inPrep && c.prepMethod;
  const pack = inPrep ? prepPackHTML(meal) : "";
  if(!c.method && !c.oil && !c.season && !shake && !prep && !fibreDrink) return "";
  const seas = cleanSeason(planText(seasonText(c, meal), meal));
  const temp = cookTemp(meal);
  const finish = finishingTip(meal, c);
  return `<div class="meal-cook">
    ${batch
      ? `<div class="mc-line"><span><b>Batch recipe${batchLabel(meal, c.makes)}:</b> ${stepList(planSteps(c.prepMethod, meal, prepBatchCount(meal.dish, meal)))}</span></div>`
      : (c.method?`<div class="mc-line"><span><b>Cook:</b> ${stepList(planSteps(c.method, meal))}</span></div>`:"")}
    ${(o => o ? `<div class="mc-line"><span><b>Oil:</b> ${esc(o)}</span></div>` : "")(c.oil && !batch ? (textBanned(c.oil, bansOf(state.profile)) ? oilLine(c.oil, meal) : c.oil) : "")}
    ${pack?`<div class="mc-line"><span>${pack}</span></div>`:""}
    ${shake?`<div class="mc-line"><span>${esc(meal.shakeNote)}</span></div>`:""}
    ${fibreDrink?`<div class="mc-line"><span>${esc(fibreDrink)}</span></div>`:""}
    ${prep?`<div class="mc-line"><span><b>Storage:</b> ${prep}</span></div>`:""}
    ${temp?`<div class="mc-line"><span><b>Safe temp:</b> ${temp}</span></div>`:""}
    ${(()=>{ const mm=stepsMismatchLine(meal, c); return mm?`<div class="mc-line"><span>${esc(mm)}</span></div>`:""; })()}
    ${(()=>{ const le=listExtrasLine(meal, c); return le?`<div class="mc-line"><span>${esc(le)}</span></div>`:""; })()}
    ${seas?`<div class="mc-line mc-opt"><span><b>Seasoning:</b> ${esc(seas)}</span></div>`:""}
    ${finish?`<div class="mc-line mc-opt"><span><b>To finish:</b> ${esc(finish)}</span></div>`:""}
    <div class="mc-line mc-opt mc-disc"><span>${COOK_DISCLAIMER}</span></div>
  </div>`;
}
function renderMeals(){
  const wrap=$("meals");
  const prepG = state.profile.prep ? (prepGuideHTML() + sauceLibraryHTML()) : "";
  const strip = prepG + (flaggedScreens().length ? `<div class="scope-banner plan-scope">${scopeBannerHTML()}</div>` : "");
  wrap.innerHTML = strip + state.meals.map((m,mi)=>{
    const mm=mealMacros(m);
    const rows=m.items.map((it,ii)=>foodRow(mi,ii,it)).join("");
    let warn="";
    if (state.profile.kosher){
      const fs=m.items.map(it=>FOOD_BY_ID[it.id]).filter(Boolean);
      if (fs.some(isMeatFood) && fs.some(isDairyFood))
        warn=`<div class="meal-warn">⚠ Kosher: this meal mixes meat &amp; dairy, keep them in separate meals.</div>`;
    }
    if (!/snack|treat|dessert/i.test(m.name)){
      const leu=mealLeucine(m);
      if (leu>0 && leu<2.5) warn+=`<div class="meal-leu">💪 ~${leu.toFixed(1)}g leucine (est.), under the ~2.5g muscle-building threshold; nudge the protein up.</div>`;
    }
    return `<div class="meal" data-mi="${mi}">
      <div class="meal-head">
        <input class="meal-name" value="${esc(m.name)}" aria-label="Meal name">
        ${m.dish?`<span class="meal-dish">${esc(m.dish)}</span>`:""}
        <span class="meal-macros">${Math.round(mm.kcal)} cal · P${Math.round(mm.protein_g)} C${Math.round(mm.carb_g)} F${Math.round(mm.fat_g)}</span>
        <button class="meal-roll" title="Re-roll this meal, new foods, day re-fits to targets">🎲</button>
        <button class="meal-del" title="Delete meal">🗑</button>
      </div>
      ${warn}
      ${m.open?`<div class="meal-cook"><div class="mc-line"><span><b>Open meal:</b> about ${+m.open.kcal||0} cal, at least ${+m.open.protein||0}g protein, eaten out. Not in the day's totals.</span></div></div>`:""}
      ${(m.picks||[]).length?`<div class="meal-cook"><div class="mc-line"><span><b>Pick-one card:</b> ${m.picks.length} other option${m.picks.length>1?"s":""} printed under this meal, each built to its calories and protein: ${m.picks.map(p=>esc(p.dish||"")).join(", ")}.${m.pickOut?" It ends with an eating-out line.":""} The day's totals count the meal above.</span></div></div>`:""}
      ${rows}
      ${cookBlock(m.cook, m)}
      <div class="add-food"><button class="addfood">+ Add food</button></div>
    </div>`;
  }).join("");

  wrap.querySelectorAll(".meal").forEach(mealEl=>{
    const mi=+mealEl.dataset.mi;
    mealEl.querySelector(".meal-name").addEventListener("input", e=>{ state.meals[mi].name=e.target.value; markDirty(); });
    mealEl.querySelector(".meal-del").addEventListener("click", ()=>{ snapshotMeals(); state.meals.splice(mi,1); render(); });
    mealEl.querySelector(".meal-roll").addEventListener("click", ()=>rerollMeal(mi));
    mealEl.querySelector(".addfood").addEventListener("click", ()=>{
      openPicker(f=>{ const g=(f.portions&&f.portions[0])?f.portions[0].grams:100;
        snapshotMeals(); state.meals[mi].items.push({id:f.id, grams:g}); render(); });
    });
    mealEl.querySelectorAll(".food-row").forEach(rowEl=>{
      const ii=+rowEl.dataset.ii;
      const gramsEl=rowEl.querySelector(".grams");
      const portEl=rowEl.querySelector(".portion");
      let typed=false;
      gramsEl.addEventListener("focus", ()=>{ typed=false; });
      gramsEl.addEventListener("input", e=>{
        if(!typed){ snapshotMeals(); typed=true; }
        state.meals[mi].items[ii].grams = +e.target.value||0; state.meals[mi].items[ii].manual = true;
        liveUpdateRow(rowEl, mi, ii); portEl.value=""; markDirty();
      });
      gramsEl.addEventListener("blur", e=>{
        if((+e.target.value||0) < 5){ state.meals[mi].items[ii].grams=5; e.target.value=5; liveUpdateRow(rowEl, mi, ii); }
      });
      portEl.addEventListener("change", e=>{
        if(!e.target.value) return;
        const g=+e.target.value; snapshotMeals(); state.meals[mi].items[ii].grams=g;
        gramsEl.value=g; liveUpdateRow(rowEl, mi, ii); markDirty();
      });
      rowEl.querySelector(".del").addEventListener("click", ()=>{ snapshotMeals(); state.meals[mi].items.splice(ii,1); render(); });
      rowEl.querySelector(".info").addEventListener("click", ()=>openInfo(FOOD_BY_ID[state.meals[mi].items[ii].id], state.meals[mi].items[ii].grams));
      rowEl.querySelector(".swap").addEventListener("click", e=>{ e.stopPropagation(); showSwapMenu(e.currentTarget, mi, ii); });
    });
  });
  const t=totals();
  $("planSubtitle").textContent = state.meals.length ? `· ${Math.round(t.kcal)} cal / day` : "";
}
function liveUpdateRow(rowEl, mi, ii){
  const it=state.meals[mi].items[ii], f=FOOD_BY_ID[it.id], r=it.grams/100;
  rowEl.querySelector(".fr-macros").textContent =
    `${Math.round(f.kcal*r)} cal · P${Math.round(f.protein_g*r)} C${Math.round(f.carb_g*r)} F${Math.round(f.fat_g*r)}`;
  rowEl.querySelector(".fr-portion").textContent = householdLabel(f, it.grams);
  const mealEl=rowEl.closest(".meal"); const mm=mealMacros(state.meals[mi]);
  mealEl.querySelector(".meal-macros").textContent =
    `${Math.round(mm.kcal)} cal · P${Math.round(mm.protein_g)} C${Math.round(mm.carb_g)} F${Math.round(mm.fat_g)}`;
  renderDayTabs();
  renderScore();
}

const FIBER_HIGH_G = 70;
function bar(label, intake, target, unit, kind){
  let pct = target>0 ? intake/target*100 : 0;
  let cls="", note="";
  if (kind==="limit"){
    cls = intake<=target ? "" : "over";
    note = `${fmt(intake)} / ${fmt(target)}${unit} limit`;
  } else if (kind==="min"){
    const high = intake > FIBER_HIGH_G;
    cls = high ? "mid" : pct>=100 ? "" : (pct>=70 ? "mid" : "low");
    note = `${fmt(intake)} / ${fmt(target)}${unit} min · ${Math.round(pct)}%${high?" (high)":""}`;
  } else if (kind==="cal"){
    cls = pct>104 ? "mid" : pct>=90 ? "" : (pct>=78 ? "mid" : "low");
    note = `${fmt(intake)} / ${fmt(target)}${unit} · ${Math.round(pct)}%${pct>104?" (over)":""}`;
  } else {
    cls = pct>120 ? "mid" : pct>=95 ? "" : (pct>=50 ? "mid" : "low");
    note = `${fmt(intake)} / ${fmt(target)}${unit} · ${Math.round(pct)}%${pct>120?" (over)":""}`;
  }
  const w = Math.min(100, Math.max(2, kind==="limit" ? pct : pct));
  return `<div class="bar"><div class="bl"><b>${label}</b><span class="v">${note}</span></div>
    <div class="track"><div class="fill ${cls}" style="width:${Math.min(100,w)}%"></div></div></div>`;
}
const fmt = n => n>=100 ? Math.round(n) : (n>=10 ? Math.round(n*10)/10 : Math.round(n*100)/100);

const GUT = window.OB_GUT || {favor:[],limit:[],tips:[],citations:[]};
const FERMENT_RE = /kefir|sauerkraut|kimchi|miso|natto|yogurt|tempeh|skyr/i;
const PLANT_CATS = ["Vegetables","Fruits","Legumes","Grains & Starches","Nuts & Seeds"];
function gutFoodScore(f){
  const n=(f.name+" "+(f.usda||"")).toLowerCase();
  let s=0;
  if(GUT.favor.some(k=>n.includes(k))) s+=10;
  if(GUT.limitRe && GUT.limitRe.test(n)) s-=10;
  if(FERMENT_RE.test(n)) s+=6;
  return s;
}
function weekPlantNames(){
  const set=new Set();
  state.week.forEach(d=>d.meals.forEach(m=>m.items.forEach(it=>{
    const f=FOOD_BY_ID[it.id]; if(!f) return;
    if(PLANT_CATS.includes(f.cat)) set.add(f.name);
    if(f.recipe) (f.ingredients||[]).forEach(ing=>{ const gf=foodByName(ing.name); if(gf && PLANT_CATS.includes(gf.cat)) set.add(gf.name); });
  })));
  return set;
}
function gutScore(){
  const plants = weekPlantNames().size;
  const plantPts = Math.min(60, plants/30*60);
  let ferments=0, favorHits=0, limitHits=0;
  state.week.forEach(d=>d.meals.forEach(m=>m.items.forEach(it=>{ const f=FOOD_BY_ID[it.id]; if(!f) return;
    const n=(f.name+" "+(f.usda||"")).toLowerCase();
    if(FERMENT_RE.test(n)) ferments++;
    if(GUT.favor.some(k=>n.includes(k))) favorHits++;
    if(GUT.limitRe && GUT.limitRe.test(n)) limitHits++; })));
  const fermPts = Math.min(25, ferments*3);
  const favorPts = Math.min(15, favorHits*0.4);
  const sc = (plantPts + fermPts + favorPts) * Math.max(0.55, 1 - limitHits*0.03);
  return { score: Math.round(Math.min(100, sc)), plants, ferments };
}
function renderGutCard(){
  const el=$("gutCard"); if(!el) return;
  if(!state.profile.gut || !state.meals.length){ el.innerHTML=""; el.classList.remove("on"); return; }
  el.classList.add("on");
  const g=gutScore();
  const tier = g.plants>=30?"ok":g.plants>=20?"good":g.plants>=10?"mid":"low";
  el.innerHTML = `<div class="gut-head">🦠 Gut health <span class="gut-score">${g.score}/100</span></div>
    <div class="gut-plants ${tier}"><b>${g.plants}</b> / 30 plants this week <span class="gut-bar"><i style="width:${Math.min(100,g.plants/30*100)}%"></i></span></div>
    <div class="gut-sub">${g.ferments} fermented serving${g.ferments===1?"":"s"} · ${g.plants>=30?"diversity target hit 🎉":"rotate beans, grains, fruit &amp; greens to add variety"}</div>`;
}
function dayMisses(d, i){
  const miss=[]; if(!(d.meals||[]).some(m=>(m.items||[]).length) || hasOpenMeal(d)) return miss;
  const t=mealsTotals(d.meals,false), T=dayTargets(state.profile,i), say=(w,a,b,u)=>miss.push(`${w} ${Math.round(a)} of ${Math.round(b)}${u}`);
  if(T.tCal>0 && Math.abs(t.kcal-T.tCal)>0.04*T.tCal) say("calories",t.kcal,T.tCal,"");
  if(T.tPro>0 && t.protein_g<0.97*T.tPro-0.5) say("protein",t.protein_g,T.tPro,"g");
  [["carbs","carb_g",T.tCarb],["fat","fat_g",T.tFat]].forEach(([w,k,b])=>{ if(b>0 && Math.abs(t[k]-b)>0.2*b) say(w,t[k],b,"g"); });
  return miss;
}
function weekMisses(proteinSaid){
  const out=[];
  state.week.forEach((d,i)=>{ const miss=dayMisses(d,i).filter(x=>!(proteinSaid && i===state.dayIdx && x.startsWith("protein")));
    if(miss.length) out.push(`<b>${esc(numberedDays()?dayLabel(i):d.name.slice(0,3))}</b> ${miss.join(", ")}`); });
  return out;
}
function renderScore(){
  renderDayTabs();
  const t=totals(), P=state.profile;
  const hasPlan = state.meals.length>0;
  $("planSubtitle").textContent = hasPlan ? `· ${Math.round(t.kcal)} cal / day` : "";

  const T=curTargets(), calT=T.tCal;
  let mb = "";
  if(hasPlan && calT>0 && (+T.tPro*4) > calT){
    mb += `<div class="bank-note" style="color:var(--red);background:#fbe6e3;border-color:#f0c0bb">⚠ Protein alone is ${Math.round(+T.tPro*4)} cal, over the ${calT} cal target. Lower protein or raise calories; this day can't be hit.</div>`; }
  const shortP = hasPlan && !(calT>0 && +T.tPro*4 > calT) && +T.tPro>0 && t.protein_g < 0.95*(+T.tPro) && !hasOpenMeal(state.week[state.dayIdx]);
  if(shortP){
    mb += `<div class="bank-note" style="color:#8a6d1a;background:#fbf3dd;border-color:#f0e2b8">⚠ This draft reached ${Math.round(t.protein_g)} of ${Math.round(+T.tPro)} g protein. Re-draft the day or add a scoop.</div>`; }
  if(P.banking && hasPlan){ const dn=WEEK_DAYS[state.dayIdx]||"";
    const warn = P.glp1 ? ` <b style="color:var(--red)">⚠ pairs poorly with small-appetite mode, bigger weekend targets may be hard to eat.</b>` : "";
    mb += `<div class="bank-note">🏦 Calorie banking on, ${esc(dn)} target ${calT} cal (weekly average ${P.tCal}).${warn}</div>`; }
  const missed = hasPlan ? weekMisses(shortP) : [];
  if(missed.length) mb += `<div class="bank-note">⚠ Off target: ${missed.join(" · ")}</div>`;
  mb += bar("Calories", t.kcal, calT, "", "cal");
  mb += bar("Protein",  t.protein_g, T.tPro, "g", "macro");
  mb += bar("Carbs",    t.carb_g, T.tCarb, "g", "macro");
  mb += bar("Fat",      t.fat_g, T.tFat, "g", "macro");
  mb += bar("Fiber ⭐", t.fiber_g, microTarget("fiber_g"), "g", "min");
  if(hasPlan && t.fiber_g > FIBER_HIGH_G) mb += `<div class="bank-note">⚠ Fiber is ${Math.round(t.fiber_g)} g. Swap a bean or bran food for one with less fiber.</div>`;
  mb += bar("Sodium",   t.sodium_mg, microTarget("sodium_mg"), "mg", "limit");
  mb += bar("Sat fat",  t.satfat_g, Math.max(15, Math.round(0.10*calT/9)), "g", "limit");
  mb += `<div class="bar"><div class="bl"><b>Sugar</b><span class="v">${Math.round(t.sugar_g)}g total · mostly fruit &amp; dairy</span></div><div class="track"><div class="fill" style="width:${Math.min(100,t.sugar_g/0.6)}%"></div></div></div>`;
  $("macroBars").innerHTML = mb;

  const o3=t.omega3_g, o6=t.omega6_g, ed=t.epa_dha_mg;
  const o3t=microTarget("omega3_g"), edt=microTarget("epa_dha_mg");
  const ratio = o3>0 ? o6/o3 : 0;
  const ratioCls = ratio===0 ? "" : (ratio<=4 ? "ok" : (ratio<=10 ? "mid":"low"));
  const o3cls = o3>=o3t?"":"low", edcls = ed>=edt?"":"low";
  $("omegaPanel").innerHTML =
    `<div class="ocard"><div class="ov ${o3cls}">${fmt(o3)}g</div><div class="ol">Omega-3 total <span class="pct">/ ${fmt(o3t)}g min</span></div></div>
     <div class="ocard"><div class="ov">${fmt(o6)}g</div><div class="ol">Omega-6 total</div></div>
     <div class="ocard"><div class="ov ${edcls}">${Math.round(ed)}mg</div><div class="ol">EPA+DHA <span class="pct">/ ${Math.round(edt)}mg min</span></div></div>
     <div class="ocard"><div class="ov">${fmt(t.omega9_g)}g</div><div class="ol">Omega-9 (oleic) <span class="pct">non-essential</span></div></div>
     <div class="ocard full"><div class="ov">${ratio?fmt(ratio)+":1":"n/a"}</div><div class="ol">Omega 6:3 ratio <span class="pct">${ratio?(ratio<=4?"ideal":ratio<=10?"ok":"high"):""}</span></div></div>`;

  const aa = hasPlan ? aminoBreakdown(state.meals) : null;
  if(aa){
    const qbadge=$("aaQualityBadge");
    if(qbadge){ qbadge.textContent = aa.highTierPct+"% complete";
      qbadge.className = "badge" + (aa.highTierPct>=60 && aa.allMet ? "" : aa.highTierPct>=45 ? " warn" : " bad"); }
    const aaRow = r => {
      const pct = Math.min(150, Math.round(r.ratio*100));
      const cls = r.ratio>=1 ? "ok" : (r.ratio>=0.9 ? "mid" : "low");
      return `<div class="bar"><div class="bl"><b>${esc(r.label)}</b><span class="v">${r.perG} <span class="pct">/ ${r.target} mg per g protein</span></span></div>
        <div class="track"><div class="fill ${cls}" style="width:${Math.min(100,pct)}%"></div></div></div>`;
    };
    const lowNote = aa.lowTierG>0 ? ` ${aa.lowTierG}g from low-quality (seitan / lone beans / grains).` : "";
    const verdict = aa.allMet
      ? `<b style="color:var(--green)">Complete day.</b> Every essential amino acid meets the FAO/WHO adult pattern.`
      : `<b style="color:#8a6d1a">Limiting amino acid: ${esc(aa.limitingLabel)}.</b> Add a complete animal/egg/dairy/soy protein to lift it.`;
    $("aminoPanel").innerHTML =
      `<div class="bank-note" style="${aa.highTierPct>=60&&aa.allMet?'background:#e8f5e9;border-color:#c3e6c8;color:#2f6b34':'background:#fbf3dd;border-color:#f0e2b8;color:#8a6d1a'}">`+
      `${verdict}<br><b>${aa.highTierPct}%</b> of protein is high-quality / complete (animal, egg, dairy, fish, whey, soy).${lowNote} `+
      `Leucine ${aa.leucineTotal.toFixed(1)}g across the day (~2.5-3g per main meal triggers muscle growth).</div>`+
      `<div class="bars">${aa.rows.map(aaRow).join("")}</div>`;
  } else if($("aminoPanel")){ $("aminoPanel").innerHTML=""; const qb=$("aaQualityBadge"); if(qb){qb.textContent="n/a"; qb.className="badge";} }

  const microRow = k => bar(METAMAP[k].label, t[k], microTarget(k), METAMAP[k].unit, "macro");
  $("microBars").innerHTML =
    `<div class="picker-cat" style="padding-left:0">Vitamins</div>` + VIT_KEYS.map(microRow).join("") +
    `<div class="picker-cat" style="padding-left:0">Minerals</div>` + MIN_KEYS.map(microRow).join("");

  const macroAcc = macroAccuracy(t), micro = microScore(t);
  const overall = Math.round((0.55*macroAcc + 0.45*micro)*100);
  const macroPct = Math.round(macroAcc*100), microPct = Math.round(micro*100);
  if (hasPlan){
    $("overallScore").textContent = overall;
    $("overallRing").style.setProperty("--p", overall);
    badge($("macroAcc"), macroPct);
    badge($("microScore"), microPct);
  } else {
    $("overallScore").textContent="n/a"; $("overallRing").style.setProperty("--p",0);
    $("macroAcc").textContent="n/a"; $("microScore").textContent="n/a";
    $("macroAcc").className="badge"; $("microScore").className="badge";
  }
  const activeSupp = SUPPLEMENTS.filter(s=>state.profile.supplements && state.profile.supplements[s.key]).map(s=>suppLabel(s, state.profile));
  $("scoreFootnote").innerHTML =
    (activeSupp.length ? `<b>Supplements added to totals:</b> ${activeSupp.map(esc).join(", ")}.<br>` : "") +
    `Plan score = 55% macro accuracy + 45% micronutrient coverage. <b>Macro accuracy = how closely protein, carbs &amp; fat hit target.</b> Calories are exact (within 0.3%). Real food carries fewer calories than protein×4 + carbs×4 + fat×9 says (mostly because fibre is about 2 calories a gram, not 4). With calories held exact, that difference has to land somewhere, so protein, carbs and fat do not all land on their numbers; the bars above show where this day is off. Micro coverage = average % of each vitamin/mineral target met (capped at 100%), plus <b>EPA+DHA</b>, the marine omega-3 that matters. Fiber ⭐ is a minimum (≥30g). Targets: ${state.profile.sex} RDA/AI, ${driAgeLabel(state.profile)}. Sodium, omega-6, omega-9 and <b>total omega-3 are context, not scored</b>, total omega-3 is mostly ALA (chia/flax/hemp), which converts only ~5-10% to EPA/DHA, so only EPA+DHA counts. Iodine isn’t tracked (USDA lacks it).`;
  renderSuppSuggest();
  renderGutCard();
}
function badge(el, pct){
  el.textContent = pct+"%";
  el.className = "badge" + (pct>=85 ? "" : pct>=65 ? " warn" : " bad");
}

let pickerCb=null;
const PICKER_FILTERS=[
  {key:"all", label:"All",            fn:()=>true},
  {key:"hp",  label:"💪 High protein", fn:f=>f.protein_g>=15},
  {key:"lc",  label:"🔥 Low cal",      fn:f=>f.kcal<=120},
  {key:"hf",  label:"🌾 High fiber",   fn:f=>f.fiber_g>=5},
  {key:"o3",  label:"🐟 Omega-3",      fn:f=>(f.epa_dha_mg>=200)||(f.omega3_g>=1)},
  {key:"rec", label:"🍰 Recipes",      fn:f=>!!f.recipe},
];
let pickerFilter="all";
function renderPickerFilters(){
  $("pickerFilters").innerHTML = PICKER_FILTERS.map(x=>
    `<span class="chip ${pickerFilter===x.key?"on":""}" data-k="${x.key}">${x.label}</span>`).join("");
  $("pickerFilters").querySelectorAll(".chip").forEach(c=>c.addEventListener("click", ()=>{
    pickerFilter=c.dataset.k; renderPickerFilters(); renderPicker($("pickerSearch").value);
  }));
}
function openPicker(cb){
  pickerCb=cb; pickerFilter="all"; $("pickerBackdrop").classList.remove("hidden");
  $("pickerSearch").value=""; renderPickerFilters(); renderPicker(""); setTimeout(()=>$("pickerSearch").focus(),30);
}
function closePicker(){ $("pickerBackdrop").classList.add("hidden"); pickerCb=null; }
function renderPicker(q){
  const P=state.profile; q=q.toLowerCase().trim();
  const flt=(PICKER_FILTERS.find(x=>x.key===pickerFilter)||PICKER_FILTERS[0]).fn;
  const cats={};
  FOODS.forEach(f=>{
    if(q && !foodText(f).includes(q)) return;
    if(!flt(f)) return;
    (cats[f.cat]=cats[f.cat]||[]).push(f);
  });
  let html="";
  Object.keys(cats).sort().forEach(cat=>{
    html+=`<div class="picker-cat">${esc(cat)}</div>`;
    cats[cat].sort((a,b)=>a.name.localeCompare(b.name)).forEach(f=>{
      const ex=exclusion(f,P);
      const like=isLiked(f,P)?` ♥`:"";
      html+=`<div class="picker-item ${ex?"excluded":""}" data-id="${f.id}">
        <span>${esc(f.name)}${formBadge(f)}${like}${ex?`<span class="pi-flag">${esc(ex)}</span>`:""}</span>
        <span class="pi-macros">${Math.round(f.kcal)}cal · P${Math.round(f.protein_g)} C${Math.round(f.carb_g)} F${Math.round(f.fat_g)} /100g</span>
      </div>`;
    });
  });
  if(!html) html=`<div class="picker-cat">No matches.</div>`;
  $("pickerList").innerHTML=html;
  $("pickerList").querySelectorAll(".picker-item").forEach(el=>{
    el.addEventListener("click", ()=>{ const f=FOOD_BY_ID[el.dataset.id]; if(pickerCb) pickerCb(f); closePicker(); });
  });
}

function openInfo(f, grams){
  if(!f) return;
  const r=(grams||100)/100, fib=f.fiber_g||0;
  const est=4*f.protein_g + 4*Math.max(0,f.carb_g-fib) + 2*fib + 9*f.fat_g;
  const ratio=est>0 ? f.kcal/est : 1, ok = ratio>=0.7 && ratio<=1.2;
  const src = f.recipe
    ? `Recipe, built from real USDA ingredients: ${f.ingredients.map(i=>esc(i.name)+" "+i.g+"g").join(", ")}`
    : `USDA FoodData Central: ${esc(f.usda)}`;
  const formLine =
      f.form==="dry"    ? "⚖️ <b>Weighed DRY / uncooked.</b> If the client weighs it cooked, use the cooked version instead, the numbers are very different."
    : f.form==="cooked" ? "⚖️ <b>Weighed COOKED.</b> These numbers are for the food after cooking."
    : f.form==="canned" ? "Canned, check the sodium line."
    : f.form==="recipe" ? (f.makes>1 ? `🍰 Makes ${f.makes} servings, the numbers below are for ONE serving.` : "🍰 Finished recipe, one serving.") : "";
  const stepsHtml = (f.recipe && f.steps && f.steps.length)
    ? `<div class="info-steps"><b>How to make it</b><ol>${safeSteps(f).map(s=>`<li>${esc(s)}</li>`).join("")}</ol></div>` : "";
  $("infoBody").innerHTML = `
    <h3 class="info-title">${esc(f.name)}${formBadge(f)}</h3>
    <p class="src">${src}</p>
    ${f.brands?`<p class="info-brands">Popular brands: ${esc(f.brands)}</p>`:""}
    ${formLine?`<p class="formline">${formLine}</p>`:""}
    ${stepsHtml}
    <table class="infotab">
      <tr><td>Per 100 g</td><td>${Math.round(f.kcal)} cal · P${fmt(f.protein_g)} C${fmt(f.carb_g)} F${fmt(f.fat_g)} · fiber ${fmt(f.fiber_g)}g</td></tr>
      <tr><td>This serving (${grams||100} g)</td><td>${Math.round(f.kcal*r)} cal · P${Math.round(f.protein_g*r)} C${Math.round(f.carb_g*r)} F${Math.round(f.fat_g*r)} · fiber ${fmt(f.fiber_g*r)}g</td></tr>
    </table>
    <div class="xcheck ${ok?"ok":"warn"}">${ok?"✓":"⚠"} Calorie check: ${Math.round(f.kcal)} kcal vs ${Math.round(est)} computed from macros (per 100g), ${ok?"consistent":"review this food"}.</div>
    <p class="omegaline">Omega-3 ${fmt(f.omega3_g)}g · Omega-6 ${fmt(f.omega6_g)}g · EPA+DHA ${Math.round(f.epa_dha_mg)}mg (per 100g)</p>`;
  $("infoBackdrop").classList.remove("hidden");
}
function closeInfo(){ $("infoBackdrop").classList.add("hidden"); }

function openGrocery(){
  if(!weekHasMeals()){ uiAlert("Build at least one day first."); return; }
  const secs=weeklyGrocery(), days=state.week.filter(d=>d.meals.length).length;
  const supps=supplementOrderList();
  const suppSec = supps.length ? `<div class="g-sec g-supp"><h4>Supplements <span class="g-online">· order online (Amazon)</span></h4>${
    supps.map(s=>`<label class="g-item"><input type="checkbox"><span>${esc(s.label)}${s.brand?`<span class="g-brands">${esc(s.brand.name)}, ${esc(s.brand.product)}${s.brand.certified?" · ✓ 3rd-party tested":""} · <a href="${amazonProductUrl(s.brand)}" target="_blank" rel="noopener noreferrer">order ↗</a>`:""}</span></span><em>${esc(s.dose||"")}</em></label>`).join("")
  }${amazonDisclosure()}</div>` : "";
  const secHtml = ss => ss.map(sec=>`<div class="g-sec"><h4>${esc(sec.cat)}</h4>${sec.items.map(it=>
      `<label class="g-item"><input type="checkbox"><span>${esc(it.name)}${it.brands?`<span class="g-brands">e.g. ${esc(it.brands)}</span>`:""}${it.swap?`<span class="g-brands">Not in every store: ${esc(it.swap)}</span>`:""}</span><em>${esc(it.amount)}</em></label>`).join("")}</div>`).join("");
  const byCook = groceryByCook();
  $("groceryBody").innerHTML = byCook
    ? `<p class="g-sub">One list per cook day. Shop right before each cook so fish and fresh produce are at their best. Recipes are broken into their ingredients, amounts rounded for shopping.</p>` +
      byCook.map(c=>`<div class="g-cook"><h3 style="margin:.8em 0 .1em;font-size:15px">${esc(c.head)}</h3>${c.dishes.length?`<p class="g-sub" style="margin:0 0 .4em">${esc(c.dishes.join(", "))}</p>`:""}${secHtml(c.secs)}</div>`).join("") + suppSec
    : `<p class="g-sub">Everything for the week (${days} day${days!==1?"s":""}), recipes broken into their ingredients, amounts rounded for shopping.</p>` +
      secHtml(secs) + suppSec;
  $("groceryBackdrop").classList.remove("hidden");
}
function closeGrocery(){ $("groceryBackdrop").classList.add("hidden"); }

function showDeadWords(){
  ["pCantHave","pDislikes"].forEach(id => { const el = $(id); if(!el) return;
    let n = $(id+"Dead"); if(!n){ n = document.createElement("span"); n.id = id+"Dead"; n.setAttribute("role","status"); n.style.cssText = "display:block;color:#a33;font-size:12px;line-height:1.35";
      el.insertAdjacentElement("afterend", n); el.addEventListener("change", showDeadWords); el.addEventListener("input", ()=>{ $(id+"Dead").textContent = ""; }); }
    const dead = deadWords(tags(el.value), id==="pCantHave");
    const nuts = id==="pCantHave" && !state.profile.allergens.treenut ? tags(el.value).flatMap(c => avoidTerms(c, true)).map(x=>x.w).filter(w=>WHOLE_NUT.test(w)) : [];
    n.textContent = [dead.length ? `No food matches ${dead.join(", ")}. Check the spelling.` : "", nuts.length ? `${nuts.join(", ")}: the whole nut only. For an allergy, tap Tree nuts.` : ""].filter(Boolean).join(" "); });
}
function renderAllergenChips(){
  const wrap=$("allergenChips");
  wrap.innerHTML = ALLERGENS.map(a=>
    `<span class="chip ${state.profile.allergens[a.key]?"on":""}" data-k="${a.key}">${a.label}</span>`).join("");
  wrap.querySelectorAll(".chip").forEach(c=>c.addEventListener("click", ()=>{
    const k=c.dataset.k; state.profile.allergens[k]=!state.profile.allergens[k]; c.classList.toggle("on");
    markDirty(); if(state.meals.length) renderScore();
  }));
}
function suppVisible(s, diet){
  const plant = diet==="vegan"||diet==="ovo";
  if(s.diet==="animal" && plant) return false;
  if(s.diet==="plant"  && !(plant || diet==="vegetarian")) return false;
  return true;
}
const MEATFREE_DIET = d => d==="vegan" || d==="ovo" || d==="vegetarian";
const SUPP_FOR_CACHE = new Map();
const sameBrand = (a,b) => String(a||"").trim().toLowerCase() === String(b||"").trim().toLowerCase();
function suppVariant(s, brandName, P){
  if(sameBrand(brandName, s.brand)) return s;
  const v = (s.variants||[]).find(x => sameBrand(x.brand, brandName));
  const sx = v && (v[P.sex==="female" ? "female" : "male"] || v.male || v.female);
  return sx ? Object.assign({}, s, {brand:v.brand, dose:v.dose, label:sx.label, product:sx.product, add:sx.add}) : null;
}
function planFoodDays(P){
  const days = (state.week||[]).filter(d => d.meals && d.meals.length).map(d => mealsTotals(d.meals, false));
  if(days.length) return days;
  if(state.meals && state.meals.length) return [mealsTotals(state.meals, false)];
  return [driOf(P)];
}
function planFoodAvg(P){
  const days = planFoodDays(P), avg = {};
  SUM_KEYS.forEach(k => { avg[k] = days.reduce((a,t) => a + (t[k]||0), 0) / days.length; });
  return avg;
}
function planSig(){
  let h = 7; const mix = x => { const t = String(x); for(let i=0;i<t.length;i++) h = (h*31 + t.charCodeAt(i))|0; };
  const add = ms => (ms||[]).forEach(m => (m.items||[]).forEach(it => { mix(it.id); mix(Math.round(it.grams)); }));
  (state.week||[]).forEach(d => add(d.meals)); add(state.meals);
  return h;
}
function ulOvershoot(add, days){
  let over = 0;
  days.forEach(t => { for(const k in UL_TOTAL){ const a = add[k]||0; if(a > 0){ const ul = UL_TOTAL[k][0], v = (t[k]||0) + a; if(v > ul) over = Math.max(over, (v-ul)/ul); } } });
  for(const k in UL_SUPP){ const a = add[k]||0, ul = UL_SUPP[k][0]; if(a > ul) over = Math.max(over, (a-ul)/ul); }
  return over;
}
function gapCover(add, days, P){
  const tg = driOf(P); let sum = 0;
  days.forEach(t => MICRO_KEYS.forEach(k => { const g = tg[k]; if(g > 0) sum += Math.min(1, ((t[k]||0) + (add[k]||0))/g); }));
  return sum / Math.max(1, days.length);
}
function suppFor(s, P){
  if(!s || !s.variants || !P) return s;
  const ck = [s.key, P.diet, !!P.halal, !!P.kosher, P.sex, planSig()].join("|");
  if(SUPP_FOR_CACHE.has(ck)) return SUPP_FOR_CACHE.get(ck);
  if(SUPP_FOR_CACHE.size > 300) SUPP_FOR_CACHE.clear();
  const gk = SUPP_GUIDE_KEY[s.key], allowed = suppBrandsAllowed(gk, P);
  const cands = allowed.map(b => suppVariant(s, b.name, P)).filter(Boolean);
  let r;
  if(cands.length){
    const days = planFoodDays(P);
    const scored = cands.map((c,i) => ({c, i, over: ulOvershoot(c.add||{}, days), cover: gapCover(c.add||{}, days, P)}));
    const fits = scored.filter(x => x.over === 0);
    const pool = fits.length ? fits : scored.slice().sort((a,b) => a.over - b.over).slice(0,1);
    pool.sort((a,b) => (b.cover - a.cover) || (a.i - b.i));
    r = pool[0].c;
  } else {
    const g = SUPP_GUIDE_BY_KEY[gk] || {}, b = allowed[0];
    r = Object.assign({}, s, {brand: b ? b.name : s.brand, label: g.label || "Multivitamin", dose: g.dose || "1 serving", add:{}});
  }
  SUPP_FOR_CACHE.set(ck, r); return r;
}
function brandShown(b, s, P){
  const r = s && suppFor(s, P);
  return (b && r && r.product && String(r.brand||"").toLowerCase()===String(b.name||"").toLowerCase()) ? Object.assign({}, b, {product:r.product}) : b;
}
const algaeOnly = P => MEATFREE_DIET(P && P.diet) || bansOf(P).has("fish");
function suppLabel(s, P){ return (s.key==="fishoil" && algaeOnly(P)) ? "Algae omega-3 (EPA+DHA)" : suppFor(s, P).label; }
function suppDose(s, P){ return (s.key==="fishoil" && algaeOnly(P)) ? "about 2,000 mg EPA+DHA a day from algae oil" : suppFor(s, P).dose; }
function renderSupplementChips(){
  const wrap=$("suppChips"); const diet=state.profile.diet;
  wrap.innerHTML = SUPPLEMENTS.filter(s=>suppVisible(s,diet)).map(s=>
    `<span class="schip ${state.profile.supplements[s.key]?"on":""}" data-k="${s.key}" title="${esc(suppDose(s,state.profile))}">${esc(suppLabel(s,state.profile))}</span>`).join("");
  wrap.querySelectorAll(".schip").forEach(c=>c.addEventListener("click", ()=>{
    const k=c.dataset.k; state.profile.supplements[k]=!state.profile.supplements[k]; c.classList.toggle("on");
    markDirty(); if(state.meals.length) renderScore();
  }));
}

const SUPP_GUIDE = window.OB_SUPPLEMENT_GUIDE || [];
const SUPP_GUIDE_BY_KEY = {}; SUPP_GUIDE.forEach(g=>SUPP_GUIDE_BY_KEY[g.key]=g);
const SUPP_BY_KEY = {}; SUPPLEMENTS.forEach(s=>SUPP_BY_KEY[s.key]=s);
const SUPP_GUIDE_KEY = { fishoil:"omega3", vitd:"vitamin_d", b12:"vitamin_b12", iron:"iron",
  calcium:"calcium", magnesium:"magnesium", multi:"multivitamin", creatine:"creatine",
  protein_whey:"protein_whey", protein_plant:"protein_plant" };
const DEFAULT_AMAZON_TAG = "yanaburlak-20";
const effectiveAmazonTag = () => DEFAULT_AMAZON_TAG;
const amazonUrl = q => { const tag=effectiveAmazonTag();
  return "https://www.amazon.com/s?k=" + encodeURIComponent(q) + (tag ? "&tag="+encodeURIComponent(tag) : ""); };
const amazonProductUrl = b => { const tag=effectiveAmazonTag();
  if(b && b.asin) return "https://www.amazon.com/dp/" + b.asin + (tag ? "?tag="+encodeURIComponent(tag) : "");
  return amazonUrl((b&&b.name?b.name:"") + " " + (b&&b.product?b.product:"")); };
const amazonDisclosure = () => effectiveAmazonTag()
  ? `<p class="amz-disc">As an Amazon Associate, OB Health may earn a commission from qualifying purchases, at no extra cost to you.</p>` : "";

function detectGaps(){
  if(!state.meals.length) return [];
  const P = state.profile;
  const food = planFoodAvg(P);
  const plant = P.diet==="vegan" || P.diet==="ovo";
  const veg = plant || P.diet==="vegetarian";
  const pct = (k)=>{ const tg=microTarget(k); return tg>0 ? food[k]/tg : 1; };
  const gaps = [];
  const edt = microTarget("epa_dha_mg");
  if(food.epa_dha_mg < 0.8*edt) gaps.push({key:"fishoil", sev: food.epa_dha_mg<0.3*edt?2:1,
    why: veg ? `EPA+DHA is only ${Math.round(food.epa_dha_mg)}mg vs the ${Math.round(edt)}mg goal. A meat-free diet has almost none, and algae oil supplies the same EPA and DHA fish oil does.`
             : `EPA+DHA is only ${Math.round(food.epa_dha_mg)}mg vs the ${Math.round(edt)}mg goal, very hard to hit without fatty fish.`});
  const protTgt = +curTargets().tPro;
  const protPct = (protTgt>0) ? food.protein_g/protTgt : 1;
  const powderFood = FOODS.find(f => plant ? /^Pea & rice protein powder/i.test(f.name) : /^Whey protein powder/i.test(f.name));
  const powderOut = powderFood && /can’t have|allerg|dairy|vegan|ovo|vegetarian|halal|kosher|gluten/i.test(exclusion(powderFood, P) || "");
  if(powderOut){  }
  else if(protPct < 0.95){
    gaps.push({key: plant?"protein_plant":"protein_whey", sev: protPct<0.9?2:1,
      why:`Protein lands at ${Math.round(protPct*100)}% from food alone, a scoop closes the gap.`});
  } else if(plant){
    gaps.push({key:"protein_plant", sev:1,
      why:`Hitting protein on a ${P.diet} diet is much easier with a shake, optional, but most clients lean on one.`});
  } else {
    gaps.push({key:"protein_whey", sev:0,
      why:`Optional, a convenient, great-tasting way to top up protein on busy days.`});
  }
  const lowCount = MICRO_KEYS.filter(k=>pct(k)<0.65).length;
  const mPick = SUPP_BY_KEY.multi ? suppFor(SUPP_BY_KEY.multi, P) : null;
  const suggestMulti = lowCount>=4 && !!mPick && ulOvershoot(mPick.add||{}, planFoodDays(P)) === 0;
  const multiIn = (P.supplements && P.supplements.multi) || suggestMulti;
  const mAdd = (multiIn && mPick) ? (mPick.add || {}) : {};
  const pctM = (k)=>{ const tg=microTarget(k); return tg>0 ? (food[k]+(mAdd[k]||0))/tg : 1; };
  const withMulti = k => (mAdd[k]||0) > 0 ? " with the multi" : "";
  const b12Low = Math.min(...planFoodDays(P).map(t => (t.vit_b12_ug||0) / (microTarget("vit_b12_ug")||2.4)));
  if(plant && b12Low < 0.85) gaps.push({key:"b12", sev:2,
    why:`B12 is near-zero in plant foods, supplementing is essential on a ${P.diet} diet.`});
  const labOK = k => (((P.labs || {}).results || {})[k] === "normal");
  if(pctM("vit_d_ug") < 0.7 && !labOK("vitd")) gaps.push({key:"vitd", sev:1,
    why:`Vitamin D is ${Math.round(pctM("vit_d_ug")*100)}% of target${withMulti("vit_d_ug")}, food alone rarely covers it.`});
  if(pctM("calcium_mg") < 0.75 && veg) gaps.push({key:"calcium", sev:1,
    why:`Calcium is ${Math.round(pctM("calcium_mg")*100)}% of target${withMulti("calcium_mg")} on a dairy-light plan.`});
  if(pctM("iron_mg") < 0.8 && (P.sex==="female"||veg) && !labOK("iron")) gaps.push({key:"iron", sev:1,
    why:`Iron is ${Math.round(pctM("iron_mg")*100)}% of target${withMulti("iron_mg")}${veg?" (plant iron absorbs less)":""}, supplement if labs run low.`});
  if(pctM("magnesium_mg") < 0.7) gaps.push({key:"magnesium", sev:1,
    why:`Magnesium is ${Math.round(pctM("magnesium_mg")*100)}% of target${withMulti("magnesium_mg")}, a common shortfall.`});
  if(suggestMulti) gaps.push({key:"multi", sev:1, why:`${lowCount} micronutrients sit under 65%, a multivitamin is cheap insurance.`});
  gaps.push({key:"creatine", sev:0, why: P.goal==="gain"
    ? `Optional: adds to the strength and muscle you gain from training (vegans benefit most, low dietary creatine).`
    : `Optional: protects strength &amp; muscle in a deficit (vegans benefit most, low dietary creatine).`});
  return gaps.sort((a,b)=>b.sev-a.sev);
}
const UL_TOTAL = { vit_d_ug:[100,"Vitamin D","mcg"], zinc_mg:[40,"Zinc","mg"], selenium_ug:[400,"Selenium","mcg"],
  vit_b6_mg:[100,"Vitamin B6","mg"], vit_c_mg:[2000,"Vitamin C","mg"], iron_mg:[45,"Iron","mg"],
  calcium_mg:[2500,"Calcium","mg"], manganese_mg:[11,"Manganese","mg"], copper_mg:[10,"Copper","mg"] };
const UL_SUPP = { niacin_mg:[35,"Niacin from supplements","mg"], magnesium_mg:[350,"Magnesium from supplements","mg"], vit_e_mg:[1000,"Vitamin E from supplements","mg"],
  folate_ug:[1000,"Folic acid from supplements","mcg"], vit_a_ug:[3000,"Vitamin A from supplements","mcg"] };
function suppULWarnings(){
  if(!state.meals.length) return [];
  const P = state.profile, supp = {};
  SUPPLEMENTS.forEach(s=>{ if(P.supplements && P.supplements[s.key]){ const add = suppFor(s,P).add; for(const k in add) supp[k]=(supp[k]||0)+add[k]; } });
  const all = {};
  planFoodDays(P).forEach(t => { for(const k in t) all[k] = Math.max(all[k]||0, (t[k]||0) + (supp[k]||0)); });
  const amt = (k,v,u)=> k==="vit_d_ug" ? `${Math.round(v)}${u} (${(Math.round(v*40/100)*100).toLocaleString()} IU)` : `${Math.round(v)}${u}`;
  const out = [];
  for(const k in UL_TOTAL){ const [ul,name,u]=UL_TOTAL[k];
    if((supp[k]||0)>0 && all[k]>ul) out.push(`${name} comes to about ${amt(k,all[k],u)} on the plan's highest day with the supplements, over the ${amt(k,ul,u)} adult upper limit.`); }
  for(const k in UL_SUPP){ const [ul,name,u]=UL_SUPP[k];
    if((supp[k]||0)>ul) out.push(`${name} is ${amt(k,supp[k],u)} a day, over the ${amt(k,ul,u)} adult upper limit.`); }
  return out;
}
const EPA_DHA_ALL_MG = 3000;
function fishOilNote(){
  const P = state.profile; if(!P.supplements || !P.supplements.fishoil) return "";
  const pills = SUPPLEMENTS.reduce((a,s)=>a + (P.supplements[s.key] ? (suppFor(s,P).add||{}).epa_dha_mg||0 : 0), 0);
  const over = [];
  state.week.forEach((d,i)=>{ if(!(d.meals||[]).length) return; const mg = mealsTotals(d.meals,false).epa_dha_mg + pills;
    if(mg > EPA_DHA_ALL_MG) over.push(`${numberedDays()?dayLabel(i):d.name.slice(0,3)} ${Math.round(mg).toLocaleString()} mg`); });
  return over.length ? `Fish oil plus the day's fish is over ${EPA_DHA_ALL_MG.toLocaleString()} mg of EPA and DHA, the FDA figure for all sources: ${over.join(", ")}.` : "";
}
const GELATIN_RISK = new Set(["omega3","vitamin_d","multivitamin","iron","calcium"]);
function suppBrandsAllowed(guideKey, P){
  const g = SUPP_GUIDE_BY_KEY[guideKey]; if(!g || !g.brands || !g.brands.length) return [];
  const preferVegan = P.diet==="vegan"||P.diet==="ovo" || ((P.halal||P.kosher||P.diet==="vegetarian") && GELATIN_RISK.has(guideKey)) || (guideKey==="omega3" && algaeOnly(P));
  let bs = g.brands.slice();
  if(preferVegan){ const v=bs.filter(b=>b.vegan); if(v.length) bs=v; }
  return bs;
}
function suppBrands(guideKey, P, n){
  let bs = suppBrandsAllowed(guideKey, P);
  const s = SUPPLEMENTS.find(x => x.variants && SUPP_GUIDE_KEY[x.key]===guideKey);
  if(s){
    const pick = suppFor(s, P), days = planFoodDays(P);
    bs = bs.filter(b => { const v = suppVariant(s, b.name, P); return !v || sameBrand(b.name, pick.brand) || ulOvershoot(v.add||{}, days) === 0; });
    bs.sort((a,b) => (sameBrand(b.name, pick.brand)?1:0) - (sameBrand(a.name, pick.brand)?1:0));
  }
  return bs.slice(0, n||2);
}
function suppBrandHTML(guideKey, P, s){
  return suppBrands(guideKey, P, 3).map(b0=>{ const b = brandShown(b0, s, P);
    const cert = b.certified ? `<span class="supp-cert" title="${esc(b.why||"")}">✓ 3rd-party tested</span>` : "";
    return `<a class="supp-brand" href="${amazonProductUrl(b)}" target="_blank" rel="noopener noreferrer">${esc(b.name)}, ${esc(b.product)}${cert}<span class="supp-az">order ↗</span></a>`;
  }).join("");
}
function renderSuppSuggest(){
  const wrap=$("suppSuggest"); if(!wrap) return;
  const gaps = state.meals.length ? detectGaps() : [];
  if(!gaps.length){ wrap.innerHTML=""; return; }
  const P=state.profile;
  const rows = gaps.map(gp=>{
    const s = SUPP_BY_KEY[gp.key]; if(!s || !suppVisible(s,P.diet)) return "";
    const on = !!(P.supplements && P.supplements[gp.key]);
    const gk = SUPP_GUIDE_KEY[gp.key], g = SUPP_GUIDE_BY_KEY[gk];
    const dose = s.variants ? suppDose(s,P) : ((g&&g.dose) || s.dose || "");
    const brands = suppBrandHTML(gk, P, s);
    return `<div class="supp-rec ${on?'on':''}">
      <div class="supp-rec-head">
        <button class="supp-add" data-k="${gp.key}">${on?'✓ added':'+ add'}</button>
        <b>${esc(suppLabel(s,P))}</b> <span class="supp-dose">${esc(dose)}</span>
      </div>
      <div class="supp-why">${gp.why}</div>
      ${brands?`<div class="supp-brands">${brands}</div>`:""}
    </div>`;
  }).join("");
  const halalNote = (P.halal||P.kosher) ? `<div class="supp-halal">Many fish-oil &amp; vitamin softgels use pork/bovine gelatin. We've shown the plant-based (gelatin-free) options, otherwise choose a ${P.halal?"halal":"kosher"}-certified version.</div>` : "";
  const ul = suppULWarnings();
  const ulNote = ul.length ? `<div class="supp-halal"><b>Upper-limit check (coach only):</b> ${ul.map(esc).join(" ")}</div>` : "";
  const fish = fishOilNote(), fishNote = fish ? `<div class="supp-halal"><b>Fish oil check (coach only):</b> ${esc(fish)}</div>` : "";
  wrap.innerHTML = `<h3>Suggested supplements <span class="sub">· food first, these only fill what the plan can't</span></h3>${halalNote}${ulNote}${fishNote}${rows}${amazonDisclosure()}`;
  wrap.querySelectorAll(".supp-add").forEach(btn=>btn.addEventListener("click",()=>{
    const k=btn.dataset.k; P.supplements=P.supplements||{}; P.supplements[k]=!P.supplements[k];
    markDirty(); renderScore(); renderSupplementChips();
  }));
}
function supplementOrderList(){
  const P=state.profile;
  return SUPPLEMENTS.filter(s=>P.supplements && P.supplements[s.key] && suppVisible(s,P.diet)).map(s=>{
    const b = brandShown(suppBrands(SUPP_GUIDE_KEY[s.key], P, 1)[0] || null, s, P);
    return { label:suppLabel(s,P), dose:suppDose(s,P), brand:b, when:suppWhen(s,P) };
  });
}

const flaggedScreens = () => SCREEN_FLAGS.filter(s => state.profile.screen && state.profile.screen[s.key]);
function renderScreenChips(){
  const wrap=$("screenChips");
  wrap.innerHTML = SCREEN_FLAGS.map(s=>
    `<span class="chip ${state.profile.screen[s.key]?"on":""}" data-k="${s.key}">${esc(s.label)}</span>`).join("");
  wrap.querySelectorAll(".chip").forEach(c=>c.addEventListener("click", ()=>{
    const k=c.dataset.k; state.profile.screen[k]=!state.profile.screen[k]; c.classList.toggle("on");
    markDirty(); updateScreenBanner(); if(state.meals.length) renderMeals();
  }));
}
function scopeBannerHTML(){
  const f=flaggedScreens(); if(!f.length) return "";
  const glp1 = state.profile.screen.glp1;
  return `⚠ <b>Scope check, route to a physician / registered dietitian.</b> Flagged: ${f.map(x=>esc(x.label)).join(", ")}. `
       + `This is outside general-wellness coaching scope; have it reviewed under clinical oversight before issuing an individualized plan.`
       + (glp1 ? ` <b>GLP-1 clients require RD/MD nutrition oversight.</b>` : "");
}
function updateScreenBanner(){
  const b=$("screenBanner"); const html=scopeBannerHTML();
  if(html){ b.innerHTML=html; b.classList.remove("hidden"); } else { b.classList.add("hidden"); b.innerHTML=""; }
}

function planFiberFloor(cal){ return Math.max(30, 14*(cal||0)/1000); }
function realKcalOf(pro, carb, fat, cal){ const f=planFiberFloor(cal); return pro*4 + (carb-f)*4 + f*2 + fat*9; }
function carbsForCalories(cal, pro, fat){ const f=planFiberFloor(cal); return Math.max(0, (cal - pro*4 - fat*9 + 2*f)/4); }
function updateMacroHint(){
  const pro=+$("tPro").value||0, carb=+$("tCarb").value||0, fat=+$("tFat").value||0, cal=+$("tCal").value||0;
  const real=realKcalOf(pro,carb,fat,cal); const diff=real-cal;
  let msg=`These macros deliver about ${Math.round(real)} cal from real food`;
  if(cal){
    if(Math.abs(diff)<=25) msg += ` · matches your ${cal} target ✓`;
    else msg += ` · ${diff>0?"+":""}${Math.round(diff)} vs your ${cal} target. Carbs at ${Math.round(carbsForCalories(cal,pro,fat))}g would land on it (protein and fat unchanged).`;
  }
  $("macroMathHint").textContent=msg;
}

let undoBuf = null;
function snapshotMeals(){
  undoBuf = JSON.parse(JSON.stringify(state.meals));
  updateUndoBtn(); markDirty();
}
function undoMeals(){
  if (undoBuf === null) return;
  const cur = state.meals;
  setMeals(undoBuf);
  undoBuf = cur;
  syncPrepBatch();
  render();
}
function updateUndoBtn(){ const b=$("undoBtn"); if(b) b.disabled = (undoBuf===null); }

function planAsText(){
  const P = readForm(); state.profile = P;
  const t = totals();
  const L = [];
  L.push(`${(P.name||"Meal plan").toUpperCase()}, OB Health`);
  L.push(`Daily: ${Math.round(t.kcal)} cal · P${Math.round(t.protein_g)} C${Math.round(t.carb_g)} F${Math.round(t.fat_g)} · fiber ${Math.round(t.fiber_g)}g`);
  L.push(`Targets: ${P.tCal} cal · P${P.tPro} C${P.tCarb} F${P.tFat}`);
  state.meals.forEach(m=>{
    const mm = mealMacros(m);
    L.push("");
    L.push(`${m.name.toUpperCase()}, ${Math.round(mm.kcal)} cal (P${Math.round(mm.protein_g)} C${Math.round(mm.carb_g)} F${Math.round(mm.fat_g)})`);
    m.items.forEach(it=>{
      const f = FOOD_BY_ID[it.id]; if(!f) return;
      L.push(`• ${f.name}, ${bestPortion(f, it.grams)}`);
      if (f.recipe){
        const ings = (f.ingredients||[]).map(i=>`${i.name} ${i.g}g`).join(", ");
        L.push(`   ↳ Recipe${f.makes>1?" (makes "+f.makes+")":""}: ${ings}`);
        safeSteps(f).forEach((s,si)=>L.push(`      ${si+1}. ${s}`));
      }
    });
  });
  L.push("");
  L.push(`Omega-3 ${fmt(t.omega3_g)}g · EPA+DHA ${Math.round(t.epa_dha_mg)}mg`);
  L.push("General wellness recommendations only, not medical advice. Consult your physician.");
  return L.join("\n");
}
function copyText(s){
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(s);
  const ta=document.createElement("textarea"); ta.value=s; document.body.appendChild(ta);
  ta.select(); document.execCommand("copy"); ta.remove();
  return Promise.resolve();
}

function exportClients(){
  const store = loadStore();
  if (!Object.keys(store).length){ uiAlert("No saved clients to back up yet, hit Save first."); return; }
  const payload = { app:"ob-meal-planner", version:1, exported:new Date().toISOString(), clients:store };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {type:"application/json"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "ob-meal-planner-clients-" + new Date().toISOString().slice(0,10) + ".json";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 2000);
  flash($("exportClientsBtn"), "Saved ✓");
}
function importClientsFile(file){
  const rd = new FileReader();
  rd.onload = () => {
    try{
      const data = JSON.parse(rd.result);
      const clients = (data && data.clients && typeof data.clients==="object") ? data.clients
                    : (data && typeof data==="object" && !Array.isArray(data) ? data : null);
      if (!clients) throw new Error("bad format");
      const valid = c => c && typeof c.profile==="object" && !Array.isArray(c.profile)
                      && (c.week===undefined || (Array.isArray(c.week) && c.week.every(d=>d && Array.isArray(d.meals))));
      const sanitize = c => {
        const p=c.profile; ["tCal","tPro","tCarb","tFat"].forEach(k=>{ const v=+p[k]; p[k]=isFinite(v)&&v>=0?v:0; });
        p.meals=Math.max(3,Math.min(6,+p.meals||4));
        return c;
      };
      const names = Object.keys(clients).filter(n => valid(clients[n]));
      const skipped = Object.keys(clients).length - names.length;
      if (!names.length) throw new Error("no valid clients");
      const store = loadStore();
      const dups = names.filter(n => store[n]);
      const msg = `Import ${names.length} client${names.length>1?"s":""}?` +
                  (dups.length ? ` ${dups.length} existing will be overwritten (${dups.join(", ")}).` : "") +
                  (skipped ? ` (${skipped} malformed entr${skipped>1?"ies":"y"} skipped.)` : "");
      uiConfirm(msg, ()=>{
        names.forEach(n => store[n] = sanitize(clients[n]));
        if(saveStore(store)){ refreshClientSelect($("clientSelect").value); flash($("importClientsBtn"), "Imported ✓"); }
      }, null, "Import");
    }catch(e){
      uiAlert("Couldn't read that file, it doesn't look like an OB Meal Planner backup.");
    }
  };
  rd.readAsText(file);
}

function generateMacros(){
  const cal=+$("tCal").value||0, P=+$("tPro").value||0;
  let C=+$("tCarb").value||0, F=+$("tFat").value||0;
  if(cal<=0){ uiAlert("Set a calorie target first, it's the anchor the macros fill to."); $("tCal").focus(); return; }
  if(P<=0){ uiAlert("Enter protein first (protein is always set), then I'll fill the rest."); $("tPro").focus(); return; }
  const pCal=4*P;
  if(pCal>cal){ uiAlert("Protein alone is "+Math.round(pCal)+" cal, over the "+cal+" cal target. Lower protein or raise calories."); return; }
  const cBlank = C<=0, fBlank = F<=0, rem = cal-pCal;
  if(cBlank && fBlank){
    const fatCal=Math.min(rem, 0.25*cal);
    F=fatCal/9; C=(rem-fatCal)/4;
  } else if(cBlank){
    C=carbsForCalories(cal, P, F);
  } else if(fBlank){
    F=(cal-pCal-4*C)/9;
  } else {
    const newC=carbsForCalories(cal, P, F);
    if(newC>=0) C=newC; else { C=0; F=(cal-pCal)/9; }
  }
  $("tCarb").value=Math.max(0,Math.round(C));
  $("tFat").value=Math.max(0,Math.round(F));
  state.profile.tCarb=+$("tCarb").value; state.profile.tFat=+$("tFat").value;
  updateMacroHint();
  if(state.meals.length) renderScore();
}

let dirty=false;
function markDirty(){ syncPrepBatch(); if(!dirty){ dirty=true; updateSaveMarker(); } }
function clearDirty(){ if(dirty){ dirty=false; updateSaveMarker(); } }
function updateSaveMarker(){ const b=$("saveClientBtn"); if(b) b.textContent = dirty ? "Save •" : "Save"; }

const LS="ob_meal_clients_v1";
const loadStore = () => { try{ return JSON.parse(localStorage.getItem(LS))||{}; }catch(e){ return {}; } };
const LS_KEEP = "ob_meal_clients_v1_keep";
const loadKeep = () => { try{ return JSON.parse(localStorage.getItem(LS_KEEP))||{}; }catch(e){ return {}; } };
function saveKeep(o){ try{ localStorage.setItem(LS_KEEP, JSON.stringify(o)); }catch(e){  } }
function saveStore(o){
  try{ localStorage.setItem(LS, JSON.stringify(o)); const k=loadKeep(); Object.keys(o).forEach(n=>{ k[n]=o[n]; }); saveKeep(k); return true; }
  catch(e){ uiAlert("Couldn't save, your browser storage is full or you're in private browsing. Use ⬇ Backup to download your clients now so you don't lose them."); return false; }
}
const LS_HIST = "ob_meal_history_v1", HIST_PER = 8, HIST_CHARS = 1500000;
const loadHist = () => { try{ return JSON.parse(localStorage.getItem(LS_HIST))||{}; }catch(e){ return {}; } };
const recFp = r => { const s = JSON.stringify({ profile:(r||{}).profile, week:(r||{}).week }); let h = 5381;
  for(let i=0;i<s.length;i++) h = ((h<<5)+h+s.charCodeAt(i))>>>0; return h.toString(16).padStart(8,"0"); };
function saveHist(h){
  const biggest = () => Object.keys(h).filter(n => h[n].length > 1).sort((a,b) => h[b].length - h[a].length)[0];
  Object.keys(h).forEach(n => { h[n] = (h[n]||[]).slice(0, HIST_PER); });
  while(JSON.stringify(h).length > HIST_CHARS){ const n = biggest(); if(!n) break; h[n].pop(); }
  for(let tries = 0; tries < 30; tries++){
    try{ localStorage.setItem(LS_HIST, JSON.stringify(h)); return true; }
    catch(e){ const n = biggest(); if(!n) return false; h[n].pop(); }
  }
  return false;
}
function pushHist(name, rec, note){
  if(!name || !rec || !rec.week) return;
  const h = loadHist(), list = h[name] || [], fp = recFp(rec);
  if(list[0] && list[0].fp === fp) return;
  list.unshift({ t:new Date().toISOString(), note:note||"saved", fp, rec:JSON.parse(JSON.stringify({ profile:rec.profile, week:rec.week, dayIdx:rec.dayIdx||0 })) });
  h[name] = list; saveHist(h);
}
function catchUpHistory(){
  const store = loadStore(), h = loadHist();
  Object.keys(store).forEach(n => { const l = h[n] || [];
    if(!l.length) pushHist(n, store[n], "first kept");
    else if(l[0].fp !== recFp(store[n])) pushHist(n, store[n], "changed outside the planner"); });
}

const DAY_WORDS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const andList = a => a.length <= 1 ? (a[0]||"") : a.slice(0,-1).join(", ") + " and " + a[a.length-1];
function planDiff(oldRec, newRec){
  const A = oldRec || {}, B = newRec || {}, PA = A.profile || {}, PB = B.profile || {};
  const coach = [], client = [];
  const tg = [["tCal","Calories",""],["tPro","Protein","g"],["tCarb","Carbs","g"],["tFat","Fat","g"]]
    .filter(([k]) => Math.round(+PA[k]||0) !== Math.round(+PB[k]||0)).map(([k,l,u]) => `${l} ${Math.round(+PA[k]||0)}${u} -> ${Math.round(+PB[k]||0)}${u}`);
  if(tg.length) coach.push("Targets: " + tg.join("; "));
  const groups = new Map(), byMeal = new Map();
  const n = Math.max((A.week||[]).length, (B.week||[]).length);
  const planDays = [...Array(n).keys()].filter(i => ((A.week||[])[i]||{meals:[]}).meals.length || ((B.week||[])[i]||{meals:[]}).meals.length).length;
  for(let i = 0; i < n; i++){
    const da = (A.week||[])[i] || { meals:[] }, db = (B.week||[])[i] || { meals:[] }, day = db.name || da.name || DAY_WORDS[i] || `Day ${i+1}`;
    const names = [...new Set([...(da.meals||[]).map(m => m.name), ...(db.meals||[]).map(m => m.name)])];
    names.forEach(mn => {
      const ma = (da.meals||[]).find(m => m.name===mn), mb = (db.meals||[]).find(m => m.name===mn);
      const add = (t, kind) => { const k = `${mn}|${t}`; if(!groups.has(k)) groups.set(k, { meal:mn, t, kind, days:[] }); groups.get(k).days.push(day); };
      if(!ma){ add(`new: ${mb.dish||mn}`, "dish"); return; }
      if(!mb){ add("removed", "dish"); return; }
      if((ma.dish||"") !== (mb.dish||"")) add(`${ma.dish||"(no name)"} -> ${mb.dish||"(no name)"}`, "dish");
      const ga = new Map((ma.items||[]).map(it => [it.id, it.grams])), gb = new Map((mb.items||[]).map(it => [it.id, it.grams]));
      gb.forEach((g, id) => { const f = FOOD_BY_ID[id], nm = f ? f.name : id;
        if(!ga.has(id)) add(`+ ${nm} ${Math.round(g)}g`, "food");
        else { const g0 = ga.get(id); if(Math.abs(g - g0) >= Math.max(2, g0*0.03)) add(`${nm} ${Math.round(g0)}g -> ${Math.round(g)}g`, "grams"); } });
      ga.forEach((g, id) => { if(!gb.has(id)){ const f = FOOD_BY_ID[id]; add(`- ${f ? f.name : id} ${Math.round(g)}g`, "food"); } });
      const words = c => ["method","prepMethod","season","note"].map(k => String((c||{})[k]||"")).join("|");
      if((ma.dish||"") === (mb.dish||"") && words(ma.cook) !== words(mb.cook)) add("steps changed", "steps");
    });
  }
  const dayList = d => d.length === planDays ? "every day" : andList(d);
  groups.forEach(g => { coach.push(`${dayList(g.days)}, ${g.meal}: ${g.t}`); (byMeal.get(g.meal) || byMeal.set(g.meal, []).get(g.meal)).push(g); });
  const same = (a, b) => JSON.stringify(a||null) === JSON.stringify(b||null);
  const page = (label, a, b) => { if(!a && b) return `${label} added`; if(a && !b) return `${label} removed`; if(!same(a, b)) return `${label} changed`; return ""; };
  const extras = [page("Trades", (PA.trades||[]).length ? PA.trades : null, (PB.trades||[]).length ? PB.trades : null),
    page("Plug-and-play lists", PA.buildMeals, PB.buildMeals), page("'Build your own lunch' page", PA.buildLunch, PB.buildLunch), page("Travel page", PA.travel, PB.travel),
    page("'When plans change' card", (PA.rules||[]).length ? PA.rules : null, (PB.rules||[]).length ? PB.rules : null),
    page("'How to use it' lines", (PA.howTo||[]).length ? PA.howTo : null, (PB.howTo||[]).length ? PB.howTo : null),
    PA.note !== PB.note && (PA.note || PB.note) ? "The note at the top changed" : "",
    (PA.plugAndPlay !== false) !== (PB.plugAndPlay !== false) ? `Plug-and-play pages switched ${PB.plugAndPlay === false ? "off" : "on"}` : "",
    !!PA.travelPage !== !!PB.travelPage && !PB.travel ? `Travel-day page switched ${PB.travelPage ? "on" : "off"}` : ""].filter(Boolean);
  extras.forEach(x => coach.push(x));
  if(PA.buildMeals && PB.buildMeals && !same(PA.buildMeals, PB.buildMeals)){
    const ids = bm => new Map((bm.blocks||[]).flatMap(b => (b.groups||[]).flatMap(g => (g.items||[]).map(it => [`${b.title}|${it.id}`, it.grams]))));
    const a = ids(PA.buildMeals), b = ids(PB.buildMeals);
    b.forEach((g, k) => { const [bt, id] = k.split("|"), f = FOOD_BY_ID[id]; if(!a.has(k)) coach.push(`Plug-and-play ${bt}: + ${f ? f.name : id} ${g}g`); });
    a.forEach((g, k) => { const [bt, id] = k.split("|"), f = FOOD_BY_ID[id]; if(!b.has(k)) coach.push(`Plug-and-play ${bt}: - ${f ? f.name : id} ${g}g`); });
  }
  const noNum = !!PB.noTotals, num = x => Math.round(+x||0).toLocaleString("en-US");
  const tgPlain = [["tCal","calories",""],["tPro","protein","g"],["tCarb","carbs","g"],["tFat","fat","g"]]
    .filter(([k]) => Math.round(+PA[k]||0) !== Math.round(+PB[k]||0)).map(([k,l,u]) => `${l} ${num(PB[k])}${u} (was ${num(PA[k])}${u})`);
  if(tgPlain.length) client.push(noNum ? "Your portions are adjusted to your new targets." : `Your new targets: ${andList(tgPlain)}.`);
  const dishes = [...groups.values()].filter(g => g.kind==="dish" && g.t.includes("->")).map(g => g.t.split(" -> ")[1]);
  if(dishes.length) client.push(`New ${dishes.length===1 ? "dish" : "dishes"}: ${andList([...new Set(dishes)])}.`);
  const nm = x => { const f = FOODS.find(y => y.name===x); return f ? plainName(f) : String(x).toLowerCase(); };
  const phrase = t => { const m = /^(.+) (\d+)g -> (\d+)g$/.exec(t), ad = /^\+ (.+) (\d+)g$/.exec(t), rm = /^- (.+) (\d+)g$/.exec(t);
    return m ? `${m[3]}g of ${nm(m[1])} (was ${m[2]}g)` : ad ? `${ad[2]}g of ${nm(ad[1])}, new` : rm ? `no ${nm(rm[1])}` : ""; };
  const sets = new Map();
  [...groups.values()].filter(g => g.kind==="grams" || g.kind==="food").forEach(g => {
    const key = g.days.join(","), set = sets.get(key) || sets.set(key, { days:g.days, meals:new Map() }).get(key);
    const p = phrase(g.t); if(p) (set.meals.get(g.meal) || set.meals.set(g.meal, []).get(g.meal)).push(p); });
  const total = [...sets.values()].reduce((a, x) => a + [...x.meals.values()].flat().length, 0);
  const andListC = a => a.length <= 2 ? a.join(", and ") : a.slice(0,-1).join(", ") + ", and " + a[a.length-1];
  if(total > 6 || sets.size > 2) client.push("Several portions changed: your plan shows the new amounts.");
  else sets.forEach(x => { const when = x.days.length === planDays ? "Every day" : `On ${andList(x.days)}`;
    client.push(`${when}, ${andListC([...x.meals.entries()].map(([meal, ps]) => `${meal.toLowerCase()} has ${andList(ps)}`))}.`); });
  const steps = [...new Set([...groups.values()].filter(g => g.kind==="steps").map(g => g.meal.toLowerCase()))];
  if(steps.length) client.push(`The ${andList(steps)} ${steps.length===1 ? "has" : "have"} updated steps.`);
  const lunchGone = extras.includes("'Build your own lunch' page removed");
  const label = x => x.startsWith("Plug-and-play") ? (PA.buildMeals || (PA.plugAndPlay !== false && !PB.buildMeals) ? "your plug-and-play lists" : `plug-and-play lists for every meal${lunchGone ? " (in place of the 'Build your own lunch' page)" : ""}`)
    : x.startsWith("Travel page") ? `a travel page${PB.travel && /:\s*(.+)$/.test(PB.travel.title||"") ? " for " + /:\s*(.+)$/.exec(PB.travel.title)[1] : ""}`
    : x.startsWith("Trades") ? "your trades" : x.startsWith("'When plans change'") ? "the 'When plans change' tips"
    : x.startsWith("'How to use it'") ? "the 'How to use it' notes" : "";
  const added = extras.filter(x => / added$/.test(x)).map(label).filter(Boolean), updated = extras.filter(x => / changed$/.test(x)).map(label).filter(Boolean);
  if(added.length) client.push(`New at the back: ${andList(added)}.`);
  if(updated.length) client.push(`Updated: ${andList(updated)}.`);
  if(coach.length) client.push("Everything else is the same.");
  return { coach, client: coach.length ? `Your updated plan is in. ${client.join(" ")}` : "No changes.", changed: coach.length > 0 };
}

function histWhen(iso){ try{ return new Date(iso).toLocaleString(undefined, { weekday:"short", month:"short", day:"numeric", hour:"numeric", minute:"2-digit" }); }catch(e){ return iso; } }
function openHistory(){
  const name = $("clientSelect").value || (state.profile && state.profile.name) || "";
  const list = (loadHist()[name] || []);
  $("historyTitle").textContent = name ? `History: ${name}` : "History";
  $("historyDiff").classList.add("hidden"); $("historyDiff").innerHTML = "";
  if(!name){ $("historyList").innerHTML = `<div class="hist-row">Pick a saved client first.</div>`; }
  else if(!list.length){ $("historyList").innerHTML = `<div class="hist-row">No versions kept yet: one is kept every time you save.</div>`; }
  else $("historyList").innerHTML = list.map((v, i) => `<div class="hist-row${i===0 ? " current" : ""}"><div class="hist-when">${esc(histWhen(v.t))}${i===0 ? " (current)" : ""}<small>${esc(v.note||"saved")}</small></div>`
      + (i < list.length-1 ? `<button class="btn btn-ghost" data-hdiff="${i}">What changed</button>` : `<span style="color:#889;font-size:12px">first kept</span>`)
      + (i > 0 ? `<button class="btn btn-ghost" data-hopen="${i}">Open</button>` : "") + `</div>`).join("");
  $("historyList").querySelectorAll("[data-hdiff]").forEach(b => b.addEventListener("click", () => showHistDiff(name, +b.dataset.hdiff)));
  $("historyList").querySelectorAll("[data-hopen]").forEach(b => b.addEventListener("click", () => openHistVersion(name, +b.dataset.hopen)));
  $("historyBackdrop").classList.remove("hidden");
}
function closeHistory(){ $("historyBackdrop").classList.add("hidden"); }
function showHistDiff(name, i){
  const list = loadHist()[name] || [], newer = list[i], older = list[i+1]; if(!newer || !older) return;
  const d = planDiff(older.rec, newer.rec);
  const box = $("historyDiff");
  box.innerHTML = `<b>${esc(histWhen(older.t))} to ${esc(histWhen(newer.t))}</b>`
    + (d.coach.length ? `<ul>${d.coach.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p>No changes.</p>`)
    + (d.changed ? `<div style="display:flex;align-items:center;gap:8px;margin:.2em 0 .3em"><b>Message for the client</b><button id="histCopy" class="btn btn-ghost">Copy</button></div><div class="hist-msg" id="histMsg">${esc(d.client)}</div>` : "");
  box.classList.remove("hidden");
  const c = $("histCopy"); if(c) c.addEventListener("click", () => {
    const txt = d.client, done = () => flash(c, "Copied ✓");
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => { selectText($("histMsg")); });
    else selectText($("histMsg")); });
}
function selectText(el){ try{ const r = document.createRange(); r.selectNodeContents(el); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }catch(e){} }
function openHistVersion(name, i, ok){
  const v = (loadHist()[name] || [])[i]; if(!v) return;
  if(dirty && weekHasMeals() && ok !== true){
    uiConfirm("You have unsaved changes that will be lost. Open this version anyway?", () => openHistVersion(name, i, true), null, "Open it"); return; }
  closeHistory();
  if($("clientSelect").value !== name){ $("clientSelect").value = name; }
  state.profile = Object.assign(defaultProfile(), v.rec.profile);
  state.week = weekFromSaved(v.rec); state.dayIdx = Math.min(v.rec.dayIdx||0, state.week.length-1); state.meals = state.week[state.dayIdx].meals;
  state.restoredFrom = histWhen(v.t);
  undoBuf = null; updateUndoBtn(); writeForm(state.profile); updateMacroHint(); render();
  markDirty();
  uiAlert(`Opened the version from ${histWhen(v.t)}. Export it as it is, or press Save to make it the current version (the one it replaces stays in History).`);
}

let _rt = null;
function openRetarget(){
  if(!weekHasMeals()){ uiAlert("Build or load a plan first."); return; }
  _rt = null; $("rtApply").disabled = true; $("rtOut").classList.add("hidden"); $("rtOut").innerHTML = "";
  $("retargetBackdrop").classList.remove("hidden");
}
function closeRetarget(){ $("retargetBackdrop").classList.add("hidden"); }
function previewRetarget(){
  const P = readForm(), r = retargetWeek(P, state.week, { delta:+$("rtDelta").value, from:$("rtFrom").value, lock:$("rtLock").checked });
  _rt = r;
  const d = planDiff({ profile:P, week:state.week }, { profile:r.profile, week:r.week });
  const out = $("rtOut");
  out.innerHTML = (r.days.length ? `<b>Each day</b><ul>${r.days.map(x => `<li>${esc(x.name)}: ${x.before.toLocaleString("en-US")} to ${x.after.toLocaleString("en-US")} calories</li>`).join("")}</ul>` : "")
    + (r.off.length ? `<p><b>Check:</b> ${esc(r.off.join("; "))}.</p>` : "")
    + (r.notes.length ? `<p><b>Note:</b> ${esc(r.notes.join(" "))}</p>` : "")
    + `<b>What changes</b>` + (d.coach.length ? `<ul>${d.coach.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p>Nothing.</p>`)
    + (d.changed ? `<div style="display:flex;align-items:center;gap:8px;margin:.2em 0 .3em"><b>Message for the client</b><button id="rtCopy" class="btn btn-ghost">Copy</button></div><div class="hist-msg" id="rtMsg">${esc(d.client)}</div>` : "");
  out.classList.remove("hidden"); $("rtApply").disabled = !d.changed;
  const c = $("rtCopy"); if(c) c.addEventListener("click", () => { const txt = d.client, done = () => flash(c, "Copied ✓");
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => selectText($("rtMsg"))); else selectText($("rtMsg")); });
}
function applyRetarget(){
  const r = _rt; if(!r) return; _rt = null;
  state.week.forEach((d, i) => { if(r.week[i]) d.meals = r.week[i].meals; });
  state.meals = state.week[state.dayIdx].meals;
  ["tCal","tCarb","tFat"].forEach(k => { state.profile[k] = r.profile[k]; if($(k)) $(k).value = r.profile[k]; });
  closeRetarget(); updateMacroHint(); render(); markDirty();
  uiAlert(`Applied: ${(+r.profile.tCal).toLocaleString("en-US")} calories a day. Press Save to keep it (the version before stays in History).`);
}

let _dlgYes=null, _dlgNo=null;
function uiDialog(msg, opts){
  opts=opts||{};
  const bd=$("dialogBackdrop"); if(!bd) return;
  const hasInput = opts.input!==undefined;
  $("dialogMsg").textContent = msg;
  $("dialogInput").classList.toggle("hidden", !hasInput);
  if(hasInput) $("dialogInput").value = opts.input;
  $("dialogCancel").classList.toggle("hidden", !opts.cancel);
  $("dialogOk").textContent = opts.okText || "OK";
  _dlgYes = opts.onYes || null; _dlgNo = opts.onNo || null;
  bd.classList.remove("hidden");
  setTimeout(()=>{ if(hasInput){ $("dialogInput").focus(); $("dialogInput").select(); } else $("dialogOk").focus(); }, 0);
}
function closeDialog(yes){
  const bd=$("dialogBackdrop"); if(!bd || bd.classList.contains("hidden")) return;
  bd.classList.add("hidden");
  const y=_dlgYes, n=_dlgNo, val=$("dialogInput").value;
  _dlgYes=_dlgNo=null;
  if(yes){ if(y) y(val); } else if(n) n();
}
function uiAlert(msg){ uiDialog(msg, {}); }
function uiConfirm(msg, onYes, onNo, okText){ uiDialog(msg, {cancel:true, onYes, onNo, okText}); }
function uiPrompt(msg, def, onOk){ uiDialog(msg, {cancel:true, input:def||"", onYes:onOk}); }
function refreshClientSelect(sel){
  const store=loadStore(); const names=Object.keys(store).sort();
  $("clientSelect").innerHTML = `<option value="">+ New client</option>` +
    names.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join("");
  if(sel) $("clientSelect").value=sel;
}
function saveCurrent(ok){
  const P=readForm(); P.name=(P.name||"").trim(); state.profile=P;
  if(!P.name){ uiAlert("Give the client a name first (top of the left panel)."); $("pName").focus(); return; }
  const store=loadStore();
  if(store[P.name] && $("clientSelect").value!==P.name && ok!==true){
    uiConfirm(`A client named "${P.name}" already exists. Overwrite it?`, ()=>saveCurrent(true), null, "Overwrite"); return; }
  store[P.name]={ profile:P, week:state.week, dayIdx:state.dayIdx };
  if(saveStore(store)){ pushHist(P.name, store[P.name], state.restoredFrom ? `saved, from the ${state.restoredFrom} version` : "saved"); state.restoredFrom = "";
    refreshClientSelect(P.name); clearDirty(); flash($("saveClientBtn"),"Saved ✓"); }
}
function weekFromSaved(c){
  if (c.week && Array.isArray(c.week) && c.week.length) {
    const w = newWeek();
    c.week.forEach((d,i)=>{ if(w[i]) w[i].meals = d.meals||[]; });
    return w;
  }
  const w = newWeek();
  if (c.meals && c.meals.length) w[0].meals = c.meals;
  return w;
}
function upgradeRecipeText(week){
  const R = window.OB_RETIRED_PREP || {}, M = window.OB_RETIRED_METHOD || {};
  const djb2 = s => { let h = 5381; for(let i=0;i<s.length;i++) h = ((h<<5)+h+s.charCodeAt(i))|0; return h; };
  let n = 0;
  (week||[]).forEach(d=>(d.meals||[]).forEach(m=>{
    const c = m && m.cook; if(!c || !m.dish) return;
    const t = tplByTitle(m.dish); if(!t) return;
    if(c.prepMethod && t.prepMethod && R[djb2(String(c.prepMethod))] === m.dish){ c.prepMethod = t.prepMethod; c.makes = t.makes; n++; }
    if(c.method && t.method && !t.prepMethod && c.method !== t.method && M[djb2(String(c.method))] === m.dish){ c.method = t.method; n++; }
  }));
  return n;
}
function loadClient(name, ok){
  if(dirty && weekHasMeals() && ok!==true){
    $("clientSelect").value = state.profile.name || "";
    uiConfirm("You have unsaved changes that will be lost. Continue without saving?",
      ()=>{ $("clientSelect").value = name; loadClient(name, true); }, null, "Discard changes");
    return;
  }
  if(!name){ state.profile=defaultProfile(); state.week=newWeek(); state.dayIdx=0; state.meals=state.week[0].meals;
             undoBuf=null; updateUndoBtn(); writeForm(state.profile); updateMacroHint(); clearDirty(); render(); return; }
  const store=loadStore(); const c=store[name]; if(!c) return;
  state.restoredFrom = "";
  state.profile=Object.assign(defaultProfile(), c.profile);
  state.week=weekFromSaved(c);
  upgradeRecipeText(state.week);
  state.dayIdx=Math.min(c.dayIdx||0, state.week.length-1);
  state.meals=state.week[state.dayIdx].meals;
  undoBuf=null; updateUndoBtn();
  writeForm(state.profile); updateMacroHint(); clearDirty(); render();
}
function deleteClient(ok){
  const name=$("clientSelect").value; if(!name){ return; }
  if(ok!==true){ uiConfirm(`Delete client "${name}"? This can't be undone.`, ()=>deleteClient(true), null, "Delete"); return; }
  const store=loadStore(); delete store[name]; saveStore(store);
  const k=loadKeep(); delete k[name]; saveKeep(k);
  refreshClientSelect(""); loadClient("", true);
}
function offerLostClients(){
  const store = loadStore(), keep = loadKeep();
  if(!Object.keys(keep).length){ if(Object.keys(store).length) saveKeep(store); return; }
  const lost = Object.keys(keep).filter(n => !(n in store));
  if(!lost.length) return;
  const names = lost.slice(0,6).join(", ") + (lost.length>6 ? ` and ${lost.length-6} more` : "");
  uiConfirm(`${lost.length===1 ? "1 saved client is" : lost.length+" saved clients are"} missing from this browser's client list: ${names}. A copy was kept. Restore ${lost.length===1?"it":"them"}?`,
    ()=>{ const s2=loadStore(); lost.forEach(n=>{ if(!(n in s2)) s2[n]=keep[n]; }); if(saveStore(s2)) refreshClientSelect($("clientSelect").value); },
    null, "Restore");
}
function flash(btn,msg){ const o=btn.textContent; btn.textContent=msg; setTimeout(()=>btn.textContent=o,1200); }

const PROPER_WORDS = ["Normandy","Greek","Italian","Mexican","Thai","Indian","Japanese","Korean","Chinese","French","Cajun","Parmesan","Swiss","Dijon","Caesar","Buffalo"];
let PROPER_RE = null;
function properCase(s){
  if(!PROPER_RE){
    const names = new Set(PROPER_WORDS);
    FOODS.forEach(f => String(f.brands||"").split(/,\s*/).forEach(b => { b = b.replace(/\s*\(.*\)\s*$/,"").trim(); if(/[A-Z]/.test(b) && b.length>2) names.add(b); }));
    const list = [...names].sort((a,b)=>b.length-a.length);
    PROPER_RE = { list, re: new RegExp("\\b(" + list.map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|") + ")(?![\\w'])", "gi") };
  }
  return String(s).replace(PROPER_RE.re, m => PROPER_RE.list.find(x => x.toLowerCase()===m.toLowerCase()) || m);
}

const STORE_ORDER = ["Protein","Seafood","Eggs & Dairy","Vegetables","Fruits","Grains & Starches","Legumes","Nuts & Seeds","Fats & Oils","Condiments & Misc"];
const foodByName = name => FOODS.find(f => f.name === name);
function purchaseAmount(f, cookedG){
  const y = f && window.OB_COOK_YIELD && window.OB_COOK_YIELD[f.name];
  if(!y) return { grams: cookedG, form: /cooked|baked, flesh|roasted|boiled/i.test((f&&f.name)||"") ? "cooked" : "" };
  return { grams: cookedG * y.factor, form: y.buy };
}
const MX_SHELF = [[/^sweet potato/i,"camote"],[/^beef, ground/i,"carne molida de res magra, 93/7 o 95/5"],[/^turkey, ground/i,"pavo molido"],
  [/^chicken breast/i,"pechuga de pollo"],[/^salmon/i,"salmón"],[/^tuna, light, canned in water/i,"atún en agua"],[/^tuna/i,"atún"],[/^marinara/i,"salsa para pasta"],[/^egg white/i,"claras de huevo"],[/^egg, whole/i,"huevo"],
  [/^greek yogurt/i,"yogur griego"],[/^cottage cheese/i,"queso cottage"],[/^feta/i,"queso feta"],[/^goat cheese/i,"queso de cabra"],[/^almonds/i,"almendras"],
  [/^parmesan/i,"queso parmesano"],[/^mozzarella/i,"queso mozzarella"],[/^whey protein/i,"proteína whey"],[/^oats/i,"avena"],
  [/^chia/i,"chía"],[/^pumpkin seeds/i,"pepitas de calabaza"],[/^nori/i,"alga nori"],[/^corn tortilla/i,"tortillas de maíz"],[/^flour tortilla/i,"tortillas de harina"],[/^cream of rice/i,"crema de arroz"],
  [/^rice cake/i,"galletas de arroz"],[/^whole wheat pasta/i,"pasta integral"],[/^chickpea pasta/i,"pasta de garbanzo"],
  [/^sourdough/i,"pan de masa madre"],[/^whole wheat bread/i,"pan integral"],[/^shrimp, raw/i,"camarón crudo, pelado"],[/^tilapia, raw/i,"filete de tilapia o pescado blanco"],[/^blueberries/i,"moras azules o arándanos"],[/^raspberries/i,"frambuesas"],[/^strawberries/i,"fresas"],[/^gelatin, unflavored/i,"grenetina sin sabor"],[/^buckwheat, dry/i,"trigo sarraceno, en grano o en hojuelas"],[/^apple, raw/i,"manzana"],
  [/^banana/i,"plátano"],[/^kiwifruit/i,"kiwi"],[/^grapes/i,"uvas"],[/^medjool/i,"dátiles medjool"],[/^dark chocolate/i,"chocolate amargo"],[/^avocado,/i,"aguacate"],
  [/^olive oil/i,"aceite de oliva"],[/^peanut butter/i,"crema de cacahuate"],[/^almond butter/i,"crema de almendra"],
  [/^almond milk/i,"bebida de almendra sin azúcar, con calcio"],[/^matcha/i,"té matcha"],[/^salsa$/i,"salsa roja o verde de frasco"],[/^cocoa powder/i,"cacao en polvo sin azúcar"],[/^spinach/i,"espinaca"],[/^romaine/i,"lechuga romana"],
  [/^arugula/i,"arúgula"],[/^iceberg/i,"lechuga"],[/^cucumber/i,"pepino"],[/^tomato/i,"jitomate"],[/^onion/i,"cebolla"],
  [/^zucchini/i,"calabacita"],[/^jicama/i,"jícama"],[/^green beans/i,"ejotes"],[/^broccoli/i,"brócoli"],[/^riced cauliflower/i,"arroz de coliflor"],
  [/^cauliflower/i,"coliflor"],[/^mushrooms/i,"champiñones"],[/^carrots/i,"zanahoria"],[/^asparagus/i,"espárragos"],
  [/^shirataki/i,"fideos shirataki"],[/^honey/i,"miel"],[/^maple syrup/i,"jarabe de maple"],[/^coffee/i,"café"]];
const MX_PANTRY = {"limes":"limones","lemons":"limón amarillo","garlic powder":"ajo en polvo","ground cumin":"comino molido","chili powder":"chile en polvo",
  "ground cinnamon":"canela molida","cooking spray":"aceite en aerosol","baking powder":"polvo para hornear","hot sauce":"salsa picante",
  "salt and pepper":"sal y pimienta","smoked paprika":"paprika ahumada","vanilla extract":"extracto de vainilla","mustard":"mostaza",
  "dried oregano":"orégano seco","oregano":"orégano","chili flakes":"chile quebrado","Italian seasoning":"hierbas italianas","soy sauce":"salsa de soya","sesame seeds":"ajonjolí"};
const esMX = w => (state.profile && state.profile.country==="MX" && MX_PANTRY[w]) ? `${w} (${MX_PANTRY[w]})` : w;
function shelfNameMX(name){
  const hit = MX_SHELF.find(([re]) => re.test(name)); if(!hit) return name;
  return String(name) + " (" + hit[1] + ")";
}
const withCelsius = s => String(s).replace(/(\d{2,3})(?:°|&deg;)F/g, (m, f) => `${Math.round((+f-32)*5/9)}°C (${f}°F)`);
const kgStr = g => g >= 1000 ? (g/1000).toFixed(2).replace(/\.?0+$/, "") + " kg" : g + "g";
const cmLabel = s => String(s).replace(/(\d+-\d+\/\d+|\d+\/\d+|\d+)"/g, (m, x) => {
  const v = x.split("-").reduce((a, p) => a + (p.includes("/") ? p.split("/")[0]/p.split("/")[1] : +p), 0);
  return String(Math.round(v*2.54*2)/2) + " cm"; });
const metricAmount = s => String(s)
  .replace(/([\d.]+) lb \((\d+)g\)/g, (m, lb, g) => kgStr(+g))
  .replace(/\s*\((?:[\d.]+ (?:fl )?oz|1 lb)(?: each)?\)/g, "")
  .replace(/\bhalf-gallon (cartons?)/g, "$1")
  .replace(/\b(\d{4,})g\b/g, (m, g) => kgStr(+g));
function shoppingAmount(f, grams){
  const g0 = grams; grams = Math.ceil(grams/5 - 0.02)*5;
  if(!f) return grams + "g";
  let extra = "";
  const ps = f.portions || [];
  const count = (per, loose) => Math.max(1, Math.ceil((g0 - (loose ? per*0.1 : Math.min(5, per*0.1)))/per));
  const pluralUnit = (u, n) => n===1 ? u
    : /^(large|medium|small)\s+[a-z]+$/i.test(u) ? u.replace(/([a-z]+)$/i, pluralWord)
    : /^(large|medium|small|each)\b/i.test(u) ? u : u.replace(/^([a-z]+)/i, pluralWord);
  if(/^(liquid )?egg whites?\b/i.test(f.name) && grams <= 70){ const n = Math.max(1, Math.round(grams/33)); return `${grams}g · ~${n} egg${n>1?"s":""} (use the white${n>1?"s":""})`; }
  if(/^(liquid )?egg whites?\b/i.test(f.name)){ const n = count(454); return `${(grams/453.6).toFixed(1)} lb (${grams}g) · ~${n} carton${n>1?"s":""} (16 oz${n>1?" each":""})`; }
  const cupL = /^(almond|soy|oat|cashew|coconut) milk\b|^milk,|^kefir\b|\bbroth\b|\bstock\b/i.test(f.name) && ps.find(p => /^1 cup\b/i.test(p.label));
  if(cupL && state.profile && state.profile.metric) return `about ${(grams/1000).toFixed(1)} litres`;
  if(state.profile && state.profile.metric && /cheese|mozzarella|feta|parmesan|cheddar|queso/i.test(f.name)) return kgStr(grams);
  if(cupL){ const half = /milk/i.test(f.name) && grams > cupL.grams*4 + 5, n = count(cupL.grams * (half ? 8 : 4));
    return `${grams}g · ~${n} ` + (half ? `half-gallon carton${n>1?"s":""}` : /kefir/i.test(f.name) ? `bottle${n>1?"s":""} (32 oz${n>1?" each":""})` : `carton${n>1?"s":""} (32 oz${n>1?" each":""})`); }
  const pack = ps.find(p => /^1 (shake|bar|bottle|pack|package|pouch|container|can)\b/i.test(p.label) && (f.brands || /^1 pack\b/i.test(p.label)));
  const packSize = pack && (pack.label.match(/\(([^)]*)\)/)||[])[1];
  if(packSize){ const n = count(pack.grams);
    return `${n} ${pluralUnit(pack.label.replace(/^1 /,"").replace(/\s*\(.*\)/,""), n)} (${packSize} each)`; }
  const PIECE_U = /\b(large|medium|small|each|egg|fillet|breast|slice|clove|wedge|banana|bun|tortilla|sheet|cake|bagel)\b/i;
  const produce = f.cat==="Fruits" || f.cat==="Vegetables" || /^potato, raw\b/i.test(f.name);
  const whole = produce && ps.find(p => /^1 (fruit|melon|head|pineapple)\b/i.test(p.label) && p.grams >= 400);
  const avo = /^avocado\b/i.test(f.name) && ps.find(p => /^1 fruit\b/i.test(p.label));
  if(avo){ const c = count(avo.grams, true); return (grams>=200 ? (Math.round(grams/45.4)/10) + " lb (" + grams + "g)" : grams + "g") + " · ~" + c + " avocado" + (c>1 ? "s" : ""); }
  if(whole){ const c = count(whole.grams), noun = /^1 head\b/i.test(whole.label) ? "head" : f.name.split(",")[0].toLowerCase().replace(/s$/,"");
    return (grams>=200 ? (Math.round(grams/45.4)/10) + " lb (" + grams + "g)" : grams + "g") + " · ~" + c + " " + (c>1 ? pluralWord(noun) : noun); }
  const berry = /^(raspberries|blackberries)\b/i.test(f.name) ? [170, "container (6 oz)"] : /^strawberries\b/i.test(f.name) ? [454, "container (1 lb)"] : null;
  const buyAs = ((typeof state!=="undefined" && state.profile && state.profile.buyNames) || {})[f.id] || "";
  if(berry && grams >= 100 && !/frozen/i.test(buyAs)){ const c = count(berry[0], true);
    return (grams>=200 ? (Math.round(grams/45.4)/10) + " lb (" + grams + "g)" : grams + "g") + " · ~" + c + " " + (c>1 ? berry[1].replace(/^container/, "containers") : berry[1]) + ", or frozen"; }
  const sizes = produce ? ps.filter(p => /^1 (small|medium|large)\b/i.test(p.label) && !/extra/i.test(p.label)) : [];
  const bestSize = sizes.length > 1 ? sizes.map(p => ({ p, over: count(p.grams, true)*p.grams - grams }))
    .sort((a,b) => (a.over - b.over) || (/medium/i.test(b.p.label) - /medium/i.test(a.p.label)))[0].p : null;
  const unit = pack || ((f.cat==="Protein"||f.cat==="Seafood"||/berr|grape|cherr/i.test(f.name)) ? null
    : (bestSize || (produce && ps.find(p => /^1 medium\b/i.test(p.label))) || ps.find(p => PIECE_U.test(p.label) && !/extra|stalk/i.test(p.label) && !(/wedge/i.test(p.label) && /cheese|feta/i.test(f.name)))));
  if(unit){ const n = grams/unit.grams; if(n>=0.7){ const c = count(unit.grams, !pack);
    const ulab = unit.label.replace(/^[\d.]+\s*/,"").replace(/\s*\(.*$/,"").replace(/, regular$/i, "").replace(/\bwhole$/i, plainName(f).split(/[ ,]/)[0]);
    extra = " · ~" + c + " " + pluralUnit(ulab, c); } }
  if(grams>=200){ return (Math.round(grams/45.4)/10) + " lb (" + grams + "g)" + extra; }
  return grams + "g" + extra;
}
const VEG_AS_SOLD = /seaweed snack|pickles|kimchi|sauerkraut|canned/i;
function weeklyGrocery(days){
  const tally = {};
  const add = (id,g)=>{ tally[id]=(tally[id]||0)+g; };
  (days || state.week).forEach(d=>(d.meals||[]).forEach(m=>(m.items||[]).forEach(it=>{
    const f=FOOD_BY_ID[it.id]; if(!f) return;
    if(f.recipe){
      const sc = (f.batch_g||f.serving_g) ? it.grams/(f.batch_g||f.serving_g) : 1;
      (f.ingredients||[]).forEach(ing=>{ const gf=foodByName(ing.name); add(gf?gf.id:"_"+ing.name, ing.g*sc); });
    } else add(it.id, it.grams);
  })));
  const rows = {};
  Object.keys(tally).forEach(id=>{
    const f=FOOD_BY_ID[id], cat=f?f.cat:"Condiments & Misc";
    let name=f?f.name:id.slice(1);
    const buy = purchaseAmount(f, tally[id]);
    if(buy.form==="dry" || buy.form==="raw")
      name = name.replace(/,?\s*(cooked|baked, flesh|baked|roasted|boiled|grilled|broiled)\b/i, ", " + buy.form)
                 .replace(/\s*\(in water\)/i, "");
    const buyNm = ((typeof state!=="undefined" && state.profile && state.profile.buyNames) || {})[id];
    if(buyNm) name = buyNm;
    if(cat==="Vegetables" && !(f && VEG_AS_SOLD.test(f.name))){
      const key = cat + "|" + name.split(",")[0].toLowerCase().replace(/\b(red|green|yellow|orange)\s+/g, "").trim();
      const r = rows[key] || (rows[key] = { f, cat, name, grams:0, cooked:0, form:"", veg:true, rawG:0, rawF:null, cookG:0 });
      const noYield = buy.form==="cooked" || (!buy.form && /\b(cooked|baked|roasted|boiled|steamed)\b/i.test(f?f.name:""));
      if(noYield) r.cookG += tally[id];
      else { r.rawG += buy.grams; if(!r.rawF || name.length > r.name.length){ r.rawF = f; r.name = name; } }
      return;
    }
    const key = cat + "|" + name.toLowerCase();
    const r = rows[key] || (rows[key] = { f, cat, name, grams:0, cooked:0, form:buy.form });
    r.grams += buy.grams; r.cooked += tally[id];
  });
  const groups={};
  Object.values(rows).forEach(({f, cat, name, grams, cooked, form, veg, rawG, rawF, cookG})=>{
    const lbG = g => { g = Math.round(g/5)*5; return g>=200 ? (Math.round(g/45.4)/10) + " lb (" + g + "g)" : g + "g"; };
    if(veg){
      const FROZEN_OK = /broccoli|green beans|spinach|kale|peas|corn|cauliflower|brussels|asparagus|carrot|collard|edamame|mixed veg/i;
      const base = (rawF||f).name.split(",")[0];
      const nm = cookG>0 ? base + (FROZEN_OK.test(base) ? ", fresh or frozen" : ", fresh") : name;
      const amt = cookG>0 && rawG>0 ? shoppingAmount(rawF, rawG).replace(/^([^·]*?)(\s*·|$)/, "$1 raw$2") + ", plus enough for " + lbG(cookG) + " cooked"
                : cookG>0 ? "enough for " + lbG(cookG) + " cooked"
                : shoppingAmount(rawF||f, rawG) + (/^sweet corn/i.test(base) ? ", or the same weight of frozen kernels" : "");
      (groups[cat]=groups[cat]||[]).push({name:nm, amount:amt, brands:((rawF||f)&&(rawF||f).brands)||"", swap:""});
      return;
    }
    let amount = shoppingAmount(f, grams);
    const buyAmt = f && ((typeof state!=="undefined" && state.profile && state.profile.buyAmounts) || {})[f.id];
    if(buyAmt) amount = buyAmt;
    if(form==="dry" && /\brice\b/i.test(name) && !/cake|noodle|paper|flour|cereal/i.test(name) && grams >= 40){
      const cups = grams/(/brown/i.test(name) ? 190 : 185); amount += ` (about ${fmtQty(cups, true)} cup${cups > 1.1 ? "s" : ""})`; }
    if(f && f.cat==="Legumes" && form==="dry"){
      const cans = cooked/255;
      if(/lentil|split pea/i.test(f.name)){
        if(cans >= 0.4){ const nc = Math.max(1, Math.ceil(cans - 0.15)); amount += " · or " + (cans > nc + 0.02 ? "a little over " : "~") + nc + " can" + (nc>1 ? "s (15 oz each)" : " (15 oz)"); }
      } else {
        name = name.replace(/,\s*dry\b/i, ", canned");
        const n = Math.ceil(cans - 0.15);
        amount = (Math.round(cooked/5)*5) + "g drained · " + (cans < 0.75 ? "part of a 15 oz can" : (cans > Math.max(1,n) + 0.02 ? "a little over " : "~") + Math.max(1,n) + " can" + (n>1 ? "s (15 oz each)" : " (15 oz)")) + (/kidney/i.test(f.name) ? "" : ", or " + amount + " dry");
      }
    }
    if(form==="cooked" && !/cooked|baked|roasted|boiled/i.test(name)) amount += " (cooked weight)";
    const av = f && AVAIL[f.id];
    const swap = (av && av.t==="most" && av.s) ? safeSwapNote(av.s, f.name) : "";
    (groups[cat]=groups[cat]||[]).push({name, amount, brands:(f&&f.brands)||"", swap});
  });
  return Object.keys(groups)
    .sort((a,b)=>((STORE_ORDER.indexOf(a)+1||99)-(STORE_ORDER.indexOf(b)+1||99)))
    .map(cat=>({cat, items:groups[cat].sort((a,b)=>a.name.localeCompare(b.name))}));
}
function groceryByCook(){
  const S = prepSchedule(); if(!S) return null;
  return S.cooks.map(c=>{
    const days = c.days.map(di=>state.week[di]).filter(d=>d && (d.meals||[]).length);
    if(!days.length) return null;
    const range = c.days.length>1 ? `${dayLabel(c.days[0])} to ${dayLabel(c.days[c.days.length-1])}` : dayLabel(c.days[0]);
    const head = c.fresh ? `${dayLabel(c.day)}: fresh cook, no batch` : `${dayLabel(c.day)}: cook ${days.length} serving${days.length>1?"s":""} of each, for ${range}`;
    const hits = pickMealsIn(days);
    const dishOK = m => m.dish && !m.open && !(m.picks||[]).length;
    const freshDishes = [...new Set(days.flatMap(d=>(d.meals||[]).filter(m=>dishOK(m) && m.fresh).map(dishTitle)))];
    const main = { head, dishes:(days[0].meals||[]).filter(m=>dishOK(m) && (c.fresh || !m.fresh) && (c.fresh || !isReadyMeal(m))).map(dishTitle), secs:weeklyGrocery(withoutPickMeals(days)), days };
    if(!c.fresh && freshDishes.length) main.note = `Also on this list, for the meals you make fresh each day (${range}): ${freshDishes.join(", ")}.`;
    return [main].concat(hits.map(pickGroceryEntry));
  }).filter(Boolean).flat();
}
const weekHasCat = cat => (state.week||[]).some(d=>(d.meals||[]).some(m=>(m.items||[]).some(it=>{ const f=FOOD_BY_ID[it.id]; return f && f.cat===cat; })));
const pickMealsIn = days => (days||[]).flatMap(d=>(d.meals||[]).filter(m=>(m.picks||[]).length).map(m=>({d, m})));
const withoutPickMeals = days => (days||[]).map(d=>Object.assign({}, d, { meals:(d.meals||[]).filter(m=>!(m.picks||[]).length) }));
const pickGroceryEntry = ({d, m}) => ({ head:`${dayNameOf(d)} ${String(m.name||"").toLowerCase()}: ${dishTitle(m)}`, dishes:[], pick:true,
  note:`This list buys the ${dishTitle(m).replace(/[A-Za-z]+/g, w => /^[A-Z]{2,}$/.test(w) ? w : w.toLowerCase())}. Picking one of the other options? Skip this list and buy the one printed under that option instead.`,
  secs:weeklyGrocery([{ name:d.name, meals:[m] }]) });
const RECIPE_EXTRAS = [[/\blemons?\b|lemon (?:juice|wedge|zest)/i,"lemons"],[/\blimes?\b|lime (?:juice|wedge)/i,"limes"],
  [/\bgarlic\b(?!\s+powder)/i,"garlic"],[/garlic powder/i,"garlic powder"],[/onion powder/i,"onion powder"],[/\bcumin\b/i,"ground cumin"],
  [/\boregano\b/i,"dried oregano"],[/smoked paprika/i,"smoked paprika"],[/(?<!smoked )\bpaprika\b/i,"paprika"],[/chili powder/i,"chili powder"],
  [/chili flakes|red pepper flakes/i,"chili flakes"],[/\bcinnamon\b/i,"ground cinnamon"],[/slap ya mama/i,"Slap Ya Mama"],[/taj[ií]n/i,"Tajín"],[/cajun seasoning|creole seasoning/i,"Cajun seasoning"],[/monk fruit/i,"monk fruit sweetener"],[/\bnutmeg\b/i,"nutmeg"],[/\bvanilla\b(?!\s+(?:greek\s+)?(?:yogurt|protein|whey|shake|almond|milk|ice cream))/i,"vanilla extract"],
  [/\bdill\b(?!\s+pickle)/i,"dill"],[/\bcilantro\b/i,"cilantro"],[/\bscallions?\b|green onions?/i,"scallions"],[/\bcoriander\b/i,"ground coriander"],[/nonstick spray|cooking spray|spray oil/i,"cooking spray"],[/\bparsley\b/i,"parsley"],[/\bbasil\b/i,"basil"],[/bay lea(?:f|ves)/i,"bay leaves"],
  [/italian seasoning/i,"Italian seasoning"],[/cider vinegar/i,"cider vinegar"],[/ground cloves/i,"ground cloves"],
  [/pickled ginger|sushi ginger/i,"pickled ginger"],[/(?<!pickled\s)\bginger\b/i,"ginger"],[/\bwasabi\b/i,"wasabi"],[/rice vinegar/i,"rice vinegar"],[/\bbroth\b/i,"broth"],[/\bhoney\b/i,"honey"],
  [/soy sauce/i,"soy sauce"],[/\btamari\b/i,"tamari"],[/coconut aminos/i,"coconut aminos"],[/fish sauce/i,"fish sauce"],[/worcestershire/i,"Worcestershire sauce"],
  [/gochujang/i,"gochujang"],[/\bmiso\b/i,"miso paste"],[/chipotle/i,"chipotle in adobo"],[/tomato paste/i,"tomato paste"],
  [/baking powder/i,"baking powder"],[/baking soda/i,"baking soda"],[/cornflour|corn ?starch|potato starch/i,"cornstarch (or potato starch)"],
  [/\bcocoa\b/i,"cocoa powder"],[/instant coffee|espresso powder/i,"instant coffee"],[/\bthyme\b/i,"dried thyme"],[/\brosemary\b/i,"rosemary"],
  [/\bsage\b/i,"sage"],[/cayenne(?! pepper sauce)/i,"cayenne"],[/turmeric/i,"ground turmeric"],[/curry powder/i,"curry powder"],
  [/garam masala/i,"garam masala"],[/za.?atar/i,"za'atar"],[/\bsumac\b/i,"sumac"],[/cardamom/i,"ground cardamom"],[/allspice/i,"allspice"],
  [/pumpkin pie spice/i,"pumpkin pie spice"],[/everything bagel/i,"everything bagel seasoning"],[/sesame seeds?/i,"sesame seeds"],
  [/sriracha/i,"sriracha"],[/hot sauce/i,"hot sauce"],[/\bmustard\b(?!\s+seeds?)/i,"mustard"],[/mustard seeds?/i,"mustard seeds"],
  [/maple syrup|\bmaple\b/i,"maple syrup"],[/red wine vinegar/i,"red wine vinegar"],[/balsamic(?!\s+glaze)/i,"balsamic vinegar"],
  [/(?<!(?:rice|cider|wine|balsamic|white)\s)\bvinegar\b/i,"vinegar"],[/white vinegar/i,"white vinegar"],[/lemongrass/i,"lemongrass"],
  [/jalape(?:n|ñ)os?/i,"jalapeno"],[/\bcapers\b/i,"capers"],[/cumin seeds?/i,"cumin seeds"],[/fennel seeds?/i,"fennel seeds"],
  [/liquid smoke/i,"liquid smoke"],[/black salt|kala namak/i,"black salt (kala namak)"],[/\bmint\b/i,"mint"],[/ketchup/i,"ketchup"],
  [/nutritional yeast/i,"nutritional yeast"],[/\bsalt\b|\bpepper\b(?!s)/i,"salt and pepper"]];
function recipeExtras(days){
  const ds = days || state.week;
  const recipeFoods = [...new Set(ds.flatMap(d=>(d.meals||[]).flatMap(m=>(m.items||[]).map(it=>FOOD_BY_ID[it.id]).filter(f=>f && f.recipe))))];
  const listed = ds.flatMap(d=>(d.meals||[]).flatMap(m=>(m.items||[]).map(it=>{ const f=FOOD_BY_ID[it.id]; return f ? f.name.toLowerCase() : ""; })))
    .concat(recipeFoods.flatMap(f=>(f.ingredients||[]).map(i=>String(i.name||"").toLowerCase())));
  const steps = ds.flatMap(d=>(d.meals||[]).map(m=>{ const c=m.cook||{};
    return [planSteps(c.method, m), state.profile && state.profile.prep ? planSteps(c.prepMethod, m) : ""].filter(Boolean).join(" "); })).join(" ")
    + " " + recipeFoods.map(f=>safeSteps(f).join(" ")).join(" ");
  const season = ds.flatMap(d=>(d.meals||[]).map(m=>cleanSeason(planText(seasonText(m.cook, m), m)) || "")).join(" ");
  const pick = (text, skip) => { const out = [];
    RECIPE_EXTRAS.forEach(([re, label])=>{
      if(!re.test(text) || out.includes(label) || skip.includes(label)) return;
      const word = label.replace(/^(ground|dried)\s+/, "").replace(/s$/, "");
      if(label!=="salt and pepper" && listed.some(n=>n.includes(word))) return;
      out.push(label);
    });
    return out; };
  const need = pick(steps, []);
  let onions = 0; const cooked = new Set(), S = prepSchedule();
  ds.forEach(d => (d.meals||[]).forEach(m => { const c = m.cook || {};
    const batch = !!(state.profile && state.profile.prep && c.prepMethod && !m.fresh);
    if(batch){ const ck = prepCookOfDay(S, prepDayOfMeal(m)), key = (m.dish||"") + "|" + (ck ? ck.day : "week"); if(cooked.has(key)) return; cooked.add(key); }
    String((batch ? planSteps(c.prepMethod, m) : planSteps(c.method, m)) || "").replace(/\b(\d+(?:\.\d+)?|½|one|an?|two|half an?)\s+(?:small |medium |large |yellow |red |white |sweet )?onions?\b(?!\s+powder)/gi,
      (x, q) => { const v = amtValue(q); if(v > 0) onions += v; return x; }); }));
  if(onions > 0){ const n = Math.ceil(onions); need.unshift(n === 1 ? "1 onion" : `${n} onions`); }
  return { need, optional: pick(season, need) };
}
function recipeExtrasLine(days){
  const ex = recipeExtras(days), out = [];
  const es = esMX;
  if(ex.need.length) out.push(`<b>Also for the recipes, not weighed:</b> ${esc(ex.need.map(es).join(", "))}.`);
  if(ex.optional.length) out.push(`<b>For the seasoning, if you like:</b> ${esc(ex.optional.map(es).join(", "))}.`);
  return out.length ? `<p class="pr-tight">${out.join(" ")}</p>` : "";
}
const clientSwap = s => String(s||"")
  .replace(/:\s*[^:,]*\d[^,]*,\s*so about/i, ": use about")
  .replace(/:\s*(?=[^:]*\bkcal\b)[^]*$/i, "")
  .replace(/\(([^;)]*);[^)]*\d[^)]*\)/g, "($1)")
  .replace(/\s*\((?=[^)]*\d)(?=[^)]*(kcal|g protein|\/100 ?g|per 100 ?g|g fat|\bvs\b))[^)]*\)/gi, "")
  .replace(/\s*\(everywhere\)/gi, "").replace(/\s+([,;.:])/g, "$1").trim();
function groceryAsText(){
  const days = state.week.filter(d=>d.meals.length).length;
  let L = [`GROCERY LIST, week (${days} day${days!==1?"s":""}), OB Health Coaching`, ""];
  const put = secs => secs.forEach(sec=>{
    L.push(sec.cat.toUpperCase());
    sec.items.forEach(it=>L.push(`☐ ${it.name}, ${it.amount}${it.brands?`  (e.g. ${it.brands})`:""}${it.swap?`  [if you can't find it: ${clientSwap(it.swap)}]`:""}`));
    L.push("");
  });
  const byCook = groceryByCook();
  if(byCook) byCook.forEach(c=>{ L.push("=== " + c.head.toUpperCase() + " ==="); if(c.dishes.length) L.push(c.dishes.join(", ")); if(c.note) L.push(c.note); L.push(""); put(c.secs); });
  else { put(weeklyGrocery(withoutPickMeals(state.week)));
    pickMealsIn(state.week).map(pickGroceryEntry).forEach(c=>{ L.push("=== " + c.head.toUpperCase() + " ===", c.note, ""); put(c.secs); }); }
  const ex = recipeExtras();
  if(ex.need.length) L.push("ALSO FOR THE RECIPES (not weighed)", ex.need.join(", "));
  if(ex.optional.length) L.push("FOR THE SEASONING, IF YOU LIKE", ex.optional.join(", "));
  return L.join("\n");
}

function waterRange(P){
  const W = window.OB_FIBER_WATER, lb = +(P && P.weightLb) || 0;
  if(!W || !lb) return (P && P.sex==="male") ? "around 3 to 4 litres" : "around 2 to 3 litres";
  const lo = Math.round(lb*W.ozPerLbMin), hi = Math.round(lb*W.ozPerLbMax);
  if(P.noTotals) return P.metric ? `about ${(Math.round((lo+hi)/2*0.0296*2)/2).toFixed(1)} litres` : `about ${Math.round((lo+hi)/2/10)*10} oz`;
  if(P.metric) return `${(lo*0.0296).toFixed(1)} to ${(hi*0.0296).toFixed(1)} litres`;
  return `${lo} to ${hi} oz (${(lo*0.0296).toFixed(1)} to ${(hi*0.0296).toFixed(1)} litres)`;
}
const hasOpenMeal = d => (d.meals||[]).some(m=>m.open);
function openMealLine(m){
  const o = m.open || {};
  if(o.line) return o.line;
  return `Eat out and enjoy it. Keep it to about ${o.kcal} calories with at least ${o.protein}g of protein: build it around steak, chicken or fish, add a vegetable, and have one starch. Log it like any other meal.${o.fallback ? " " + o.fallback : ""}`;
}
function avgDayTotals(withSupp){
  const filled = state.week.filter(d=>d.meals.length), full = filled.filter(d=>!hasOpenMeal(d));
  const days = full.length ? full : filled;
  if(!days.length) return withSupp===false ? mealsTotals(state.meals, false) : totals();
  const sum={}; SUM_KEYS.forEach(k=>sum[k]=0);
  days.forEach(d=>{ const t=mealsTotals(d.meals, withSupp!==false); SUM_KEYS.forEach(k=>sum[k]+=t[k]); });
  SUM_KEYS.forEach(k=>sum[k]/=days.length);
  return sum;
}
const mortonFits = P => { const kg = (+(P && P.weightLb)||0)/2.2046; if(!kg) return false; const r = (+P.tPro||0)/kg; return r >= 1.4 && r <= 1.8; };
const SCIENCE = [
  {notFor:"gain", when:P=>!P.noWeightScience, h:"Protein keeps your muscle.", c:"Wycherley et al., <i>Am J Clin Nutr</i> 2012, 24 trials and 1,063 adults on reduced-calorie diets for about 12 weeks: the higher-protein diets lost <b>more fat and kept more lean mass</b> than standard-protein ones.", doi:"10.3945/ajcn.112.044321"},
  {notFor:"gain", when:P=>P.sex!=="female", h:"Protein is set high.", c:"Longland et al., <i>Am J Clin Nutr</i> 2016, 40 young men in a 4-week calorie deficit with hard training: a higher-protein diet produced <b>more lean-mass gain and more fat loss</b> than lower protein.", doi:"10.3945/ajcn.115.119339"},
  {when:mortonFits, h:"No higher than it needs to be.", c:"Morton et al., <i>Br J Sports Med</i> 2018, meta-analysis of 49 trials; muscle gains plateau beyond <b>~1.6 g protein/kg/day</b>, so your target sits where it should.", doi:"10.1136/bjsports-2017-097608"},
  {when:P=>!!P.volume && !P.noWeightScience, h:"Volume keeps you full.", c:"Ello-Martin et al., <i>Am J Clin Nutr</i> 2007, a year-long trial in 97 women with obesity: those told to cut fat and add fruit and vegetables ate a <b>greater weight of food</b>, reported <b>less hunger</b> and lost more weight (7.9 vs 6.4 kg) than those told only to cut fat.", doi:"10.1093/ajcn/85.6.1465"},
  {h:"Fiber is set high.", c:P=>"Reynolds et al., <i>The Lancet</i> 2019, 185 studies and 58 trials: the people eating the most fiber had <b>15-30% lower</b> all-cause and heart-disease death than those eating the least" + (P.noTotals ? "." : ", and risk fell the most at <b>25 to 29 g a day</b>, with the dose-response curves suggesting that more could help further."), doi:"10.1016/S0140-6736(18)31809-9"},
  {when:P=>!!(P.supplements && P.supplements.fishoil), h:P=>algaeOnly(P) ? "Why algae omega-3 is on the list." : "Why fish oil is on the list.", c:P=>"Hu et al., <i>J Am Heart Assoc</i> 2019, 13 randomized trials and 127,477 people: marine omega-3 supplements lowered the risk of <b>heart attack and of dying from heart disease by about 8%</b>."+(algaeOnly(P) ? " The trials used fish-derived omega-3; algae oil supplies the same EPA and DHA." : ""), doi:"10.1161/JAHA.119.013543"},
];
const REFS = [
  {tags:["always"], notFor:"gain", weight:true, txt:"Wycherley TP, et al. Effects of energy-restricted high-protein, low-fat compared with standard-protein, low-fat diets: a meta-analysis of randomized controlled trials. Am J Clin Nutr. 2012;96(6):1281-1298.", doi:"10.3945/ajcn.112.044321"},
  {tags:["always"], notFor:"gain", notSex:"female", txt:"Longland TM, et al. Higher compared with lower dietary protein during an energy deficit combined with intense exercise promotes greater lean mass gain and fat mass loss: a randomized trial. Am J Clin Nutr. 2016;103(3):738-746.", doi:"10.3945/ajcn.115.119339"},
  {tags:["morton"], txt:"Morton RW, et al. Protein supplementation & resistance training: a meta-analysis. Br J Sports Med. 2018;52(6):376-384.", doi:"10.1136/bjsports-2017-097608"},
  {tags:["volume"], weight:true, txt:"Ello-Martin JA, et al. Dietary energy density in the treatment of obesity: a year-long trial comparing 2 weight-loss diets. Am J Clin Nutr. 2007;85(6):1465-1477.", doi:"10.1093/ajcn/85.6.1465"},
  {tags:["always"], txt:"Reynolds A, et al. Carbohydrate quality and human health: a series of systematic reviews and meta-analyses. Lancet. 2019;393(10170):434-445.", doi:"10.1016/S0140-6736(18)31809-9"},
  {tags:["fishoil"], txt:"Hu Y, Hu FB, Manson JE. Marine omega-3 supplementation and cardiovascular disease: an updated meta-analysis of 13 randomized controlled trials involving 127 477 participants. J Am Heart Assoc. 2019;8(19):e013543.", doi:"10.1161/JAHA.119.013543"},
  {tags:["gut","plants"], txt:"McDonald D, et al. American Gut: an open platform for citizen-science microbiome research. mSystems. 2018;3(3):e00031-18.", doi:"10.1128/mSystems.00031-18"},
  {tags:["gut"], txt:"Wastyk HC, Sonnenburg ED, et al. Gut-microbiota-targeted diets modulate human immune status. Cell. 2021;184(16):4137-4153.", doi:"10.1016/j.cell.2021.06.019"},
  {tags:["gut"], txt:"Chassaing B, et al. Dietary emulsifiers impact the gut microbiota promoting colitis. Nature. 2015;519(7541):92-96.", doi:"10.1038/nature14232"},
  {tags:["banking"], txt:"Byrne NM, et al. Intermittent energy restriction improves weight-loss efficiency (MATADOR). Int J Obes. 2018;42(2):129-138.", doi:"10.1038/ijo.2017.206"},
];
function planReferences(P){
  return REFS.filter(r => r.notFor!==P.goal && r.notSex!==P.sex && !(P.noWeightScience && r.weight)).filter(r => r.tags.includes("always") || (P.gut && r.tags.includes("gut")) || (P.banking && r.tags.includes("banking")) || (P.volume && r.tags.includes("volume")) || (!P.gramsOnly && r.tags.includes("plants"))
    || (P.supplements && P.supplements.fishoil && r.tags.includes("fishoil")) || (mortonFits(P) && r.tags.includes("morton")));
}

function loggingCheckRows(week, limit){
  const tally = {}; let all = 0;
  (week||[]).forEach(d=>(d.meals||[]).forEach(m=>(m.items||[]).forEach(it=>{
    const f = FOOD_BY_ID[it.id]; if(!f) return;
    all += (f.kcal||0)*it.grams/100;
    if(f.recipe || (f.kcal||0) < 40) return;
    tally[f.id] = (tally[f.id]||0) + (f.kcal||0)*it.grams/100;
  })));
  const total = all || 1;
  return Object.keys(tally)
    .map(id=>({ f:FOOD_BY_ID[id], share: tally[id]/total }))
    .sort((a,b)=>b.share-a.share)
    .slice(0, limit||8)
    .map(({f, share})=>{
      const y = window.OB_COOK_YIELD && window.OB_COOK_YIELD[f.name];
      let wrong = (y && Math.abs(1 - y.factor) > 0.15) ? Math.round(y.kcal != null ? y.kcal : (f.kcal||0) / y.factor) : null, wrongForm = y ? y.buy : "";
      if(wrong == null && window.OB_COOK_YIELD){
        const twin = Object.keys(window.OB_COOK_YIELD).find(k => window.OB_COOK_YIELD[k].src === "foods.js pair: " + f.name), tf = twin && foodByName(twin);
        if(tf && Math.abs(1 - window.OB_COOK_YIELD[twin].factor) > 0.15){ wrong = Math.round(tf.kcal||0); wrongForm = "cooked"; }
      }
      const u = (f.portions||[])[0];
      const perServing = (f.brands && u && /^1 (shake|bar|bottle|pack|pouch|container|can)\b/i.test(u.label))
        ? { label: u.label.replace(/^1 /,""), kcal: Math.round((f.kcal||0)*u.grams/100) } : null;
      return { name: f.name, kcal: Math.round(f.kcal||0), wrong, wrongForm, share, perServing };
    });
}
const usSpelling = h => String(h).replace(/\b([Ff])ibre(s?)\b/g, "$1iber$2").replace(/\blitre(s?)\b/g, "liter$1")
  .replace(/\bsavoury\b/g, "savory").replace(/\b([Ff])lavour(s|ful|ed)?\b/g, "$1lavor$2").replace(/\bcolour(s?)\b/g, "color$1")
  .replace(/\bfavourite(s?)\b/g, "favorite$1").replace(/\bcentre\b/g, "center").replace(/\byoghurt\b/g, "yogurt")
  .replace(/\b([1-9]\d|[1-5]\d\d) ?F\b/g, "$1°F");
function buildPrint(ok){
  if(!weekHasMeals()){ uiAlert("Build at least one day first."); return; }
  const P=readForm(); state.profile=P;
  if(flaggedScreens().length && ok!==true){ uiConfirm("This client has a health flag that's outside general-wellness coaching scope (route to physician/RD). Export the plan anyway?", ()=>buildPrint(true), null, "Export anyway"); return; }
  const t=avgDayTotals();
  const dateStr = new Date().toLocaleDateString(undefined,{year:"numeric",month:"long",day:"numeric"});
  const coach = (P.coachName||"").trim() || (localStorage.getItem("ob_coach")||"").trim();
  const filledDays = state.week.filter(d=>d.meals.length);
  const nDays = filledDays.length;
  const openMealsOf = d => (d.meals||[]).filter(m=>m.open);
  const allOpen = nDays > 0 && filledDays.every(hasOpenMeal);
  const openKcal = allOpen ? Math.round(filledDays.reduce((a,d)=>a+openMealsOf(d).reduce((s,m)=>s+(+m.open.kcal||0),0),0)/nDays) : 0;
  const andWords = a => a.length<2 ? a.join("") : a.slice(0,-1).join(", ")+" and "+a[a.length-1];
  const capFirst = s => s.charAt(0).toUpperCase()+s.slice(1);
  const weighedMealsWord = allOpen ? capFirst(andWords([...new Set(filledDays.flatMap(d=>(d.meals||[]).filter(m=>!m.open).map(m=>String(m.name||"meal").toLowerCase())))])) : "";
  const openMealWord = allOpen ? capFirst(andWords([...new Set(filledDays.flatMap(d=>openMealsOf(d).map(m=>String(m.dish||m.name||"open meal").toLowerCase())))])) : "";
  const listDays = allOpen ? filledDays.map(d=>({ meals:(d.meals||[]).flatMap(m=>[m].concat((m.picks||[]).filter(p=>(p.items||[]).length).map(p=>Object.assign({ name:m.name }, p)))) })) : filledDays;
  const aaPdf = aminoBreakdown([].concat(...filledDays.map(d=>d.meals)));
  const logEx = (()=>{
    const kc = {}; listDays.forEach(d=>d.meals.forEach(m=>(m.items||[]).forEach(it=>{ const f=FOOD_BY_ID[it.id];
      if(f && !f.recipe) kc[f.id] = (kc[f.id]||0) + (f.kcal||0)*it.grams/100; })));
    const byKcal = Object.keys(kc).sort((a,b)=>kc[b]-kc[a]).map(id=>FOOD_BY_ID[id]);
    const pick = (re, skip=[]) => [...new Set(byKcal.filter(f=>re.test(f.name)).map(plainName))].filter(x=>!skip.includes(x)).slice(0, 5);
    const cooked = pick(/\b(cooked|baked|grilled|roasted|boiled|broiled|steamed)\b/i), raw = pick(/\braw\b/i, cooked);
    const FORM = /\b(cooked|baked|grilled|roasted|boiled|broiled|steamed)\b/i, isMeat = f => (f.cat==="Protein"||f.cat==="Seafood") && !isProteinPowder(f);
    const meat = byKcal.find(f=>isMeat(f) && /\bcooked\b/i.test(f.name)) || byKcal.find(f=>isMeat(f) && FORM.test(f.name)) || byKcal.find(f=>FORM.test(f.name));
    const rawEx = byKcal.find(f=>isMeat(f) && /\braw\b/i.test(f.name)) || byKcal.find(f=>/\braw\b/i.test(f.name));
    const chix = byKcal.some(f=>/^chicken breast, cooked/i.test(f.name));
    return { none: !cooked.length, cooked: cooked.length ? cooked.join(", ") : "chicken breast, rice, beans, pasta, potato",
             raw: raw.length>=2 ? raw.join(", ") : "spinach, peppers, fruit, nuts, oats",
             search: chix ? "chicken breast" : meat ? plainName(meat) : rawEx ? plainName(rawEx) : "chicken breast",
             searchForm: chix || meat || !rawEx ? "cooked" : "raw" };
  })();

  const daySig = d => JSON.stringify((d.meals||[]).map(m=>[m.name, m.dish||"", (m.items||[]).map(it=>[it.id, Math.round(it.grams)])]));
  const dayGroups = [];
  filledDays.forEach(d=>{
    const g = dayGroups[dayGroups.length-1], last = g && g.days[g.days.length-1];
    const same = P.groupSameDays && dayGroups.find(x=>x.sig===daySig(d));
    if(same){ same.days.push(d); same.apart = true; }
    else if(g && state.week.indexOf(d)===state.week.indexOf(last)+1 && g.sig===daySig(d)) g.days.push(d);
    else dayGroups.push({ sig:daySig(d), days:[d] });
  });
  let thermoSaid = false;
  const tempLine = s => { let x = P.metric ? withCelsius(s) : s;
    if(/Use a food thermometer to be sure\./.test(x)){ if(thermoSaid) x = x.replace(/\s*Use a food thermometer to be sure\./, ""); thermoSaid = true; }
    return x; };
  const mealBlock = (m, o={}) => {
    const mm=mealMacros(m); let rows="";
    m.items.forEach(it=>{
      const f=FOOD_BY_ID[it.id]; if(!f) return; const r=it.grams/100;
      const amt = it.amountLabel ? `${esc(it.amountLabel)} (${Math.round(it.grams)}g)` : bestPortion(f,it.grams);
      rows+= P.gramsOnly ? `<tr><td>${esc(f.name)}</td><td class="a">${amt}</td></tr>`
        : `<tr><td>${esc(f.name)}</td><td class="a">${amt}</td><td class="n">${Math.round(f.kcal*r)}</td><td class="n">${Math.round(f.protein_g*r)}g</td><td class="n">${Math.round(f.carb_g*r)}g</td><td class="n">${Math.round(f.fat_g*r)}g</td></tr>`;
      if(f.recipe){
        const made = m.cook && m.cook.madeOn;
        if(made) rows+=`<tr class="pr-recipe-row"><td colspan="${P.gramsOnly?2:6}"><b>Made on ${esc(made)}:</b> the recipe is on ${esc(made)}'s page.</td></tr>`;
        else {
          const ings=(f.ingredients||[]).map(recipeIng).join("; ");
          const steps=(f.steps||[]).length ? `<ol class="steps">${safeSteps(f, P).map(x=>`<li>${esc(x)}</li>`).join("")}</ol>` : "";
          rows+=`<tr class="pr-recipe-row"><td colspan="${P.gramsOnly?2:6}"><b>Recipe${f.makes>1?" (makes "+f.makes+")":""}:</b> ${ings}${steps?`<div class="pr-steps">${steps}</div>`:""}</td></tr>`;
        }
      }
    });
    let cook="";
    const prepN = o.pick ? "" : mealPrepNote(m);
    const shakeN = m.shakeNote && (m.items||[]).some(it=>{ const f=FOOD_BY_ID[it.id]; return f && isProteinPowder(f); }) ? m.shakeNote : "";
    const fibreN = m.fiberNote && (m.items||[]).some(it=>{ const f=FOOD_BY_ID[it.id]; return f && /psyllium/i.test(f.name); }) ? m.fiberNote : "";
    const extraN = o.pick ? (()=>{ const ex = recipeExtras([{meals:[m]}]); return ex.need.length ? `Also for this one, not weighed: ${ex.need.map(esMX).join(", ")}.` : ""; })() : "";
    const buyN = o.pick ? weeklyGrocery([{meals:[m]}]).flatMap(sec=>sec.items.map(it=>`${P.country==="MX" ? shelfNameMX(it.name) : it.name}, ${String(P.metric ? metricAmount(it.amount) : it.amount).replace(/ · ~/g, ", about ").replace(/ · /g, ", ")}`)).join("; ") : "";
    if((m.cook && (m.cook.method||m.cook.oil||m.cook.season)) || shakeN || prepN || fibreN){
      const seas=cleanSeason(planText(seasonText(m.cook, m), m));
      const temp=cookTemp(m);
      const ck=m.cook||{};
      const batch = !o.pick && P.prep && ck.prepMethod;
      const again = batch && o.batchRef;
      const pack = (P.prep && !o.pick && !again) ? prepPackHTML(m) : "";
      const reheatStep = again ? (splitSteps(planSteps(ck.prepMethod, m, prepBatchCount(m.dish, m))).map(stripStepNo).find(x=>/^(reheat|to eat)\b/i.test(x)) || "") : "";
      const cookLine = again ? `<div><b>From the ${esc(o.batchRef.cook)} batch:</b> the full recipe is under ${esc(o.batchRef.where)}.${reheatStep ? " "+esc(reheatStep) : ""}</div>`
                     : batch ? `<div><b>Batch recipe${batchLabel(m, ck.makes)}:</b> ${stepList(planSteps(ck.prepMethod, m, prepBatchCount(m.dish, m)))}</div>`
                             : (ck.method?`<div><b>How to make it:</b> ${stepList(planSteps(ck.method, m))}</div>`:"");
      const finishN = finishingTip(m, ck);
      const mmN = stepsMismatchLine(m, ck);
      const leN = listExtrasLine(m, ck);
      const alsoEx = (!o.pick && !again) ? recipeExtras([{meals:[m]}]).need : [];
      const alsoN = alsoEx.length ? `<div><b>Also in this recipe, not weighed:</b> ${esc(alsoEx.map(esMX).join(", "))}.</div>` : "";
      cook=`<div class="pr-cook">${alsoN}${cookLine}${mmN&&!again?`<div>${esc(mmN)}</div>`:""}${leN&&!again?`<div>${esc(leN)}</div>`:""}${buyN?`<div><b>To buy for this one:</b> ${esc(buyN)}.</div>`:""}${extraN?`<div>${esc(extraN)}</div>`:""}${(()=>{ const o2 = (ck.oil && !batch) ? oilLine(ck.oil, m) : ""; return o2 ? `<div><b>Oil:</b> ${esc(o2)}</div>` : ""; })()}${pack?`<div>${pack}</div>`:""}${shakeN?`<div><b>Protein shake:</b> ${esc(m.shakeNote)}</div>`:""}${fibreN?`<div>${esc(fibreN)}</div>`:""}${prepN?`<div><b>Storage:</b> ${prepN}</div>`:""}${temp&&!again?`<div><b>Safe temp:</b> ${tempLine(temp)}</div>`:""}${seas?`<div><b>Seasoning:</b> ${esc(seas)}</div>`:""}${finishN?`<div><b>To finish:</b> ${esc(finishN)}</div>`:""}</div>`;
    }
    return `<div class="pr-meal${o.pick?" pr-pick":""}${o.pick && P.picksWhole?" pr-whole":""}"><div class="pr-keep">${o.lead||""}<div class="pr-mealhead"><h4>${esc(o.head||m.name)}</h4>${m.dish?`<span class="pr-dish">${esc(dishTitle(m))}</span>`:""}</div>
        <table class="pr-tbl${P.gramsOnly?" pr-grams":""}"><thead><tr><th>Food</th><th class="a">Amount</th>${P.gramsOnly?"":`<th class="n">Cal</th><th class="n">Protein</th><th class="n">Carbs</th><th class="n">Fat</th>`}</tr></thead><tbody>${rows}
        ${P.gramsOnly?"":`<tr class="pr-tot"><td>Total</td><td class="a"></td><td class="n">${Math.round(mm.kcal)}</td><td class="n">${Math.round(mm.protein_g)}g</td><td class="n">${Math.round(mm.carb_g)}g</td><td class="n">${Math.round(mm.fat_g)}g</td></tr>`}</tbody></table></div>${cook}</div>`;
  };
  const picksHTML = m => {
    const ps = (m.picks||[]).filter(p=>(p.items||[]).length); if(!ps.length) return "";
    const base = mealMacros(m);
    const same = ps.every(p=>{ const q=mealMacros(p); return Math.abs(q.kcal-base.kcal)<=25 && Math.abs(q.protein_g-base.protein_g)<=5; });
    const note = m.pickNote || P.noTotals && `Swap in any one of these instead. Each is weighed to fit your day the same way, so nothing else changes.` || `Swap in any one of these instead.${same?` Each has the same calories and protein as the ${dishTitle(m).toLowerCase()}, so your day still lands on your numbers.`:""} Shop for the one you pick and log it like any other meal.`;
    const intro = `<p class="pr-picknote"><b>${esc(m.pickTitle||"Rather have a different favorite?")}</b> ${esc(note)}</p>`;
    const blocks = ps.map((p,i)=>mealBlock(Object.assign({name:m.name, fresh:true}, p), {head:`Option ${i+2}`, pick:true, lead:i ? "" : intro}));
    const out = m.pickOut ? `<p class="pr-picknote pr-pickout"><b>${esc(m.pickOutTitle||"Eating out instead?")}</b> ${esc(m.pickOut)}</p>` : "";
    return `<div class="pr-picks">${blocks.join("")}${out}</div>`;
  };
  const batchSeen = new Map();
  const groupName = g => { const n = g.days.map(dayNameOf); return !g.apart ? n[0]+" to "+n[n.length-1] : n.slice(0,-1).join(", ")+" and "+n[n.length-1]; };
  const dayHtml = dayGroups.map(g=>{ const day=g.days[0], merged=g.days.length>1;
    let meals="";
    day.meals.forEach(m=>{
      if(blankMeal(m)) return;
      if(m.open){ meals+=`<div class="pr-meal pr-open"><div class="pr-mealhead"><h4>${esc(m.name)}</h4>${m.dish?`<span class="pr-dish">${esc(m.dish)}</span>`:""}</div><p class="pr-opennote">${esc(openMealLine(m))}</p></div>`; return; }
      if(isReadyMeal(m) && m.items.length===1){ const it=m.items[0], f=FOOD_BY_ID[it.id], r=it.grams/100;
        const how = m.cook && m.cook.method ? " " + stepList(planSteps(m.cook.method, m)) : "";
        meals+=`<div class="pr-meal pr-ready"><div class="pr-mealhead"><h4>${esc(m.name)}</h4>${m.dish?`<span class="pr-dish">${esc(dishTitle(m))}</span>`:""}</div><p class="pr-readyline">${esc(f.name)}, ${bestPortion(f,it.grams)}: ${Math.round(f.kcal*r)} cal, ${Math.round(f.protein_g*r)}g protein, ${Math.round(f.carb_g*r)}g carbs, ${Math.round(f.fat_g*r)}g fat.${how}</p></div>`;
        return; }
      let ref = null;
      if(P.prep && !m.fresh && m.dish && m.cook && m.cook.prepMethod){
        const S = prepSchedule(), di = state.week.indexOf(day), ck = S ? prepCookOfDay(S, di) : null;
        const key = m.dish + "|" + (ck ? ck.day : "week");
        if(batchSeen.has(key)) ref = batchSeen.get(key);
        else batchSeen.set(key, { where: `${merged ? groupName(g) : dayNameOf(day)}'s ${String(m.name||"meal").toLowerCase()}`, cook: dayLabel(ck ? ck.day : 0) });
      }
      meals += mealBlock(m, ref ? { batchRef: ref } : {}) + picksHTML(m);
    });
    const dt=mealsTotals(day.meals,true), open=day.meals.filter(m=>m.open);
    const openTail = open.length ? `, plus about ${open.reduce((a,m)=>a+(+m.open.kcal||0),0).toLocaleString("en-US")} for ${open.map(m=>(m.dish||m.name).toLowerCase()).join(" and ")}` : "";
    return `<div class="pr-day"><div class="pr-dayhead"><h3>${esc(merged ? groupName(g) : dayNameOf(day))}</h3>${P.noTotals ? "" : `<div class="pr-daysum">${merged?"Each day: ":""}${Math.round(dt.kcal).toLocaleString("en-US")} calories${open.length?" planned":""}, ${Math.round(dt.protein_g)}g protein${P.gramsOnly?"":`, ${Math.round(dt.carb_g)}g carbs, ${Math.round(dt.fat_g)}g fat`}${esc(openTail)}</div>`}</div>${meals}</div>`;
  }).join("");
  const tradeList = (P.trades||[]).filter(t=>(t.items||[]).length);
  const bl = P.buildLunch;
  const blName = id => { const f = FOOD_BY_ID[id]; return !f ? "" : P.country==="MX" ? shelfNameMX(f.name) : f.name; };
  const buildLunchHtml = bl && (bl.groups||[]).length ? `<div class="pr-day pr-build"><div class="pr-dayhead"><h3>${esc(bl.title || "Build your own lunch")}</h3>${bl.intro ? `<div class="pr-daysum">${esc(bl.intro)}</div>` : ""}</div>`
    + (bl.noScale ? `<p class="pr-small pr-bnoscale"><b>${esc(bl.noScaleHead || "No scale?")}</b> ${esc(bl.noScale)}</p>` : "")
    + bl.groups.map(g=>`<div class="pr-bgroup"><h4>${esc(g.head)}</h4>${g.note ? `<p class="pr-small">${esc(g.note)}</p>` : ""}<ul class="pr-blist">${(g.items||[]).filter(it=>FOOD_BY_ID[it.id]).map(it=>`<li>${esc(blName(it.id))}: ${bestPortion(FOOD_BY_ID[it.id], it.grams)}</li>`).join("")}</ul></div>`).join("")
    + (bl.free ? `<div class="pr-bgroup"><h4>${esc(bl.freeHead || "Vegetables")}</h4><p class="pr-small">${esc(bl.free)}</p></div>` : "")
    + ((bl.examples||[]).length ? `<div class="pr-bgroup"><h4>${esc(bl.examplesHead || "Ideas")}</h4><ul class="pr-blist pr-bideas">${bl.examples.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>` : "")
    + `</div>` : "";
  const bm = P.buildMeals || (P.plugAndPlay === false ? null : autoBuildMeals(P, state.week));
  const bGroups = groups => (groups||[]).map(g=>`<div class="pr-bgroup"><h5>${esc(g.head)}</h5>${g.note ? `<p class="pr-small">${esc(g.note)}</p>` : ""}<ul class="pr-blist${g.oneCol ? " pr-b1col" : ""}">${(g.items||[]).filter(it=>FOOD_BY_ID[it.id]).map(it=>`<li>${esc(blName(it.id))}: ${bestPortion(FOOD_BY_ID[it.id], it.grams)}</li>`).join("")}</ul></div>`).join("");
  const tv = P.travel || (P.travelPage ? autoTravel(P, state.week) : null);
  const travelHtml = tv && (tv.sections||[]).length ? `<div class="pr-day pr-build pr-travel${allOpen && !P.travelNewPage ? " pr-flow" : ""}"><div class="pr-dayhead"><h3>${esc(tv.title || "Travel days")}</h3>${tv.intro ? `<div class="pr-daysum">${esc(tv.intro)}</div>` : ""}</div>`
    + tv.sections.map(sec => `<div class="pr-bblock"><h4 class="pr-bmeal">${esc(sec.head)}</h4>${sec.text ? `<p class="pr-small">${esc(sec.text)}</p>` : ""}${(sec.lines||[]).length ? `<ul class="pr-blist pr-bideas">${sec.lines.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}${sec.after ? `<p class="pr-small">${esc(sec.after)}</p>` : ""}</div>`).join("")
    + (tv.source ? `<p class="pr-small pr-tsource">${esc(tv.source)}</p>` : "") + `</div>` : "";
  const buildMealsHtml = bm && (bm.blocks||[]).length ? `<div class="pr-day pr-build"><div class="pr-dayhead"><h3>${esc(bm.title || "Plug-and-play meals")}</h3>${bm.intro ? `<div class="pr-daysum">${esc(bm.intro)}</div>` : ""}</div>`
    + (bm.noScale ? `<p class="pr-small pr-bnoscale"><b>${esc(bm.noScaleHead || "No scale?")}</b> ${esc(bm.noScale)}</p>` : "")
    + (bm.paras||[]).filter(x=>x && x.text).map(x=>`<p class="pr-small pr-bnoscale"><b>${esc(x.head||"")}</b> ${esc(x.text)}</p>`).join("")
    + bm.blocks.map(b=>`<div class="pr-bblock"><h4 class="pr-bmeal">${esc(b.title)}</h4>${b.note ? `<p class="pr-small">${esc(b.note)}</p>` : ""}`
        + bGroups(b.groups)
        + (b.free ? `<div class="pr-bgroup"><h5>${esc(b.freeHead || "Vegetables")}</h5><p class="pr-small">${esc(b.free)}</p></div>` : "")
        + ((b.examples||[]).length ? `<div class="pr-bgroup"><h5>${esc(b.examplesHead || "Ideas")}</h5><ul class="pr-blist pr-bideas">${b.examples.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>` : "")
        + `</div>`).join("")
    + `</div>` : "";
  const tradesHtml = tradeList.length ? `<div class="pr-day"><div class="pr-dayhead"><h3>Trades</h3><div class="pr-daysum">${esc(P.tradesNote || "Any day, you can swap one meal for its trade below. Each is weighed to fit your day the same way, so nothing else changes.")}</div></div>${tradeList.map(t=>mealBlock(t, {pick:true, head: t.head || (t.name+" trade")})).join("")}</div>` : "";

  const grocSecs = secs => secs.map(sec=>
    `<div class="pr-gsec"><h5>${esc(sec.cat)}</h5>${sec.items.map(it=>`<div class="pr-gitem">☐ ${esc(P.country==="MX" ? shelfNameMX(it.name) : it.name)}, ${esc(String(P.metric ? metricAmount(it.amount) : it.amount).replace(/ · ~/g, ", about ").replace(/ · /g, ", "))}${it.brands&&!P.noBrands?`<span class="pr-brands">e.g. ${esc(it.brands)}</span>`:""}${it.swap?`<span class="pr-brands">If you can't find it: ${esc(clientSwap(it.swap))}</span>`:""}</div>`).join("")}</div>`).join("");
  const prepS = prepSchedule(P), byCook = prepS ? groceryByCook() : null;
  const weeklyPicks = !byCook ? pickMealsIn(filledDays).map(pickGroceryEntry) : [];
  const groceryHtml = !byCook ? `<div class="pr-grocery">${grocSecs(weeklyGrocery(withoutPickMeals(state.week)))}</div>` + weeklyPicks.map(c=>
    `<div class="pr-cookday" style="margin:.4em 0 .8em"><h5 class="pr-cookhead">${esc(c.head)}</h5><p class="pr-small" style="margin:.1em 0 .4em">${esc(c.note)}</p><div class="pr-grocery">${grocSecs(c.secs)}</div></div>`).join("") : byCook.map(c=>
    `<div class="pr-cookday" style="margin:.4em 0 .8em"><h5 class="pr-cookhead">${esc(c.head)}</h5>${c.dishes.length?`<p class="pr-small" style="margin:.1em 0 .4em">${esc(c.dishes.join(", "))}</p>`:""}${c.note?`<p class="pr-small" style="margin:.1em 0 .4em">${esc(c.note)}</p>`:""}<div class="pr-grocery">${grocSecs(c.secs)}</div>${c.days ? recipeExtrasLine(c.days) : ""}</div>`).join("");
  const fishInPlan = filledDays.some(d=>(d.meals||[]).some(m=>(m.items||[]).some(it=>{ const f=FOOD_BY_ID[it.id]; return f && f.cat==="Seafood"; })));

  const tFood = avgDayTotals(false), pctOf = (tt,k) => Math.round(tt[k]/microTarget(k)*100);
  const micros = MICRO_KEYS.map(k=>`<div><span>${METAMAP[k].label}</span><span>${pctOf(tFood,k)}%</span></div>`).join("");
  const lows = MICRO_KEYS.map(k=>({key:k, label:METAMAP[k].label, pct:pctOf(tFood,k), withSupp:pctOf(t,k)})).filter(m=>m.pct<70).slice(0,6);
  const taking = new Set(P.alreadyTakes || []), lowTaken = lows.filter(l=>taking.has(l.key)).map(l=>l.label);
  const listAnd = a => a.length<2 ? a.join("") : a.slice(0,-1).join(", ")+" and "+a[a.length-1];
  const lowCovered = lows.filter(l=>!taking.has(l.key) && l.withSupp>=100).map(l=>l.label), lowOpen = lows.filter(l=>!taking.has(l.key) && l.withSupp<100).map(l=>l.label);
  const lowKey = label => (lows.find(l=>l.label===label)||{}).key;
  const gatedOnly = label => { const k = lowKey(label), on = SUPPLEMENTS.filter(s=>P.supplements && P.supplements[s.key] && (s.add||{})[k]);
    return on.length > 0 && on.every(s=>suppWhen(s,P)); };
  const lowCoveredNow = lowCovered.filter(l=>!gatedOnly(l)), lowCoveredIf = lowCovered.filter(gatedOnly);
  const supp = SUPPLEMENTS.filter(s=>P.supplements && P.supplements[s.key] && suppVisible(s,P.diet));
  const suppOrders = supplementOrderList();
  const suppHtml = (supp.length||P.suppNotes)?`<div class="pr-section"><h4>Supplements</h4>
    ${suppOrders.map(s=>`<div class="pr-supp">☐ <b>${esc(s.label)}</b> <span class="pr-supp-dose">${esc(s.dose||"")}</span>${s.brand?`<br><span class="pr-supp-brand">Recommended: ${esc(s.brand.name)}, ${esc(s.brand.product)}${s.brand.serving?` (${esc(s.brand.serving)})`:""}${s.brand.certified?", third-party tested":""}</span>`:""}${s.when?`<br><span class="pr-supp-brand">${esc(s.when)}</span>`:""}</div>`).join("")}
    ${P.suppNotes?`<p class="pr-supp-notes">${esc(P.suppNotes)}</p>`:""}
    ${(P.halal||P.kosher)?`<p class="pr-supp-foot">${P.halal?"Halal":"Kosher"}: many softgels use pork/bovine gelatin, choose ${P.halal?"halal":"kosher"}-certified or vegetarian-capsule (gelatin-free) versions. The plant-based picks above are gelatin-free.</p>`:""}
    ${ (P.allergens && P.allergens.shellfish && !algaeOnly(P) && supp.some(s=>s.key==="fishoil"))?`<p class="pr-supp-foot">Shellfish allergy: take fish oil, not krill oil. Krill is a shellfish, and krill oil is sold next to fish oil as omega-3.</p>`:""}
    ${ suppOrders.length?`<p class="pr-supp-foot">Brands shown are third-party-tested / established options as a starting point, not medical advice. Buy from a trusted retailer.</p>`:""}</div>`:"";
  const flags = SCREEN_FLAGS.filter(s=>P.screen && P.screen[s.key]);
  const flagHtml = flags.length?`<p class="pr-flag">Health flags: ${flags.map(f=>esc(f.label)).join(", ")}. Outside general-wellness scope, reviewed under clinical oversight / refer to physician, RD. Not medical nutrition therapy.</p>`:"";
  const science = SCIENCE.filter(s=>s.notFor!==P.goal && (!s.when || s.when(P))).map(s=>`<div class="pr-sci"><b>${typeof s.h==="function"?s.h(P):s.h}</b> ${typeof s.c==="function"?s.c(P):s.c} <a href="https://doi.org/${s.doi}">doi.org/${s.doi}</a></div>`).join("");
  let gutHtml = "";
  if(P.gut){
    const g=gutScore();
    const tips=(GUT.tips||[]).map(t=>safeWords(t, P)).filter(Boolean).map(t=>`<li>${esc(t)}</li>`).join("");
    gutHtml = `<div class="pr-break"></div><div class="pr-section"><h4>Your gut-health plan</h4><p class="pr-sub">${g.plants} different plants this week, against a target of 30.</p>
      <p style="font-size:11.5px;color:#333;margin:0 0 6px">Variety beats volume: a diverse mix of plants, fermented foods and prebiotic fibres is associated with a richer, more diverse microbiome. Your week hits <b>${g.plants} of 30</b> plant types and <b>${g.ferments}</b> fermented servings.</p>
      <ul class="pr-howto-list" style="margin:0;padding-left:18px;font-size:11px;line-height:1.5;color:#222">${tips}</ul></div>`;
  }
  const glp1Html = P.glp1 ? `<p class="pr-supp-foot">Small-appetite plan: meals are protein-dense and lower-volume. Prioritise protein first, sip fluids between (not during) meals, and eat slowly, stop at comfortably full. If on a GLP-1 medication, follow your prescriber's & dietitian's guidance.</p>` : "";
  const refsHtml = `<div class="pr-refs"><h4>References</h4>
    <ol>${planReferences(P).filter(r=>!(allOpen && r.tags.includes("plants") && !(P.gut && r.tags.includes("gut")))).map(r=>`<li>${esc(r.txt)}${r.doi?` <a href="https://doi.org/${r.doi}">doi.org/${r.doi}</a>`:""}</li>`).join("")}</ol>
    <p class="pr-scifoot">Peer-reviewed sources via PubMed; full text at the DOI links. General-wellness guidance, not a substitute for medical or dietetic advice.</p></div>`;

  $("printArea").innerHTML = usSpelling(`<div class="pr-wrap${P.gramsOnly ? " pr-compact" : ""}">
    <div class="pr-head">
      <div class="pr-mark">OB Health</div>
      <h1 class="pr-title">${P.planTitle ? esc(P.planTitle) : P.name ? esc(P.firstName || P.name.trim().split(/\s+/)[0])+"'s meal plan" : "Your meal plan"}</h1>
      ${P.noTotals ? "" : `<div class="pr-kicker">${(allOpen ? Math.round((t.kcal+openKcal)/10)*10 : Math.round(t.kcal)).toLocaleString("en-US")} calories a day</div>`}
      <div class="pr-meta">${P.name?esc(P.name)+". ":""}${P.planLabel ? esc(P.planLabel) : nDays+"-day plan"}, ${dateStr}${coach?". Coach: "+esc(coach):""}</div>
    </div>
    ${P.note?`<div class="pr-note">${esc(P.note)}${coach?`<div class="pr-sig">${esc(coach)}</div>`:""}</div>`:""}
    ${P.noTotals ? "" : `<div class="pr-pills">
      <span class="pill brown">${allOpen ? esc(weighedMealsWord)+": " : ""}${Math.round(t.kcal).toLocaleString("en-US")} cals</span><span class="pill brown">${Math.round(t.protein_g)}g protein</span>${P.gramsOnly?"":`<span class="pill">${Math.round(t.carb_g)}g carbs</span><span class="pill">${Math.round(t.fat_g)}g fat</span><span class="pill">${Math.round(t.fiber_g)}g fiber</span>`}${allOpen ? `<span class="pill brown">${esc(openMealWord)}: about ${openKcal.toLocaleString("en-US")} cals</span>` : ""}
    </div>`}
    ${aaPdf&&!aaPdf.allMet?`<p class="pr-aanote">Most of your protein comes from complete sources. The one running lowest across the day is ${esc(aaPdf.limitingLabel.toLowerCase())}, which the swaps below cover.</p>`:""}
    <div class="pr-howto">
      <h4>How to use it</h4>
      ${
 P.howToLead ? `<p>${esc(P.howToLead)}</p>`
        : P.goal==="gain"
        ? `<p>Hit the protein and the calories every day. Eating short is what stalls a muscle-building plan.</p>
      <p>If a meal is hard to finish, drink part of it: milk, a smoothie or a shake goes down easier than more food.</p>`
        : P.noTotals ? `<p>Eat the plan as written. The protein in each meal is the part never to skip.</p>`
        : `<p>Hit the protein every day. Carbs and fat have more give in them.</p>`}
      <p>${esc(P.swapLine || (P.gramsOnly ? "Want to change a food? Message me and I will swap it for you, already weighed out." : "Swap freely as long as the grams match, protein for protein and carb for carb."))}</p>
      <p>Water: ${+P.weightLb ? waterRange(P)+" a day" : "half an ounce to a full ounce for every pound you weigh, every day"}, more when you train.</p>
      ${(P.howTo||[]).map(x=>`<p>${esc(x)}</p>`).join("")}
      ${!P.prep && dayGroups.some(g=>g.days.length>1 && !g.apart) ? `<p>Leftovers go in the fridge within 2 hours of cooking and keep 3 to 4 days. Reheat them until steaming hot.</p>` : ""}
    </div>
    ${(P.rules||[]).length ? `<div class="pr-howto"><h4>When plans change</h4><ul style="margin:.2em 0;padding-left:18px">${P.rules.map(r=>`<li><b>${esc(r.t)}</b> ${esc(r.x)}</li>`).join("")}</ul></div>` : ""}
    <div class="pr-section" style="margin-top:6px">
      <h4>${P.gramsOnly ? "Weighing" : "Weighing and logging"}</h4>
      <p style="margin:.3em 0">${logEx.none ? "" : "Read the food name on each line. It tells you whether that weight is cooked or raw. "}${P.metric && P.gramsOnly ? `The grams are the amount; a count beside a few foods${(()=>{ const ex=[[/^Egg, whole/,"1 egg"],[/tortilla/i,"2 tortillas"],[/^Banana/,"1 small banana"]].filter(([re])=>(state.week||[]).some(d=>(d.meals||[]).some(m=>(m.items||[]).some(it=>{ const f=FOOD_BY_ID[it.id]; return f && re.test(f.name); })))).map(x=>x[1]).slice(0,2); return ex.length ? " ("+ex.join(", ")+")" : ""; })()} is there to help you picture it.` : "The grams are the amount; the cups, pieces and slices beside them are there to help you picture it."}</p>
      ${logEx.none
        ? `<p style="margin:.3em 0"><b>Every weight is before cooking:</b> ${(()=>{ const dry = [[/\boats?\b/i,"oats"],[/pasta|spaghetti|macaroni|penne|noodle/i,"pasta"],[/\brice\b(?! cake)/i,"rice"],[/quinoa/i,"quinoa"]]
          .filter(([re])=>(state.week||[]).some(d=>(d.meals||[]).some(m=>(m.items||[]).some(it=>{ const f=FOOD_BY_ID[it.id]; return f && f.cat==="Grains & Starches" && re.test(f.name); })))).map(x=>x[1]);
          return dry.length ? "raw, or dry for " + (dry.length<2 ? dry[0] : dry.slice(0,-1).join(", ")+" and "+dry[dry.length-1]) : "the food as it comes, raw, frozen or from the package"; })()}. Weigh the part you eat: peeled, pitted or out of the shell${ (state.week||[]).some(d=>(d.meals||[]).some(m=>(m.items||[]).some(it=>{ const f=FOOD_BY_ID[it.id]; return f && f.cat==="Seafood" && /\bcanned\b/i.test(f.name); }))) ? ", and canned fish drained" : ""}.</p>`
        : `<ul style="margin:.2em 0;padding-left:18px">
        <li><b>Says cooked</b> (${esc(logEx.cooked)}): cook it first, then weigh. That is the number on the line.</li>
        <li><b>Says raw</b> (${esc(logEx.raw)}): weigh it before cooking, the part you eat (peeled, pitted or out of the shell).</li>
      </ul>`}
      ${P.gramsOnly?"":`<p style="margin:.3em 0"><b>If you track in an app, match the wording.</b> Search "${esc(logEx.search)} ${logEx.searchForm}", not "${esc(logEx.search)}". ${ (()=>{ const gb = weekHasCat("Grains & Starches") || weekHasCat("Legumes"), meat = !MEATFREE_DIET(P.diet);
        return gb ? `Grains and beans weigh two to three times as much once cooked${meat ? ", and meat loses about a quarter" : ""}, so the cooked and raw entries` : meat ? `Meat loses about a quarter of its weight in cooking, so the cooked and raw entries` : `The cooked and raw entries`; })()} carry different numbers.</p>`}
      <p style="margin:.3em 0">${logEx.none ? (P.groceryTitle && !/week/i.test(P.groceryTitle) ? "The shopping list uses the same weights." : "The shopping list uses the same weights, added up for the week.") : "The shopping list is mostly in dry and raw weights, because that is how you <b>buy</b> food."} ${(()=>{
        const eats = n => (state.week||[]).some(d=>(d.meals||[]).some(m=>(m.items||[]).some(it=>{ const f=FOOD_BY_ID[it.id]; return f && f.name===n; })));
        const rice = ["White rice, cooked","Brown rice, cooked"].find(eats); if(!rice) return "";
        const y=window.OB_COOK_YIELD&&window.OB_COOK_YIELD[rice];
        return y ? `About ${Math.round(100*y.factor)}g of dry ${rice.split(" ")[0].toLowerCase()} rice becomes 100g cooked, which is why the two lists do not match.` : "";})()}</p>
      ${(()=>{
        if(P.gramsOnly) return "";
        const note = String((state.profile && state.profile.note) || "");
        const rows = loggingCheckRows(allOpen ? listDays : state.week, !note ? 8 : note.length > 320 ? 4 : 6); if(!rows.length) return "";
        const share = Math.round(100*rows.reduce((a,r)=>a+r.share, 0));
        return `<p style="margin:.6em 0 .2em"><b>Check these in your app once.</b> They are your ${["","","two","three","four","five","six","seven","eight"][rows.length]||rows.length} biggest calorie foods, ${share}% of the calories in this plan. Open the entry you picked and look at ${rows.some(r=>r.perServing) ? "the calories" : "calories per 100g"}.</p>
        <table class="pr-grid">
          <tr><th>Food</th><th class="r">${ rows.some(r=>r.perServing) ? "Should show" : "Should show per 100g"}</th>${rows.some(r=>r.wrong) ? "<th>If it shows this, you picked the wrong one</th>" : ""}</tr>
          ${rows.map(r=>`<tr><td>${esc(r.name)}</td><td class="r"><b>${r.perServing ? `${r.perServing.kcal} cal per ${esc(r.perServing.label)}` : rows.some(x=>x.perServing) ? `${r.kcal} cal per 100g` : `${r.kcal} cal`}</b></td>${rows.some(x=>x.wrong) ? `<td>${r.wrong ? `about ${r.wrong} cal is the ${r.wrongForm} entry` : ""}</td>` : ""}</tr>`).join("")}
        </table>`;
      })()}
    </div>
    ${P.prep ? dayHtml.replace('<div class="pr-day">', `<div class="pr-day"><p style="margin:0 0 .5em;font-size:12.5px">${filledDays.some(d=>d.meals.some(m=>m.fresh && !isReadyMeal(m))) ? "Each batch meal lists what goes in the container and how much to cook, and the meals you make fresh each day say so." : "Each meal lists what goes in the container and how much to cook."} Full prep notes and seasonings are at the back. Go by the grams: the cups beside them and every total are rounded, so a batch's cups can differ a little from a serving's cups times the servings, and a day's meals can add up a calorie or two off the day's line.</p>`) : dayHtml}
    ${tradesHtml}
    ${buildLunchHtml}
    ${buildMealsHtml}
    ${travelHtml}
    <div class="pr-break"></div>
    <div class="pr-section"><h4>${ P.groceryTitle && !prepS ? esc(P.groceryTitle) : prepS?"Your grocery lists, one per cook day":allOpen && nDays===1 ? "Your grocery list" : "Your weekly grocery list"}</h4>${P.groceryLead && !prepS ? `<p class="pr-small" style="margin:.1em 0 .5em">${esc(P.groceryLead)}</p>` : ""}${prepS?`<p style="margin:.2em 0 .5em">Shop right before each cook, so ${fishInPlan?"fish and fresh produce are at their best on the day you cook them":"fresh produce is at its best on the day you cook it"}.</p>`:""}${groceryHtml}${byCook ? "" : recipeExtrasLine()}</div>
    ${P.prep?`<div class="pr-break"></div>`:""}
    ${P.prep?(function(){const G=safeGuide(prepGuideFor(P), P);
      const ul=a=>(a&&a.length)?`<ul style="margin:.2em 0;padding-left:18px">${a.map(s=>`<li>${esc(s)}</li>`).join("")}</ul>`:"";
      const tl=(G.timeline||[]).map(t=>`<li><b>${esc(t.when)}</b> ${esc(t.step)}</li>`).join("");
      const banRef=refBannedRe(P);
      const planTxt = filledDays.flatMap(d=>d.meals.flatMap(m=>[m.dish||""].concat((m.items||[]).map(it=>{ const f=FOOD_BY_ID[it.id]; return f?f.name:""; })))).join(" | ").toLowerCase();
      const GUIDE_RULES = [[/ground meat/,/ground/],[/chicken|turkey|poultry/,/chicken|turkey/],
        [/beef|pork|steak|lean meat/,/\b(?:beef|pork)\b(?!, ground)|steak|tenderloin|sirloin|top round|chop/],[/\bfish\b/,/salmon|cod|tilapia|trout|halibut|mackerel|\bfish\b/],[/shrimp/,/shrimp/],[/hard-boiled/,/hard-boiled|boiled egg/],
        [/egg/,/\begg/],[/tofu/,/tofu/],[/\brice\b/,/\brice\b/],[/quinoa|grains/,/quinoa|buckwheat|farro|barley|bulgur|couscous/],
        [/pasta|noodle/,/pasta|noodle/],[/beans|lentils/,/bean|lentil|chickpea/],[/roasted veg|vegetables turn/,/broccoli|asparagus|cabbage|cauliflower|brussels|zucchini|green beans|carrots, cooked/],
        [/raw cut/,/raw/],[/cut fruit/,/berr|banana|apple|melon|mango|pineapple|grape|orange/],[/potato/,/potato/],[/soup|chili/,/soup|chili|stew/],
        [/overnight oats|chia pudding/,/overnight|chia pudding|\bjars?\b|^(?=[\s\S]*\boats\b)[\s\S]*chia seeds/],[/canned tuna|sardine|salmon salad/,/canned|tuna salad/],[/burrito/,/burrito(?!\s*bowls?)/,"batch"]];
      const batchTxt = filledDays.flatMap(d=>d.meals.filter(m=>!m.fresh).map(m=>m.dish||"")).join(" | ").toLowerCase();
      const guideKeep = label => { const l=String(label||"").toLowerCase(), rule=GUIDE_RULES.find(([lr])=>lr.test(l)); return !rule || rule[1].test(rule[2]==="batch" ? batchTxt : planTxt); };
      const st=(G.storage||[]).filter(s=>(!banRef||!banRef.test(s.food||"")) && guideKeep(s.food)).map(s=>`<tr><td>${esc(s.food)}</td><td style="white-space:nowrap">${esc(s.fridge||"")}</td><td style="white-space:nowrap">${esc(s.freezer||"-")}</td><td>${esc(s.tip||"")}</td></tr>`).join("");
      const rh=(G.reheating||[]).filter(r=>guideKeep(r.food)).map(r=>`<li><b>${esc(r.food)}:</b> ${esc(r.how)}</li>`).join("");
      const tb=(G.troubleshooting||[]).filter(t=>guideKeep(t.problem)).map(t=>`<li><b>${esc(t.problem)}:</b> ${esc(t.fix)}</li>`).join("");
      return `<div class="pr-section pr-prep"><h4>${esc(prepTitle())}</h4>${prepTwice()?`<p style="margin:.2em 0"><b>Your cook days:</b> ${esc(prepCookDaysText())}</p>`:""}
      <p class="pr-small" style="margin:.2em 0"><b>Recommendations only:</b> ${esc(PREP_DISCLAIMER)}</p>
      ${
""}
      ${P.prepBrief ? "" : `<p class="pr-subh" style="margin:.2em 0"><b>What you need:</b></p>${ul(G.equipment)}`}${(()=>{
        const txt = filledDays.flatMap(d=>d.meals.map(m=>(m.cook&&m.cook.prepMethod)||"")).join(" ");
        const KIT = [[/muffin tin/i,"a 12-cup muffin tin"],[/\bblender\b/i,"a blender"],[/dutch oven|slow cooker|pressure cooker/i,"a Dutch oven, slow cooker or pressure cooker"],[/food processor/i,"a food processor"],[/air.?fr/i,"an air fryer if you have one"]];
        const kit = KIT.filter(([re])=>re.test(txt)).map(x=>x[1]);
        const joined = kit.some(k=>k.includes(",")) ? (kit.length<2 ? kit[0] : kit.slice(0,-1).join("; ")+"; and "+kit[kit.length-1]) : listAnd(kit);
        return kit.length ? `<p class="pr-small" style="margin:.1em 0 .3em">Your recipes also call for ${esc(joined)}.</p>` : ""; })()}
      ${G.containers && !P.prepBrief?`<p style="margin:.2em 0"><b>Containers:</b> ${esc(containersLine(G.containers, filledDays))}</p>`:""}
      ${P.prepBrief ? "" : `<p class="pr-subh" style="margin:.2em 0"><b>Before you start:</b></p>${ul(G.before_you_start)}`}
      ${filledDays.some(d=>d.meals.some(m=>m.cook && (m.cook.prepMethod || m.cook.verbatim) && !m.fresh)) ? cookDayRunSheet(filledDays) : `<p style="margin:.2em 0"><b>${prepTwice()?"Each cook day, step by step:":numberedDays()?"The cook-day timeline:":"The Sunday timeline:"}</b></p><ol style="margin:.2em 0;padding-left:18px">${tl}</ol>`}
      <p class="pr-subh" style="margin:.2em 0"><b>Cool it down safely:</b></p>${ul(G.cooling)}
      ${G.labeling && !P.prepBrief?`<p style="margin:.2em 0"><b>Label every container:</b> ${esc(G.labeling)}</p>`:""}
      <p class="pr-subh" style="margin:.2em 0"><b>How long each food keeps:</b></p><table class="pr-grid"><thead><tr><th>Food</th><th>Fridge</th><th>Freezer</th><th>Tip</th></tr></thead><tbody>${st}</tbody></table>
      <p class="pr-subh" style="margin:.2em 0"><b>Reheating:</b></p><ul style="margin:.2em 0;padding-left:18px">${rh}</ul>
      ${P.prepBrief ? "" : `<p class="pr-subh" style="margin:.2em 0"><b>Keeping it tasty:</b></p>${ul(G.keep_it_tasty)}
      <p class="pr-subh" style="margin:.2em 0"><b>Troubleshooting:</b></p><ul style="margin:.2em 0;padding-left:18px">${tb}</ul>`}
      ${(P.prepCook==="3day"||P.prepCook==="batch3") ? "" : `<p class="pr-subh" style="margin:.2em 0"><b>Freezing & thawing:</b></p>${ul(G.freezing)}`}</div>`;})():""}
    ${(()=>{
      if(!P.prep || !(window.OB_SAUCES||[]).length) return "";
      const prot = [...new Set(filledDays.flatMap(d=>d.meals.flatMap(m=>(m.items||[]).map(it=>FOOD_BY_ID[it.id]).filter(f=>f && (f.cat==="Protein"||f.cat==="Seafood"||/^egg/i.test(f.name))))
        .map(f=>(f.name.match(/chicken|turkey|beef|steak|salmon|pork|shrimp|cod|tuna|egg|tofu|tenderloin/i)||[""])[0].toLowerCase().replace("tenderloin","beef").replace("steak","beef"))))].filter(Boolean);
      const ban = refBannedRe(P);
      const rubs = (window.OB_SAUCES||[]).filter(x=>x.category==="spice-blend" && (+x.fridge_days||0) >= 30 && !(x.ingredients||[]).some(i=>/\boil\b|seed|sesame|\bnuts?\b|almond|peanut|walnut|pecan|cashew|pistachio/i.test(i.item||"")))
        .filter(x=>!ban || !(ban.test(x.name||"") || (x.ingredients||[]).some(i=>ban.test(i.item||""))))
        .filter(x=>!P.mild || !(HOT_RUB.test(x.name||"") || HOT_RUB.test(x.notes||x.note||"") || (x.ingredients||[]).some(i=>HOT_RUB.test(i.item||""))))
        .map(x=>({ x, hits: prot.filter(w=>new RegExp("\\b"+w, "i").test(x.pairs_with||"")).length })).filter(o=>o.hits>0)
        .sort((a,b)=>b.hits-a.hits).slice(0,6).map(o=>o.x);
      if(!rubs.length) return "";
      return `<div class="pr-section"><h4>Seasonings that add flavor, not calories</h4><p class="pr-small pr-tight">Dry rubs and blends for your proteins, about 5 calories a teaspoon. Change the rub and the same batch tastes new.</p>${
        rubs.map(x=>`<p style="margin:.3em 0"><b>${esc(x.name)}:</b> ${(x.ingredients||[]).map(i=>esc(i.amount)+" "+esc(i.item)).join(", ")}. Keeps ${esc(String(x.fridge_days))} days.</p>`).join("")}</div>`;
    })()}
    ${(()=>{
      const pv = plantVariety(state.week);
      const prepMenus = Math.max(2, Math.min(4, new Set((state.week||[]).map(d=>d && d.prepBatch).filter(Boolean)).size || P.prepVariety || 3));
      const prepRange = (window.OB_PLANT_PREP_RANGE||{})[prepMenus] || { lo:16, hi:23 };
      const types = fiberTypeCoverage([].concat(...listDays.map(d=>d.meals)));
      const ramp = P.noTotals || allOpen ? "" : fiberRampNote(t.fiber_g, P);
      const missing = types.filter(x=>!x.covered);
      const slots = filledDays.reduce((s,d)=>s+d.meals.length, 0);
      const U20 = ["","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
      const mealSlotsWord = slots < 20 ? (U20[slots] || String(slots)) : slots < 60 ? ["","","twenty","thirty","forty","fifty"][Math.floor(slots/10)] + (slots%10 ? "-" + U20[slots%10] : "") : String(slots);
      return `<div class="pr-section"><h4>Fibre and your gut</h4>
        ${P.gramsOnly || allOpen ? "" : `<p style="margin:.3em 0"><b>${pv.count} different plants</b> in the weighed foods across the week, against a target of ${pv.target}.
        ${ P.plainFiber ? "Each different fruit, vegetable, herb and spice feeds different gut bacteria. To add more, swap in a new fruit or vegetable at the same grams now and then."
          : pv.count>=pv.target
          ? "That clears it. Variety is what feeds the widest range of gut bacteria: in the American Gut Project, people eating more than 30 distinct plants a week carried more of the bacteria thought to make short-chain fatty acids than people eating fewer than 10."
          : P.prep
            ? `A plan with ${prepMenus} menus on repeat has fewer different plants than one with a different menu every day, because you are eating a handful of meals, not ${mealSlotsWord}. The 30-plant idea comes from the American Gut Project, where people eating more than 30 distinct plants a week carried more of the bacteria thought to make short-chain fatty acids than people eating fewer than 10. You do not have to cook more to close the gap: the cheapest plants are the ones that need no cooking at all. Rotate the herbs and spices you season with, and now and then swap a fruit or vegetable for a different one at the same grams. Each one counts once and none of them costs you a cook day.`
            : `Getting to ${pv.target} is worth doing: in the American Gut Project, people eating more than 30 distinct plants a week carried more of the bacteria thought to make short-chain fatty acids than people eating fewer than 10. Every different fruit, vegetable, bean, grain, nut, seed, herb and spice counts once, so the herbs and spices in your recipes already add to this count, and a different berry or vegetable at the same grams adds more.`}</p>
        <p class="pr-small pr-tight">${esc(pv.plants.map(properCase).join(", "))}</p>`}
        <p style="margin:.5em 0 .2em"><b>The four kinds of fibre, and whether your plan has them:</b></p>
        <ul style="margin:.2em 0;padding-left:18px;font-size:12.5px">
        ${types.map(x=>`<li><b>${x.label}:</b> ${x.covered ? (x.sources.length ? `covered by your ${esc(listAnd(x.sources))}` : "covered") : P.plainFiber ? "not much in this plan" : "not in this plan"}. ${esc(P.plainFiber && x.plain ? x.plain : x.covered && x.whatCovered && !filledDays.some(d=>d.meals.some(m=>(m.items||[]).some(it=>/potato|\brice\b|pasta|noodle/i.test((FOOD_BY_ID[it.id]||{}).name||"")))) ? x.whatCovered : safeWords(x.what, P))}${x.claim && !P.noTotals && !P.plainFiber ? " "+esc(x.claim) : ""}</li>`).join("")}
        </ul>
        ${missing.length?`<p class="pr-small pr-tight">Easiest fix for ${listAnd(missing.map(x=>x.label.toLowerCase()))}: onion, garlic, leek or asparagus in any savoury meal.</p>`:""}
        ${ramp?`<p class="pr-tight">${esc(ramp)}</p>`:""}
        ${P.prep && filledDays.some(d=>d.meals.some(m=>(m.items||[]).some(it=>/potato|\brice\b|pasta|noodle/i.test((FOOD_BY_ID[it.id]||{}).name||""))))?`<p style="margin:.3em 0;font-size:12.5px">One bonus of meal prep: cooking potato, rice or pasta and then chilling it turns some of the starch into resistant starch, which feeds your gut bacteria instead of being digested. Every container you cool overnight is doing that.</p>`:""}
        ${(()=>{
          const W = window.OB_FIBER_WATER; if(!W) return "";
          const amount = +P.weightLb ? `<b>${waterRange(P)} of water a day</b>`
            : `<b>half an ounce to a full ounce of water for every pound you weigh</b>, every day`;
          return `<p class="pr-tight">
            <b>Drink to match it.</b> ${ramp || P.noTotals || allOpen ? "Aim for" : `This plan runs ${Math.round(t.fiber_g)}g of fibre a day, so drink`} ${amount}. ${esc(W.why)}</p>`;
        })()}
        ${(()=>{
          const H = window.OB_HUNGER_SCALE; if(!H || (P.goal && P.goal!=="loss")) return "";
          return `<p style="margin:.4em 0;font-size:12.5px"><b>How hungry you should expect to be.</b> ${esc(P.hungerNote || H.note)}</p>`;
        })()}
      </div>`;
    })()}
    ${allOpen ? `<div class="pr-section"><h4>Vitamins and minerals</h4><p class="pr-small">${esc(openMealWord)} ${/ and /.test(openMealWord) ? "are" : "is"} not weighed, so this plan does not total vitamins and minerals for the day.</p></div>` : `<div class="pr-section"><div class="pr-microkeep"><h4>Micronutrient coverage</h4><p class="pr-sub">Your average day from food, as a percent of your target.</p>
      <div class="pr-micro">${micros}</div>
      ${lows.length?`<p class="pr-small" style="margin-top:8px"><b>Under 70% from food this week:</b> ${lows.map(l=>l.label+" ("+l.pct+"%)").join(", ")}.${lowTaken.length?` You already take ${listAnd(lowTaken)} as a supplement, so ${lowTaken.length>1?"those are":"that one is"} covered.`:""}${lowCoveredNow.length?` The supplements below cover ${listAnd(lowCoveredNow)}.`:""}${lowCoveredIf.length?` If your blood work shows your ${listAnd(lowCoveredIf.map(l=>l.charAt(0).toLowerCase()+l.slice(1)))} ${lowCoveredIf.length>1?"are":"is"} low, the supplement below covers ${lowCoveredIf.length>1?"them":"it"}.`:""}${lowOpen.filter(l=>!(P.lowNotes||{})[lowKey(l)]).length?` For ${listAnd(lowOpen.filter(l=>!(P.lowNotes||{})[lowKey(l)]))}, I may suggest a swap or a supplement.`:""}${lowOpen.filter(l=>(P.lowNotes||{})[lowKey(l)]).map(l=>" "+(P.lowNotes||{})[lowKey(l)]).join("")}</p>`:""}</div></div>`}
    ${suppHtml}
    <div class="pr-section"><h4>The science behind your plan</h4><div class="pr-sciwrap">${science}</div>
      <p class="pr-scifoot">Research summaries via PubMed; full studies at the DOI links above.</p></div>
    ${gutHtml}
    ${glp1Html}
    ${P.halal?`<p style="font-size:11px;color:#555;margin-top:8px">Halal, pork and alcohol excluded. Ensure all meat &amp; poultry is halal-sourced.</p>`:""}
    ${P.kosher?`<p style="font-size:11px;color:#555;margin-top:8px">Kosher, pork and shellfish excluded; keep meat &amp; dairy in separate meals; use kosher-sourced meat.</p>`:""}
    ${noGluten(P)?`<p style="font-size:11px;color:#555;margin-top:8px">Gluten-free, wheat, barley, rye and gluten grains excluded; seasonings use gluten-free versions (${bansOf(P).has("soy") ? "coconut aminos" : "tamari, certified-GF miso, gluten-free gochujang"}). <b>For celiac disease:</b> use only certified gluten-free oats, condiments${bansOf(P).has("soy") ? "" : " (tamari not regular soy sauce)"}, and packaged goods, and avoid shared-surface cross-contamination. Celiac is a diagnosed condition, confirm the plan with the client's physician or registered dietitian.</p>`:""}
    ${flagHtml}
    <p class="pr-close">${P.name?esc(P.firstName || P.name.split(" ")[0])+", a":"A"}nything here you do not like, tell me and I will swap it. ${P.closeLead ? esc(P.closeLead)+", and check in wi" : P.noTotals ? "Follow the weights, and check in wi" : "Hit the protein, keep the rest close, and check in wi"}th me during the week.</p><div class="pr-sign">${coach?esc(coach):"OB"}</div>
    ${refsHtml}
    <p class="pr-disclaimer">${COOK_DISCLAIMER} ${esc(DISCLAIMER)}</p>
    ${P.attest?`<p class="pr-attest">Client attestation (apparently-healthy adult, not treating a medical condition, advised to consult physician): <b>Yes</b>.</p>`:""}
    <div class="pr-foot">Nutrition values: USDA FoodData Central and product labels. Vitamin and mineral targets: ${P.sex} reference intakes, ${driAgeLabel(P)}. General wellness recommendations only, not medical advice. <b>OB Health Coaching</b></div>
  </div>`);
  const appTitle = document.title;
  document.title = (P.name ? P.name+" meal plan" : "Meal plan") + " (" + dateStr + ")";
  window.addEventListener("afterprint", ()=>{ document.title = appTitle; }, {once:true});
  window.print();
}
function parseLeadQty(s){
  const m = s.match(/^\s*(\d+\s+\d+\/\d+|\d+\/\d+|\d*\.?\d+)/);
  if(!m) return 1;
  const t = m[1].trim();
  if(t.includes("/")){ const parts=t.split(/\s+/); let v=0; parts.forEach(p=>{ if(p.includes("/")){const[a,b]=p.split("/").map(Number); v+=a/b;} else v+=Number(p); }); return v||1; }
  return Number(t)||1;
}
const PORT_FRAC = [[0.25,"¼"],[0.33,"⅓"],[0.5,"½"],[0.67,"⅔"],[0.75,"¾"]];
function fmtQty(n, thirds){
  let r = n < 4 ? (thirds ? (()=>{ const w=Math.floor(n); return w + [0,0.25,1/3,0.5,2/3,0.75,1].reduce((a,x)=>Math.abs(n-w-x)<Math.abs(n-w-a)?x:a, 0); })()
                          : Math.round(n*4)/4)
                : Math.round(n*2)/2;
  if(r < 0.25) r = 0.25;
  const whole = Math.floor(r + 1e-9), frac = r - whole;
  let fs = "";
  if(frac > 0.08){ const best = PORT_FRAC.reduce((a,p)=> Math.abs(frac-p[0]) < Math.abs(frac-a[0]) ? p : a, [1,""]); fs = best[1]; }
  if(whole === 0) return fs || "¼";
  return fs ? whole + fs : String(whole);
}
function householdLabel(f, grams){
  if(!f || !(f.portions||[]).length) return "";
  return bestPortion(f, grams).replace(/\s*\(\d+\s*g\)\s*$/i, "");
}
const PLURAL_UNIT = /^(avocado|slice|cup|container|serving|scoop|shake|bar|bottle|can|packet|piece|tortilla|patty|link|clove|wedge|spear|fillet|breast|stalk|pouch|bag|pita|muffin|cake|potato|sheet|strip|leaf|head|bunch|package|stick|cube|square|cookie|cracker|biscuit|roll|bun|bagel|waffle|pancake|scallop)\b/i;
const pluralWord = w => ({leaf:"leaves", patty:"patties", potato:"potatoes", tomato:"tomatoes"})[w.toLowerCase()] || (/(ch|sh|x)$/i.test(w) ? w+"es" : w+"s");
function bestPortion(f, grams){
  const metric = !!(state.profile && state.profile.metric);
  const gOnly = metric && !!(state.profile && state.profile.gramsOnly);
  if(/^Egg, whole/i.test(f.name)) return `${fmtQty(grams/50)} large (${grams}g)`;
  if(/^Tofu/i.test(f.name)){
    const pk = (f.portions||[]).find(p => /^1 package\b/i.test(p.label));
    if(pk && grams/pk.grams >= 0.2 && grams/pk.grams <= 3) return `${fmtQty(grams/pk.grams, true)} ${esc(pk.label.replace(/^1 /,""))} (${grams}g)`;
  }
  if(/^Egg white/i.test(f.name)){
    const cup = (f.portions||[]).find(p => /^1 cup\b/i.test(p.label)), one = (f.portions||[]).find(p => /^1 large\b/i.test(p.label));
    if(cup && one && grams > 4.5*one.grams && !gOnly){ const n = grams/cup.grams; return `${fmtQty(n, true)} cup${n > 1.1 ? "s" : ""} (${grams}g)`; }
    if(one && grams >= one.grams*0.75){ const n = Math.max(1, Math.round(grams/one.grams)); return `about ${n} large (${grams}g)`; }
  }
  if(((/\boil\b/i.test(f.name) && f.cat==="Fats & Oils") || /^butter,/i.test(f.name)) && !gOnly){
    const TBSP = tbspGrams(f) || 14, TSP = TBSP/3;
    return Math.round(grams/TSP*4)/4 < 3 ? `${fmtQty(grams/TSP)} tsp (${grams}g)` : `${fmtQty(grams/TBSP)} tbsp (${grams}g)`;
  }
  if(metric && isProteinPowder(f)) return `${grams}g`;
  if(gOnly){
    const COUNTED = /^(large|medium|small|extra large|fruit|date|cake|tortilla|slice|sheet|egg|banana|kiwi|bagel)\b/i;
    const c = (f.portions||[]).map(p => ({ p, qty: parseLeadQty(p.label), unit: p.label.replace(/^\s*(\d+\s+\d+\/\d+|\d+\/\d+|\d*\.?\d+)\s*/, "").trim() }))
      .filter(x => COUNTED.test(x.unit) && x.qty > 0 && f.cat!=="Vegetables" && (!/^slice/i.test(x.unit) || f.cat==="Grains & Starches"))
      .map(x => ({ x, n: grams / (x.p.grams / x.qty) }))
      .find(({n}) => (n >= 0.9 && Math.abs(n - Math.round(n)) < 0.1) || Math.abs(n - 0.5) < 0.05);
    if(!c) return `${grams}g`;
    const n = c.n, whole = Math.abs(n - 0.5) >= 0.05, q = whole ? String(Math.round(n)) : "½";
    const unit = c.x.unit.replace(/\s*\([^)]*\)\s*$/, "").replace(/,.*$/, "").replace(/^fruit$/i, /avocado/i.test(f.name) ? "avocado" : "fruit");
    return `${q} ${esc(whole && Math.round(n) > 1 && PLURAL_UNIT.test(unit) ? unit.replace(/^([a-z]+)/i, pluralWord) : unit)} (${grams}g)`;
  }
  if(grams>=454 && (f.cat==="Protein"||f.cat==="Seafood") && !/canned|\bcan\b/i.test(f.name) &&
     /chicken|beef|steak|sirloin|pork|turkey|lamb|bison|salmon|tuna|cod|tilapia|shrimp|fish|mackerel|trout|halibut|snapper|flounder|sausage/i.test(f.name))
    return metric ? kgStr(grams) : `${Math.round(grams/45.36)/10} lb (${grams}g)`;
  const meatFish = (f.cat==="Protein" || f.cat==="Seafood") && !isProteinPowder(f)
    && /chicken|beef|steak|sirloin|pork|turkey|lamb|bison|venison|duck|salmon|tuna|\bcod\b|tilapia|shrimp|fish|mackerel|trout|halibut|snapper|sardine|crab|lobster|scallop|mussel|oyster|\bham\b|sausage/i.test(f.name);
  const ps = (f.portions || []).filter(p => !metric || !/\b(oz|lb|can)\b/i.test(p.label))
    .filter(p => !(/^1 containers?$/i.test(String(p.label).trim()) && (f.portions||[]).some(q => /^1 cup\b/i.test(q.label))))
    .concat(!metric && meatFish && !(f.portions||[]).some(p=>/\boz\b/i.test(p.label)) ? [{label:"1 oz", grams:28.35}] : []);
  if(!ps.length) return metric ? `${grams}g` : `${grams} g`;
  const SMALL_ITEM = /berr|nut\b|kernel|chip|floret|seed|olive|grape|almond/i;
  const PIECE = /large|medium|small|egg|fillet|breast|slice|clove|wedge|banana|tortilla|patty|link|cake|spear|pat\b|each|piece|\bfruit\b|container|\bnaan\b/i;
  let best = null;
  ps.forEach(p => {
    const sv = /^1 serving,?\s+(\d+\s+\d+\/\d+|\d+\/\d+|\d*\.?\d+)\s*(cup|tbsp|tsp|oz)\b(.*)$/i.exec(p.label);
    const label = sv ? `${sv[1]} ${sv[2]}${sv[3]}` : p.label;
    const qty = parseLeadQty(label);
    const unit = label.replace(/^\s*(\d+\s+\d+\/\d+|\d+\/\d+|\d*\.?\d+)\s*/, "").trim() || label;
    const per = p.grams / qty;
    if(per <= 0) return;
    const n = grams / per;
    let pen = 0;
    if(n < 0.2) pen += 60;
    if(n > 14 && !/tortilla|slice/i.test(unit) && !(meatFish && !/canned|\bcan\b/i.test(f.name) && /^oz$/i.test(unit))) pen += 90;
    pen += Math.abs(n - Math.round(n*4)/4) * 2;
    if(SMALL_ITEM.test(unit) && n > 6) pen += 70;
    if(f.cat==="Nuts & Seeds" && /shell|yield|kernel/i.test(unit)) pen += 40;
    const piece = PIECE.test(unit) && !/stalk|"|\bdia\b/i.test(unit);
    if(piece) pen -= 8;
    const fruitSize = /fruit/i.test(f.cat||"") && /^(extra small|small|medium|large|extra large|fruit)\s*(\([^)]*\))?$/i.test(unit);
    if(fruitSize && /^(small|medium|large|fruit)\b/i.test(unit) && !/berr|grape|cherr/i.test(f.name) &&
       n>=0.9 && n<=3.1 && Math.abs(n-Math.round(n))<0.1) pen -= piece ? 6 : 14;
    const shown = (fruitSize ? unit.replace(/\s*\([^)]*\)\s*$/,"") : unit)
      .replace(/\s*\((?:[\d.\/ ]+\s*(?:fl oz|oz|g)|not packed|packed)\)/gi, "").replace(/^fruit, without skin and seed$/i, /avocado/i.test(f.name) ? "avocado" : "fruit").replace(/, chopped or sliced$/i, ", chopped").replace(/, regular$/i, "").replace(/\s+not packed$/i, "").trim()
      .replace(/^(cups?) (\d)/i, "$1, $2").replace(/^.*$/, x => metric ? cmLabel(x) : x);
    const cheese = /cheese|feta|mozzarella|cheddar|parmesan|goat|halloumi|paneer/i.test(f.name) && !/cottage|ricotta|cream cheese/i.test(f.name);
    if(cheese && /^oz$/i.test(unit)) pen -= 4;
    if(cheese && /slice/i.test(unit) && Math.abs(n-Math.round(n)) > 0.1) pen += 10;
    if(/NLEA/i.test(unit)) pen += 30;
    if(/snack[- ]size/i.test(unit)) pen += 20;
    if(f.cat==="Nuts & Seeds" && /ground/i.test(unit)) pen += 5;
    if(/wedge|cubic inch/i.test(unit)) pen += 6;
    if(/container/i.test(unit) && Math.abs(n-Math.round(n)) > 0.1) pen += 12;
    if(/^small\b/i.test(unit) && n > 2.25 && ps.some(x=>/\b(medium|large)\b/i.test(x.label))) pen += 8;
    if((f.cat==="Protein"||f.cat==="Seafood") && /\b(piece|fillet|breast|thigh|drumstick|leg quarter)\b/i.test(unit)) pen += 10;
    if(meatFish && /\b(cups?|tbsp|tsp)\b/i.test(unit)) pen += 6;
    if(meatFish && /^oz$/i.test(unit)) pen -= 2;
    if(/packet/i.test(unit)) pen += 5;
    if(/\bcup\b/i.test(unit)) pen -= 3;
    if(/\btbsp\b|\btsp\b/i.test(unit) && n > 4) pen += 30;
    if(/^cups?\b/i.test(shown) && n < 0.23 && !(f.cat==="Vegetables" && /spinach|kale|arugula|lettuce|romaine|greens|chard|collard|cabbage/i.test(f.name))){
      const formNut = f.cat==="Nuts & Seeds" && /ground|sliced|slivered/i.test(unit) && !/ground|sliced|slivered|meal|flour/i.test(f.name);
      const tb = n*16, c = { pen: Math.abs(tb - Math.round(tb*4)/4)*2 - 3 + (formNut ? 30 : 0), txt: tb < 0.88 ? `${fmtQty(tb*3)} tsp (${grams}g)` : `${fmtQty(tb)} tbsp (${grams}g)` };
      if(!best || c.pen < best.pen) best = c; return;
    }
    const whole = /olive/i.test(f.name) || /^spears?\b/i.test(shown);
    const q = whole ? String(Math.max(1, Math.round(n))) : fmtQty(n, /^cups?\b/i.test(shown) || /^avocado$/i.test(shown));
    const qn = (()=>{ const m = /^(\d*)(.*)$/.exec(q); return (m[1] ? +m[1] : 0) + ((PORT_FRAC.find(x=>x[1]===m[2])||[0])[0]); })();
    if(!whole && Math.abs(qn - n) > 0.25*n) pen += 40;
    const one = q === "1" || /^\D+$/.test(q);
    const sized = /^(small|medium|large)\s+([a-z]+)$/i.exec(shown);
    const said = (n > 1 && !one && PLURAL_UNIT.test(shown)) ? shown.replace(/^([a-z]+)/i, pluralWord)
      : (n > 1 && !one && sized && PLURAL_UNIT.test(sized[2])) ? shown.replace(/([a-z]+)$/i, pluralWord)
      : one ? shown.replace(/^([a-z]+?)s\b/i, (m, w) => PLURAL_UNIT.test(w) ? w : m) : shown;
    if(/^tbsp$/i.test(said) && n < 0.88) { if(!best || pen < best.pen) best = { pen, txt: `${fmtQty(n*3)} tsp (${grams}g)` }; return; }
    if(!best || pen < best.pen) best = { pen, txt: `${q} ${esc(said)} (${grams}g)` };
  });
  return best ? best.txt : `${grams} g`;
}

const PNP_KIND = name => /pre[- ]?workout/i.test(name) ? "pre" : /dessert|sweet treat/i.test(name) ? "dessert" : /breakfast/i.test(name) ? "breakfast"
  : /lunch|dinner|supper/i.test(name) ? "main" : "snack";
function pnpFamily(f){
  const n = (f.name||"").toLowerCase();
  if(f.recipe) return "skip";
  if(isProteinPowder(f) || /protein (shake|bar|drink)|premier protein|david protein|quest bar|fairlife/.test(n)) return "powder";
  if(f.cat==="Condiments & Misc") return "skip";
  if(/pasta|noodle|spaghetti|macaroni/.test(n)) return "starch";
  if(/popcorn|pretzel|chips|crackers?\b|rice crisps|rice cake/.test(n)) return "snackcarb";
  if(/^egg/.test(n)) return "egg";
  if(/yogurt|skyr|cottage cheese|kefir|quark/.test(n)) return "dairy";
  if(f.cat==="Protein" || f.cat==="Seafood") return "meat";
  if(/tofu|tempeh|seitan|edamame/.test(n) || f.cat==="Legumes") return "plant";
  if(f.cat==="Fruits") return /avocado/.test(n) ? "fatsavory" : "fruit";
  if(f.cat==="Vegetables") return /snack|chips/.test(n) ? "skip" : /potato|yuca|cassava|plantain|\bcorn\b|winter squash|pumpkin, canned/.test(n) ? "starch" : "veg";
  if(f.cat==="Grains & Starches") return /\boats?\b|cereal|granola|cream of (rice|wheat)|pancake|waffle|muffin(?! english)/.test(n) && !/english muffin/.test(n) ? "grainbk"
    : /bread|bagel|tortilla|wrap|pita|english muffin|rice cake|\bbun\b|\broll\b/.test(n) ? "bread" : "starch";
  if(f.cat==="Nuts & Seeds") return "fatspread";
  if(f.cat==="Fats & Oils") return /butter/.test(n) && !/^butter/.test(n) ? "fatspread" : "fatcook";
  if(f.cat==="Eggs & Dairy") return /milk|cream\b|half and half/.test(n) ? "skip" : /cheese|feta|mozzarella|parmesan|cheddar|halloumi|paneer/.test(n) ? "fatsavory" : "dairy";
  if(f.cat==="Sweet Treats & Snacks") return /dark chocolate/.test(n) ? "sweet" : "skip";
  return "skip";
}
const PNP_ALLOW = {
  breakfast: ["egg","dairy","powder","grainbk","bread","fruit","fatspread","fatsavory","veg"],
  snack:     ["dairy","powder","fruit","grainbk","fatspread","snackcarb"],
  dessert:   ["dairy","powder","fruit","sweet","fatspread"],
  main:      ["meat","plant","bread","starch","fatcook","fatsavory","veg"],
  pre:       ["fruit","grainbk","bread","starch"],
};
const PNP_NO_OIL = new Set(["breakfast","snack","dessert","pre"]);
const pnpShare = (f, k) => f.kcal > 0 ? (k==="p" ? f.protein_g*4 : k==="f" ? f.fat_g*9 : f.carb_g*4) / f.kcal : 0;
const pnpIsProt = f => ["egg","dairy","powder","meat","plant"].includes(pnpFamily(f)) && f.protein_g >= 6 && pnpShare(f,"p") >= 0.35;
const pnpIsCarb = f => ["grainbk","bread","starch","fruit","snackcarb"].includes(pnpFamily(f)) || (pnpFamily(f)==="plant" && !pnpIsProt(f));
const pnpIsFat  = f => ["fatspread","fatcook","fatsavory","sweet"].includes(pnpFamily(f)) && pnpShare(f,"f") >= 0.5;
const pnpBase = f => String(f.name).toLowerCase().replace(/\s*\([^)]*\)/g, "").replace(/,\s*(raw|cooked|baked|boiled|roasted|grilled|canned|drained|dry|frozen|flesh)\b.*$/, "").trim();
function pnpUnit(f){
  if(/^egg, whole/i.test(f.name)) return { g:50, one:false };
  const pack = (f.portions||[]).find(p => /^1 (bar|shake|bottle|pouch)\b/i.test(p.label));
  if(pack) return { g:pack.grams, one:true };
  const piece = (f.portions||[]).find(p => /^1 (bun|bagel|english muffin|muffin|pita|roll|cake)\b/i.test(p.label));
  if(piece) return { g:piece.grams, one:false };
  const u = unitGrams(f); if(u) return { g:u, one:false };
  return null;
}
function pnpWeigh(f, target, key){
  const per = (f[key]||0)/100; if(!(per > 0) || !(target > 0)) return 0;
  let g = target/per; const u = pnpUnit(f);
  if(u){ const n = u.one ? 1 : Math.max(1, Math.round(g/u.g)); if(n*u.g < g*0.6 || n*u.g > g*1.6) return 0; g = n*u.g; }
  else g = g >= 25 ? Math.round(g/5)*5 : Math.round(g);
  return g >= 5 && g <= maxServeG(f) ? g : 0;
}
function pnpCarriers(m){
  const t = mealMacros(m), out = new Set();
  (m.items||[]).forEach(it => { const f = FOOD_BY_ID[it.id]; if(!f) return; const r = it.grams/100;
    if(f.protein_g*r >= Math.max(8, 0.4*t.protein_g)) out.add(f.id+"|p");
    if(f.carb_g*r >= Math.max(10, 0.35*t.carb_g)) out.add(f.id+"|c");
    if(f.fat_g*r >= Math.max(4, 0.25*t.fat_g)) out.add(f.id+"|f");
    if(pnpFamily(f)==="veg") out.add(f.id+"|v"); });
  return out;
}
function autoBuildMeals(P, week){
  P = P || state.profile; week = week || state.week;
  const slots = new Map(), carries = new Map();
  (week||[]).forEach(d => (d.meals||[]).forEach(m => {
    if(!m || !m.name || !(m.items||[]).length) return;
    const s = slots.get(m.name) || { versions:[], sigs:new Set() };
    const sig = JSON.stringify(m.items.map(it => [it.id, Math.round(it.grams)]));
    if(!s.sigs.has(sig)){ s.sigs.add(sig); s.versions.push(m); }
    slots.set(m.name, s);
    pnpCarriers(m).forEach(k => { const [id, role] = k.split("|"); (carries.get(id) || carries.set(id, new Set()).get(id)).add(role+"@"+m.name); });
  }));
  const blocks = [];
  for(const [name, s] of slots){
    const kind = PNP_KIND(name), mm = s.versions.map(mealMacros), mean = a => a.reduce((x,y) => x+y, 0)/a.length;
    const K = mm.map(x => x.kcal), Pg = mm.map(x => x.protein_g);
    const Km = mean(K), Pm = mean(Pg), Cm = mean(mm.map(x => x.carb_g)), Fm = mean(mm.map(x => x.fat_g));
    const band = [Math.min(...K)*0.88, Math.max(...K)*1.12], pFloor = Math.min(...Pg)*0.8;
    const offer = role => { const seen = new Map();
      [...carries.entries()].forEach(([id, set]) => { const f = FOOD_BY_ID[id]; if(!f || exclusion(f, P)) return;
        const fam = pnpFamily(f); if(fam==="skip" || (fam==="fatcook" && PNP_NO_OIL.has(kind))) return;
        const here = set.has(role+"@"+name), elsewhere = [...set].some(k => k.startsWith(role+"@"));
        if(!(here || (elsewhere && PNP_ALLOW[kind].includes(fam)))) return;
        const b = pnpBase(f), prev = seen.get(b);
        if(!prev || (here && !prev.here)) seen.set(b, { f, here }); });
      return [...seen.values()].map(x => x.f); };
    const item = x => ({ id:x.f.id, grams:x.g });
    let block = null, vegK = 0;
    if(Pm < 6 || kind==="pre"){
      const carbs = offer("c").filter(pnpIsCarb).map(f => ({ f, g:pnpWeigh(f, Km, "kcal") })).filter(x => x.g)
        .filter(x => { const k = x.f.kcal*x.g/100; return k >= band[0] && k <= band[1]; });
      if(carbs.length >= 2) block = { title:name, note:"Any of these can stand in for it.", groups:[{ head:"Pick one", items:carbs.map(item) }] };
    } else {
      const pT = Pm*0.85;
      let prots = offer("p").filter(pnpIsProt).map(f => ({ f, g:pnpWeigh(f, pT, "protein_g"), own:pnpShare(f,"f") > 0.30 })).filter(x => x.g);
      const savouryBk = kind==="breakfast" && prots.some(x => ["egg","meat","plant"].includes(pnpFamily(x.f)));
      const veg = (kind==="main" || savouryBk) ? offer("v") : [];
      vegK = veg.length ? 25 : 0;
      let fats = offer("f").filter(pnpIsFat);
      if(kind==="breakfast" && !savouryBk) fats = fats.filter(f => pnpFamily(f)!=="fatsavory");
      const fatK = Math.max(30, Fm*9 - 18), carbK = Math.max(40, Cm*4*0.9 - vegK) + (fats.length ? 0 : fatK);
      let carbs = offer("c").filter(pnpIsCarb).filter(f => kind!=="breakfast" || savouryBk || ["fruit","grainbk"].includes(pnpFamily(f)))
        .map(f => ({ f, g:pnpWeigh(f, carbK, "kcal") })).filter(x => x.g);
      fats = fats.map(f => ({ f, g:pnpWeigh(f, fatK, "kcal") })).filter(x => x.g);
      const tot = arr => arr.reduce((a,x) => ({ k:a.k + x.f.kcal*x.g/100, p:a.p + x.f.protein_g*x.g/100 }), { k:vegK, p:0 });
      const combos = () => { const out = [];
        prots.forEach(p => carbs.forEach(c => { if(!p.own && fats.length) fats.forEach(fa => out.push([p,c,fa])); else out.push([p,c]); }));
        return out; };
      for(let guard = 0; guard < 60; guard++){
        const bad = combos().filter(cb => { const t = tot(cb); return t.k < band[0] || t.k > band[1] || t.p < pFloor; });
        if(!bad.length) break;
        const count = new Map(); bad.forEach(cb => cb.forEach(x => count.set(x, (count.get(x)||0) + 1)));
        const worst = [...count.entries()].sort((a,b) => b[1]-a[1])[0][0];
        prots = prots.filter(x => x !== worst); carbs = carbs.filter(x => x !== worst); fats = fats.filter(x => x !== worst);
      }
      const lean = prots.filter(p => !p.own), own = prots.filter(p => p.own);
      if(!lean.length) fats = [];
      if(prots.length >= 2 && carbs.length >= 2 && combos().length){
        const allFruit = carbs.every(x => pnpFamily(x.f)==="fruit");
        const heads = kind==="dessert" ? { carb:"Sweet", fat:"Extra" } : kind==="snack" ? { carb: allFruit ? "Fruit" : "Carb or fruit", fat:"Extra" } : { carb:"Carb", fat:"Fat" };
        const groups = [];
        if(lean.length) groups.push({ head:"Protein", note: fats.length ? `With ${kind==="main"||kind==="breakfast" ? "a fat" : "an extra"} from the list below.` : "", items:lean.map(item) });
        if(own.length) groups.push(lean.length ? { head:"Or a protein with its own fat", note:"One of these instead, and nothing from the last list.", items:own.map(item) }
                                               : { head:"Protein", items:own.map(item) });
        groups.push({ head:heads.carb, items:carbs.map(item) });
        if(fats.length) groups.push({ head:heads.fat, note:"Only with a protein from the first list.", items:fats.map(item) });
        const parts = ["one protein", `one ${heads.carb.toLowerCase()}`].concat(fats.length ? [`one ${heads.fat.toLowerCase()}`] : []);
        let note = parts.join(", ").replace(/, ([^,]*)$/, veg.length ? ", $1" : " and $1").replace(/^o/, "O") + (veg.length ? ", and all the vegetables you want." : ".");
        if(savouryBk) note = "Keep it all sweet or all savory: " + note.charAt(0).toLowerCase() + note.slice(1);
        block = { title:name, note, groups };
        if(veg.length) Object.assign(block, { freeHead:"Vegetables", free:`As much as you like: ${[...new Set(veg.map(f => plainName(f)))].join(", ")}.` });
      }
    }
    if(block) blocks.push(block);
  }
  const sigOf = b => JSON.stringify(b.groups.map(g => [g.head, g.items.map(it => [it.id, it.grams])]));
  const merged = [];
  blocks.forEach(b => { const twin = merged.find(x => sigOf(x)===sigOf(b));
    if(twin) twin.title = `${twin.title} or ${b.title.toLowerCase()}`; else merged.push(b); });
  if(!merged.length) return null;
  const trades = (P.trades||[]).length ? " It does not count as your trade." : "";
  return { auto:true, title:"Plug-and-play meals",
    intro:`Any time a planned meal does not work for you, build that meal from its lists below. Each weight is set so the meal stands in for the one on your plan and nothing else in your day changes, so the same food can weigh differently from one meal to the next.${trades} Weigh each food the way its line says (raw, cooked or dry). They are all foods already on your plan.`,
    noScaleHead:"No scale, or eating out?",
    noScale:P.pnpNoScale || "Use your hand: a palm of protein, a cupped hand of carbs, a thumb of fat and at least a fist of vegetables. At a restaurant, order a grilled protein with a carb and vegetables, nothing fried, and add no fat: the oil it is cooked in is your fat. Or message me the menu and I will pick.",
    blocks:merged };
}

function pnpTravels(f){
  const n = (f.name||"").toLowerCase(), fam = pnpFamily(f);
  if(fam==="powder") return true;
  if(/canned|pouch|jerky/.test(n) && (f.cat==="Protein" || f.cat==="Seafood")) return true;
  if(fam==="snackcarb") return true;
  if(fam==="fruit") return /^(apple|banana|orange|clementine|tangerine|mandarin|pear)/.test(n);
  if(fam==="fatspread") return /almond|cashew|walnut|pecan|pistachio|peanut/.test(n) && !/butter/.test(n);
  return false;
}
function autoTravel(P, week){
  P = P || state.profile; week = week || state.week;
  const served = new Map();
  (week||[]).forEach(d => (d.meals||[]).forEach(m => (m.items||[]).forEach(it => { const f = FOOD_BY_ID[it.id];
    if(f && pnpTravels(f) && !exclusion(f, P)) (served.get(f.id) || served.set(f.id, []).get(f.id)).push(it.grams); })));
  const pack = [...served.entries()].map(([id, gs]) => { const f = FOOD_BY_ID[id]; let g = gs.slice().sort((a,b) => a-b)[Math.floor(gs.length/2)];
    const ps = f.portions||[], med = pnpFamily(f)==="fruit" && (ps.find(p => /^1 (medium|fruit)\b/i.test(p.label)) || ps.find(p => /^1 (small|large)\b/i.test(p.label)));
    if(med) g = Math.max(1, Math.round(g/med.grams))*med.grams;
    return `${f.name}: ${bestPortion(f, Math.round(g)).replace(/<[^>]+>/g, "")}`; });
  const diet = String(P.diet||"omnivore"), bans = bansOf(P);
  const can = (list, none) => { const ok = list.filter(([x, has]) => !has.some(k => bans.has(k)) && !(P.cantHave||[]).some(c => avoidText(x, c, true))).map(x => x[0]);
    const last = ok.pop(); return !last ? none : ok.length ? ok.join(", ") + (/ or /.test(last) ? ", or " : " or ") + last : last; };
  const EGG = ["eggs",["egg"]], OMELET = ["an omelet",["egg"]], YOG = ["Greek yogurt",["dairy"]], BOX = ["a protein box",["dairy","egg","gluten","treenut","peanut","pork"]], TUNA = ["tuna",["fish"]],
    BAR = ["a protein shake or bar",["dairy","treenut","peanut","soy","gluten"]], PACKED = "the protein you packed";
  const bkProt = can(diet==="vegan" ? [["tofu",["soy"]],["a plant protein yogurt",["soy","treenut"]],["a protein shake",["soy"]]] : diet==="ovo" ? [EGG,OMELET] : [EGG,OMELET,YOG], PACKED);
  const bkCarb = can([["fruit",[]],["oatmeal",["gluten"]],["one slice of toast",["gluten"]]], "fruit");
  const bkFat = can(diet==="vegan" ? [["avocado",[]],["a few nuts",["treenut","peanut"]]] : [["avocado",[]],["a little cheese",["dairy"]]], "olive oil");
  const stopProt = can(diet==="vegan" ? [["a plant protein bar or shake",["soy","treenut","peanut","gluten"]],["edamame",["soy"]],["a bean salad",[]]] : diet==="vegetarian" || diet==="ovo" ? [EGG,YOG,BAR]
    : diet==="pescatarian" ? [EGG,YOG,TUNA,BOX] : [EGG,YOG,BOX,TUNA,["chicken",[]]], PACKED);
  const lists = P.plugAndPlay !== false && !!(P.buildMeals || autoBuildMeals(P, week));
  const sections = [];
  if(pack.length) sections.push({ head:"Pack these", text:"Foods from your plan that travel without a fridge, at the amounts your plan serves them:", lines:pack });
  sections.push({ head:"Hotel breakfast", text:`A palm of protein (${bkProt}), a cupped hand of carbs (${bkCarb}) and a thumb of fat (${bkFat}). Coffee black.` });
  sections.push({ head:"Airport and road stops", text:`Find the protein first: ${stopProt}. Add a piece of fruit, and walk past the pastries.` });
  sections.push({ head:"Restaurants", text:"Order your own plate first: a grilled protein, vegetables and one carb, nothing fried, with the sauce on the side. The oil it is cooked in is your fat. From shared starters, take the protein and the vegetables." });
  sections.push({ head:"Back home", text:"Your next meal goes back on the plan as written. There is nothing to make up for." });
  return { auto:true, title:"Travel days",
    intro:`Travel days run on the same plan. Eat the planned meal when you can${lists ? ", build it from your plug-and-play lists when you cannot," : ","} and use your hand when there is no scale: a palm of protein, a cupped hand of carbs, a thumb of fat and at least a fist of vegetables.`,
    sections };
}

const rtRole = (f, from) => { if(!f || f.recipe) return false; const fam = pnpFamily(f);
  if(from === "fat") return pnpShare(f,"f") >= 0.6 && ["fatspread","fatcook","fatsavory","sweet"].includes(fam);
  return pnpShare(f,"c") >= 0.5 && ["grainbk","bread","starch","fruit","snackcarb"].includes(fam); };
function retargetWeek(P, week, opts){
  const delta = Math.round(+opts.delta || 0), from = opts.from || "carbs", lock = !!opts.lock;
  const W = JSON.parse(JSON.stringify(week||[])), notes = [];
  const used = W.map((d, di) => ({ d, di, before:mealsTotals(d.meals||[], false).kcal })).filter(x => x.before > 0);
  if(!used.length) return { week:W, profile:Object.assign({}, P), days:[], off:[], notes:["The plan has no meals yet."] };
  const target = new Map(used.map(x => [x.di, x.before + delta]));
  const groups = new Map();
  used.forEach(({ d, di }) => (d.meals||[]).forEach(m => (m.items||[]).forEach(it => {
    const f = FOOD_BY_ID[it.id]; if(!f || it.fixed) return;
    const role = from==="both" ? (rtRole(f,"carbs") || rtRole(f,"fat")) : rtRole(f, from); if(!role) return;
    const k = `${m.name}|${it.id}|${Math.round(it.grams)}`;
    const g = groups.get(k) || groups.set(k, { f, g0:it.grams, items:[], days:new Set() }).get(k);
    g.items.push(it); g.days.add(di); })));
  const L = [...groups.values()];
  if(!L.length) return { week:W, profile:Object.assign({}, P), days:[], off:[], notes:[`No ${from==="both" ? "carb or fat" : from==="fat" ? "fat" : "carb"} portions on the plan to change.`] };
  const unit = f => { const u = pnpUnit(f); return u && !u.one ? u.g : null; };
  const setG = (x, g) => x.items.forEach(it => { it.grams = g; });
  const kcalDay = di => mealsTotals(W[di].meals||[], false).kcal;
  const floor = x => Math.max(unit(x.f) || 5, x.g0*0.15), ceil = x => Math.min(maxServeG(x.f), lock ? x.g0 : Infinity);
  const leverK = L.reduce((a, x) => a + x.f.kcal*x.g0/100*x.days.size, 0);
  const factor = Math.max(0.15, (leverK + delta*used.length)/Math.max(1, leverK));
  if(delta < 0 && factor === 0.15) notes.push("That is most of the plan's carbs or fat: check the portions before you save.");
  L.forEach(x => { const u = unit(x.f); let g = x.g0*factor;
    g = u ? Math.max(u, Math.round(g/u)*u) : (g >= 25 ? Math.round(g/5)*5 : Math.max(1, Math.round(g)));
    setG(x, Math.min(Math.max(g, floor(x)), ceil(x))); });
  const miss = () => used.reduce((a, { di }) => { const e = target.get(di) - kcalDay(di); return a + e*e; }, 0);
  for(let i = 0; i < 400; i++){
    const m0 = miss(); let best = null, bestM = m0;
    L.forEach(x => { const u = unit(x.f) || (x.items[0].grams >= 25 ? 5 : 1); const g = x.items[0].grams;
      [g+u, g-u].forEach(g1 => { if(g1 < floor(x) - 1e-9 || g1 > ceil(x) + 1e-9) return; setG(x, g1); const m1 = miss(); if(m1 < bestM - 1e-9){ bestM = m1; best = { x, g1 }; } setG(x, g); }); });
    if(!best) break; setG(best.x, best.g1);
  }
  const P2 = Object.assign({}, P); P2.tCal = Math.round(+P.tCal + delta);
  if(from==="carbs") P2.tCarb = Math.round(+P.tCarb + delta/4);
  else if(from==="fat") P2.tFat = Math.round(+P.tFat + delta/9);
  else { const ck = +P.tCarb*4, fk = +P.tFat*9, t = Math.max(1, ck+fk); P2.tCarb = Math.round(+P.tCarb + delta*(ck/t)/4); P2.tFat = Math.round(+P.tFat + delta*(fk/t)/9); }
  const days = used.map(({ d, di, before }) => ({ name:d.name || DAY_WORDS[di], before:Math.round(before), after:Math.round(kcalDay(di)), target:Math.round(target.get(di)) }));
  const off = days.filter(x => Math.abs(x.after - x.target) > Math.max(15, x.target*0.01)).map(x => `${x.name} lands at ${x.after} (aim ${x.target})`);
  if(lock && delta > 0) notes.push("With 'already shopped' on, no portion can grow, so calories cannot go up: untick it to add food.");
  used.forEach(({ di }) => { const top = (meals) => (meals||[]).map(m => [m.name, mealMacros(m).kcal]).sort((a,b) => b[1]-a[1])[0];
    const t0 = top(week[di].meals), t1 = top(W[di].meals);
    if(t0 && t1 && t0[0] !== t1[0]) notes.push(`${W[di].name || DAY_WORDS[di]}: ${t1[0].toLowerCase()} is now bigger than ${t0[0].toLowerCase()}.`); });
  return { week:W, profile:P2, days, off, notes };
}

let _treatIdx=0, _snackIdx=0;
const recipesByKind = kind => {
  const P = state.profile;
  const ok = FOODS.filter(f => { const ex = f.recipe && f.kind===kind ? exclusion(f, P) : "no"; return f.recipe && f.kind===kind && (!ex || ex==="use animal protein"); })
    .filter(f => true
    && !(f.ingredients||[]).some(i => { const g = foodByName(i.name); return g && tierOf(g)==="specialty" && !optedIn(P, g); }));
  const per = f => (f.kcal||0)*(f.serving_g||150)/100;
  const budget = Math.max(120, Math.min(300, 0.12*(+P.tCal||2000)));
  const fits = ok.filter(f => per(f) <= budget*1.1);
  const pool = (fits.length >= 3 ? fits : ok).slice().sort((a,b) => (b.protein_g/(b.kcal||1)) - (a.protein_g/(a.kcal||1)));
  return pool.slice(0, Math.min(8, pool.length));
};
function addRecipeMeal(name, kind, idxRef){
  const recs = recipesByKind(kind);
  const items = [];
  if (recs.length){ const rc = recs[idxRef.i++ % recs.length]; items.push({id:rc.id, grams: rc.serving_g || 150}); }
  snapshotMeals();
  state.meals.push({ name, items });
  fitDayToTargets();
  boostFiber(state.meals, state.profile);
  boostProtein(state.meals, state.profile);
  render();
  const last = $("meals").lastElementChild; if(last) last.scrollIntoView({block:"center"});
}
const _ti={i:0}, _si={i:0};
function addTreatMeal(){ addRecipeMeal($("pSex").value==="female" ? "Sweet treat" : "Dessert", "sweet treat", _ti); }
function addSnackMeal(){ addRecipeMeal("Snack", "snack", _si); }

function redraftDay(){
  const P=readForm(); state.profile=P;
  if(!buildPools(P,1)){ uiAlert("Too many exclusions, loosen the allergies / diet."); return; }
  snapshotMeals();
  let Pd = P.banking ? Object.assign({}, P, dayTargets(P, state.dayIdx)) : P;
  const fresh = /^fresh/.test((state.week[state.dayIdx]||{}).prepBatch||"");
  if(P.prep) Pd = Object.assign({}, Pd, { prepBatchDays: prepBatchDaysOf(state.dayIdx).length, prepFresh: fresh });
  const saved2 = state.profile; state.profile = Pd;
  const day = buildOneDay(Pd, (seedCounter+=53)) || [];
  if(fresh) day.forEach(x=>{ x.fresh = true; if(x.cook){ delete x.cook.prepMethod; delete x.cook.makes; } });
  setMeals(day);
  state.profile = saved2;
  syncPrepBatch();
  render();
}
function clearDay(ok){
  if(!state.meals.length) return;
  if(ok!==true){ uiConfirm(`Clear ${state.week[state.dayIdx].name}'s meals?`, ()=>clearDay(true), null, "Clear day"); return; }
  snapshotMeals(); setMeals([]); render();
}
function duplicateClient(){
  const cur=$("clientSelect").value;
  const base=(readForm().name||cur||"Client").trim();
  uiPrompt("Name for the duplicate:", base+" (copy)", raw=>duplicateClientNamed((raw||"").trim()));
}
function duplicateClientNamed(name, ok){
  if(!name) return;
  const store=loadStore();
  if(store[name] && ok!==true){ uiConfirm(`"${name}" already exists. Overwrite it?`, ()=>duplicateClientNamed(name, true), null, "Overwrite"); return; }
  const P=readForm(); P.name=name; state.profile=P; $("pName").value=name;
  store[name]={ profile:P, week:state.week, dayIdx:state.dayIdx };
  if(saveStore(store)){ refreshClientSelect(name); clearDirty(); flash($("dupClientBtn"),"Duplicated ✓"); }
}
const TARGET_PRESETS = {
  "Female · fat loss · 1500": {tCal:1500,tPro:140,tCarb:120,tFat:50},
  "Female · fat loss · 1700": {tCal:1700,tPro:150,tCarb:150,tFat:55},
  "Female · maintain · 2000": {tCal:2000,tPro:150,tCarb:205,tFat:62},
  "Male · fat loss · 2000":   {tCal:2000,tPro:180,tCarb:170,tFat:60},
  "Male · fat loss · 2300":   {tCal:2300,tPro:190,tCarb:215,tFat:70},
  "Male · maintain · 2700":   {tCal:2700,tPro:200,tCarb:290,tFat:80},
  "Female · build muscle · 2200": {tCal:2200,tPro:140,tCarb:270,tFat:62},
  "Male · build muscle · 2800":   {tCal:2800,tPro:180,tCarb:345,tFat:78},
  "Male · build muscle · 3200":   {tCal:3200,tPro:190,tCarb:410,tFat:90},
};
function applyPreset(key){
  const p=TARGET_PRESETS[key]; if(!p) return;
  $("tCal").value=p.tCal; $("tPro").value=p.tPro; $("tCarb").value=p.tCarb; $("tFat").value=p.tFat;
  if(p.tCal>=2000 && $("pSex").value==="female" && /Male/.test(key)) {}
  if($("pGoal")) $("pGoal").value = /build muscle/.test(key) ? "gain" : /maintain/.test(key) ? "maintain" : "loss";
  updateMacroHint(); markDirty(); if(state.meals.length) renderScore();
  $("presetSel").value="";
}

function init(){
  renderAllergenChips(); showDeadWords();
  renderSupplementChips();
  renderScreenChips();
  updateScreenBanner();
  $("appDisclaimer").textContent = DISCLAIMER;
  refreshClientSelect("");
  offerLostClients();
  catchUpHistory();
  updateMacroHint();
  render();
  updateSaveMarker();
  window.addEventListener("beforeunload", e=>{ if(dirty && weekHasMeals()){ e.preventDefault(); e.returnValue=""; } });
  const prof=document.querySelector(".profile");
  if(prof) prof.addEventListener("input", e=>{ if(e.target.id!=="coachName") markDirty(); });
  document.addEventListener("keydown", e=>{
    const modalOpen = !$("pickerBackdrop").classList.contains("hidden") || !$("infoBackdrop").classList.contains("hidden") || !$("groceryBackdrop").classList.contains("hidden");
    if((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==="s"){ e.preventDefault(); saveCurrent(); return; }
    if((e.metaKey||e.ctrlKey) && e.key==="Enter"){ e.preventDefault(); generatePlan(); return; }
    if(modalOpen || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName||"")) return;
    if(e.key==="ArrowLeft"){ switchDay(state.dayIdx-1); }
    else if(e.key==="ArrowRight"){ switchDay(state.dayIdx+1); }
  });

  $("generateBtn").addEventListener("click", generatePlan);
  $("addMealBtn").addEventListener("click", ()=>{ state.meals.push({name:"Meal "+(state.meals.length+1), items:[]}); render(); });
  $("addSnackBtn").addEventListener("click", addSnackMeal);
  $("addTreatBtn").addEventListener("click", addTreatMeal);
  $("redraftDayBtn").addEventListener("click", redraftDay);
  $("clearDayBtn").addEventListener("click", clearDay);
  $("dupClientBtn").addEventListener("click", duplicateClient);
  $("presetSel").addEventListener("change", e=>applyPreset(e.target.value));
  $("fitBtn").addEventListener("click", ()=>{ if(state.meals.length){ snapshotMeals(); fitDayToTargets(); render(); } });
  $("undoBtn").addEventListener("click", undoMeals);
  $("copyBtn").addEventListener("click", ()=>{
    if(!state.meals.length){ uiAlert("Build a plan first."); return; }
    copyText(planAsText()).then(()=>flash($("copyBtn"),"Copied ✓"));
  });
  $("exportClientsBtn").addEventListener("click", exportClients);
  $("importClientsBtn").addEventListener("click", ()=>$("importFile").click());
  $("importFile").addEventListener("change", e=>{
    if(e.target.files && e.target.files[0]) importClientsFile(e.target.files[0]);
    e.target.value="";
  });
  $("pickerSearch").addEventListener("keydown", e=>{
    if(e.key!=="Enter") return;
    const first=$("pickerList").querySelector(".picker-item:not(.excluded)");
    if(first) first.click();
  });
  updateUndoBtn();
  $("exportBtn").addEventListener("click", buildPrint);
  $("saveClientBtn").addEventListener("click", saveCurrent);
  $("historyBtn").addEventListener("click", openHistory);
  $("retargetBtn").addEventListener("click", openRetarget);
  $("retargetClose").addEventListener("click", closeRetarget);
  $("rtPreview").addEventListener("click", previewRetarget);
  $("rtApply").addEventListener("click", applyRetarget);
  ["rtDelta","rtFrom","rtLock"].forEach(id => $(id).addEventListener("change", () => { _rt = null; $("rtApply").disabled = true; }));
  $("historyClose").addEventListener("click", closeHistory);
  $("historyBackdrop").addEventListener("click", e => { if(e.target === $("historyBackdrop")) closeHistory(); });
  $("deleteClientBtn").addEventListener("click", deleteClient);
  $("clientSelect").addEventListener("change", e=>loadClient(e.target.value));
  ["tCal","tPro","tCarb","tFat"].forEach(id=>$(id).addEventListener("input", ()=>{ updateMacroHint(); if(state.meals.length) renderScore(); }));
  $("genMacrosBtn").addEventListener("click", generateMacros);
  $("calcBtn").addEventListener("click", calcTargets);
  $("pBanking").addEventListener("change", ()=>{ state.profile.banking=$("pBanking").checked; $("pBankIntensity").style.display=$("pBanking").checked?"":"none"; if(state.meals.length) renderScore(); });
  $("pBankIntensity").style.display=$("pBanking").checked?"":"none";
  $("pPrep").addEventListener("change", syncPrepWraps);
  if($("pPrepCook")) $("pPrepCook").addEventListener("change", syncPrepWraps);
  syncPrepWraps();
  $("pBankIntensity").addEventListener("change", ()=>{ state.profile.bankIntensity=$("pBankIntensity").value; if(state.meals.length) renderScore(); });
  $("pSex").addEventListener("change", ()=>{ state.profile.sex=$("pSex").value; if(state.meals.length) renderScore(); });
  $("pAttest").addEventListener("change", ()=>{ state.profile.attest=$("pAttest").checked; });
  $("pNote").addEventListener("input", ()=>{ state.profile.note=$("pNote").value; });
  const coachInput=$("coachName"); coachInput.value=localStorage.getItem("ob_coach")||"";
  coachInput.addEventListener("input", ()=>localStorage.setItem("ob_coach", coachInput.value));
  const amzInput=$("amazonTag"); amzInput.value=DEFAULT_AMAZON_TAG;
  $("groceryBtn").addEventListener("click", openGrocery);
  $("groceryClose").addEventListener("click", closeGrocery);
  $("groceryBackdrop").addEventListener("click", e=>{ if(e.target===$("groceryBackdrop")) closeGrocery(); });
  $("groceryCopyBtn").addEventListener("click", ()=>copyText(groceryAsText()).then(()=>flash($("groceryCopyBtn"),"Copied ✓")));
  $("copyDayBtn").addEventListener("click", copyDayToWeek);
  $("pickerClose").addEventListener("click", closePicker);
  $("pickerBackdrop").addEventListener("click", e=>{ if(e.target===$("pickerBackdrop")) closePicker(); });
  $("pickerSearch").addEventListener("input", e=>renderPicker(e.target.value));
  $("infoClose").addEventListener("click", closeInfo);
  $("infoBackdrop").addEventListener("click", e=>{ if(e.target===$("infoBackdrop")) closeInfo(); });
  $("dialogOk").addEventListener("click", ()=>closeDialog(true));
  $("dialogCancel").addEventListener("click", ()=>closeDialog(false));
  $("dialogBackdrop").addEventListener("click", e=>{ if(e.target===$("dialogBackdrop")) closeDialog(false); });
  document.addEventListener("keydown", e=>{
    if($("dialogBackdrop").classList.contains("hidden")) return;
    if(e.key==="Escape"){ e.preventDefault(); e.stopPropagation(); closeDialog(false); }
    else if(e.key==="Enter"){ e.preventDefault(); e.stopPropagation(); closeDialog(true); }
  }, true);
  document.addEventListener("keydown", e=>{ if(e.key!=="Escape") return;
    closeSwapMenu();
    if(!$("pickerBackdrop").classList.contains("hidden")) closePicker();
    if(!$("infoBackdrop").classList.contains("hidden")) closeInfo();
    if(!$("groceryBackdrop").classList.contains("hidden")) closeGrocery();
  });
}
document.addEventListener("wheel", e => {
  const a = document.activeElement;
  if(a && a.tagName === "INPUT" && a.type === "number" && (a === e.target || a.contains(e.target))) a.blur();
}, { passive: true });
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", init); else init();
window.__obTest = { titleOK:titleHonest, deadWords, cookDayRunSheet, containersLine, autoBuildMeals, pnpFamily, autoTravel, planDiff, recFp, retargetWeek,
  FOODS, FOOD_BY_ID, TEMPLATES,
  bestPortion, shoppingAmount, properCase, planText, planSteps, seasonText, fitSteps, oilLine, listExtrasLine, tplKitchenOK, recipesByKind, mealProtFamilies, protFamily, suppULWarnings, detectGaps, suppFor, suppBrands, ulOvershoot, planFoodDays, suppLabel, suppDose, supplementOrderList, amazonProductUrl, buildPrepWeek, mealEatenCold, PREP_SCHEDULES, prepSchedule, prepOverFridge, mealStorage, foodStorageCat, tplKeep, tplBatchCost, mealPrepNote, prepPackHTML, prepBatchCount,
  buildOneDay, mealsTotals, maxServeG, PRODUCE_GRAMS, allowedFoods, exclusion, dayTargets, fitCalories,
  fitDayToTargets, refineMeals, leverFloor, isProteinPowder, role, animalFlags, defaultProfile, state,
  buildFromTemplate, tplBuildable, tplSlot, curTargets, render, boostFiber, boostProtein, fixProteinShortfall, rerollMeal,
  sanitizeMeals, balancePlate, balanceMealSizes, balanceProteinAcrossMeals, balanceFat, capDayRepeats, dishProtein,
  balanceProtein, balanceCarb, balanceMacro, fitMacros, settleDay, snapWholeUnits, itemCap, servingCeiling, quantizeG, carbsForCalories,
  leanFatTarget, tightCarbTarget, macroErrOfTotals, PRODUCE_GRAMS, unitGrams,
  weeklyGrocery, purchaseAmount, shoppingAmount, loggingCheckRows,
  plantVariety, plantOf, buildPrepWeek, dayLabel, dayWords, prepTitle, prepCookDaysText, mealPrepNote, groceryByCook, dbNamesToKitchen, kitchenName, fitAmounts, amtValue, fiberTypeCoverage, fiberRampNote, stepsMismatch, listExtras, dishTitle, recipeExtras, clientSwap, unitGrams, realKcalOf, carbsForCalories,
  detectGaps, autoEnableEssentialSupps,
  withProfile(P, fn){ const s=state.profile; state.profile=P; try{ return fn(); } finally{ state.profile=s; } },
};
})();
