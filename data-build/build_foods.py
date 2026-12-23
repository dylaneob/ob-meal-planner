#!/usr/bin/env python3
"""
OB Meal Planner, food database builder.

Reads the raw USDA FoodData Central "SR Legacy" CSV export and produces:
  app/data/foods.js   -> window.OB_FOODS  (curated foods, per-100g nutrients + portions)
  app/data/dri.js     -> window.OB_DRI    (daily reference targets, male/female)
  data-build/build_report.csv -> for human review of which USDA food got matched

Why this exists: the whole point of the tool is REAL numbers. Every food below is
matched to an actual USDA record. Nothing is invented. Run `python3 build_foods.py`
to regenerate after editing the WHITELIST.
"""

import csv, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw", "FoodData_Central_sr_legacy_food_csv_2018-04")
APP_DATA = os.path.normpath(os.path.join(HERE, "..", "app", "data"))
os.makedirs(APP_DATA, exist_ok=True)
csv.field_size_limit(min(sys.maxsize, 2**31 - 1))

NUTRIENTS = {
    "kcal":        (1008, [2048, 2047], "kcal"),
    "protein_g":   (1003, [], "g"),
    "fat_g":       (1004, [], "g"),
    "carb_g":      (1005, [], "g"),
    "fiber_g":     (1079, [2033], "g"),
    "sugar_g":     (2000, [1063], "g"),
    "satfat_g":    (1258, [], "g"),
    "mufa_g":      (1292, [], "g"),
    "pufa_g":      (1293, [], "g"),
    "transfat_g":  (1257, [], "g"),
    "cholesterol_mg": (1253, [], "mg"),
    "calcium_mg":   (1087, [], "mg"),
    "iron_mg":      (1089, [], "mg"),
    "magnesium_mg": (1090, [], "mg"),
    "phosphorus_mg":(1091, [], "mg"),
    "potassium_mg": (1092, [], "mg"),
    "sodium_mg":    (1093, [], "mg"),
    "zinc_mg":      (1095, [], "mg"),
    "copper_mg":    (1098, [], "mg"),
    "manganese_mg": (1101, [], "mg"),
    "selenium_ug":  (1103, [], "ug"),
    "iodine_ug":    (1100, [], "ug"),
    "vit_a_ug":     (1106, [], "ug"),
    "vit_c_mg":     (1162, [], "mg"),
    "vit_e_mg":     (1109, [], "mg"),
    "vit_d_ug":     (1114, [], "ug"),
    "vit_k_ug":     (1185, [], "ug"),
    "thiamin_mg":   (1165, [], "mg"),
    "riboflavin_mg":(1166, [], "mg"),
    "niacin_mg":    (1167, [], "mg"),
    "pantothenic_mg":(1170, [], "mg"),
    "vit_b6_mg":    (1175, [], "mg"),
    "folate_ug":    (1190, [1177], "ug"),
    "vit_b12_ug":   (1178, [], "ug"),
    "choline_mg":   (1180, [], "mg"),
    "histidine_g":    (1221, [], "g"),
    "isoleucine_g":   (1212, [], "g"),
    "leucine_g":      (1213, [], "g"),
    "lysine_g":       (1214, [], "g"),
    "methionine_g":   (1215, [], "g"),
    "cystine_g":      (1216, [], "g"),
    "phenylalanine_g":(1217, [], "g"),
    "tyrosine_g":     (1218, [], "g"),
    "threonine_g":    (1211, [], "g"),
    "tryptophan_g":   (1210, [], "g"),
    "valine_g":       (1219, [], "g"),
}
AA_KEYS = {"histidine_g","isoleucine_g","leucine_g","lysine_g","methionine_g","cystine_g",
           "phenylalanine_g","tyrosine_g","threonine_g","tryptophan_g","valine_g"}
FA = {
    "ala": (1404, 1270),
    "la":  (1316, 1269),
    "aa":  (1406, 1271),
    "epa": (1278, None),
    "dha": (1272, None),
    "dpa": (1280, None),
    "gla": (1321, None),
    "sda": (1276, None),
    "oleic": (1268, 1315),
}
VIT_D_IU = 1110

WANTED_IDS = set()
for prim, fbs, _ in NUTRIENTS.values():
    WANTED_IDS.add(prim); WANTED_IDS.update(fbs)
for prim, fb in FA.values():
    WANTED_IDS.add(prim)
    if fb: WANTED_IDS.add(fb)
WANTED_IDS.add(VIT_D_IU)
WANTED_IDS = {str(i) for i in WANTED_IDS}

WHITELIST = [
    {"name":"Chicken breast, cooked","cat":"Protein","q":["chicken","breast","meat only","roasted"],"not":["skin","fried","stewing","canned","with"],"drop_portions":["1 unit (yield from 1 lb ready-to-cook chicken)"]},
    {"name":"Chicken breast, raw","cat":"Protein","q":["chicken","breast","skinless","boneless","meat only","raw"],"not":["added solution","turkey","quail","duck","pheasant"]},
    {"name":"Chicken thigh, cooked","cat":"Protein","q":["chicken","thigh","meat only","roasted"],"not":["skin","fried"]},
    {"name":"Chicken, ground, cooked","cat":"Protein","q":["chicken","ground","crumbles","cooked"]},
    {"name":"Turkey breast, roasted","cat":"Protein","q":["turkey","breast","meat only","roasted"],"not":["skin","prepackaged","sliced"]},
    {"name":"Turkey, ground 93/7, cooked","cat":"Protein","form":"cooked","fdc":"172851","q":["turkey","ground","93%"]},
    {"name":"Turkey, ground 93/7, raw","cat":"Protein","form":"raw","fdc":"172850","q":["turkey","ground","93%","raw"]},
    {"name":"Beef, ground 93/7, cooked","cat":"Protein","q":["beef","ground","93%","crumbles","cooked"]},
    {"name":"Beef sirloin, lean, grilled","cat":"Protein","q":["beef","top sirloin","separable lean only","grilled"]},
    {"name":"Ribeye steak, cooked","cat":"Protein","q":["rib eye","separable lean and fat","all grades","broiled"],"not":["raw","roast"],"drop_portions":["1 steak (yield from 295 g raw meat)"]},
    {"name":"Breakfast sausage patty, turkey & pork","cat":"Protein","q":["sausage","turkey and pork","patty","cooked"],"drop_portions":["1 oz cooked, yield"]},
    {"name":"Beef tenderloin, lean, roasted","cat":"Protein","q":["beef","tenderloin","separable lean only","roasted"]},
    {"name":"Beef, top round, lean, cooked","cat":"Protein","q":["beef","round","top round","separable lean only","roasted"]},
    {"name":"Pork tenderloin, lean, roasted","cat":"Protein","q":["pork","tenderloin","separable lean only","roasted"],"drop_portions":["1 piece, cooked, excluding refuse (yield from 1 "]},
    {"name":"Pork, ground, cooked","cat":"Protein","q":["pork","ground","cooked"]},
    {"name":"Pork chop, lean, cooked","cat":"Protein","q":["pork","loin","center","chops","separable lean only","cooked"]},
    {"name":"Bacon, cooked","cat":"Protein","q":["pork","bacon","cooked"],"not":["canadian","turkey","meatless"]},
    {"name":"Ham, extra lean","cat":"Protein","q":["ham"],"fdc":173881},
    {"name":"Bison, ground, cooked","cat":"Protein","q":["bison","ground","cooked"]},
    {"name":"Lamb, ground, cooked","cat":"Protein","q":["lamb","ground","cooked","broiled"],"drop_portions":["1 unit, cooked (yield from 1 lb raw meat)"]},
    {"name":"Venison, ground, cooked","cat":"Protein","q":["game meat","deer","ground","cooked"]},
    {"name":"Tempeh","cat":"Protein","q":["tempeh"],"not":["cooked"],"set":{"fiber_g":7.1}},
    {"name":"Edamame, cooked","cat":"Protein","form":"cooked","q":["edamame","frozen","prepared"]},
    {"name":"Vital wheat gluten (dry flour)","cat":"Protein","form":"dry","q":["vital wheat gluten"],
     "portions":[{"label":"1/4 cup","grams":30},{"label":"1 tbsp","grams":9}]},

    {"name":"Salmon, Atlantic farmed, cooked","cat":"Seafood","q":["salmon","atlantic","farmed","cooked","dry heat"]},
    {"name":"Salmon, Atlantic wild, cooked","cat":"Seafood","q":["salmon","atlantic","wild","cooked","dry heat"]},
    {"name":"Salmon, sockeye, cooked","cat":"Seafood","q":["salmon","sockeye","cooked","dry heat"]},
    {"name":"Salmon, pink, canned","cat":"Seafood","q":["salmon","pink","canned"],"not":["smoked"]},
    {"name":"Smoked salmon","cat":"Seafood","form":"","fdc":"173687","q":["salmon","chinook","smoked"]},
    {"name":"Tuna, light, canned in water","cat":"Seafood","q":["tuna","light","canned in water","drained"]},
    {"name":"Tuna, yellowfin, cooked","cat":"Seafood","q":["tuna","yellowfin","cooked","dry heat"]},
    {"name":"Sardines, canned in oil","cat":"Seafood","q":["sardine","canned in oil","drained"]},
    {"name":"Mackerel, Atlantic, cooked","cat":"Seafood","q":["mackerel","atlantic","cooked","dry heat"]},
    {"name":"Shrimp, cooked","cat":"Seafood","q":["shrimp","cooked"],"not":["breaded","imitation","canned"]},
    {"name":"Cod, Atlantic, cooked","cat":"Seafood","q":["cod","atlantic","cooked","dry heat"]},
    {"name":"Tilapia, cooked","cat":"Seafood","q":["tilapia","cooked","dry heat"]},
    {"name":"Trout, rainbow, farmed, cooked","cat":"Seafood","q":["trout","rainbow","farmed","cooked","dry heat"]},
    {"name":"Halibut, cooked","cat":"Seafood","q":["halibut","atlantic","pacific","cooked","dry heat"]},
    {"name":"Scallops, cooked","cat":"Seafood","q":["mollusks","scallop","cooked"],"not":["breaded","imitation","squash"]},
    {"name":"Oysters, cooked","cat":"Seafood","q":["oyster","eastern","cooked","moist heat"],"not":["canned","breaded"]},
    {"name":"Crab, Alaska king, cooked","cat":"Seafood","q":["crab","alaska king","cooked","moist heat"]},
    {"name":"Mussels, cooked","cat":"Seafood","q":["mussel","blue","cooked","moist heat"]},

    {"name":"Egg, whole, cooked","cat":"Eggs & Dairy","q":["egg","whole","cooked","hard-boiled"]},
    {"name":"Egg, whole, raw","cat":"Eggs & Dairy","q":["egg","whole","raw","fresh"]},
    {"name":"Egg white, raw","cat":"Eggs & Dairy","q":["egg","white","raw","fresh"]},
    {"name":"Greek yogurt, plain, nonfat","cat":"Eggs & Dairy","q":["yogurt","greek","plain","nonfat"],"fdc":170894,
     "add_portions":[{"label":"1 cup","grams":227}]},
    {"name":"Greek yogurt, plain, whole","cat":"Eggs & Dairy","q":["yogurt","greek","plain","whole milk"]},
    {"name":"Yogurt, plain, low fat","cat":"Eggs & Dairy","q":["yogurt","plain","low fat"]},
    {"name":"Cottage cheese, 2% lowfat","cat":"Eggs & Dairy","q":["cheese","cottage","lowfat","2%"],"not":["no sodium"]},
    {"name":"Cottage cheese, nonfat","cat":"Eggs & Dairy","q":["cheese","cottage","nonfat","uncreamed"]},
    {"name":"Milk, nonfat / skim","cat":"Eggs & Dairy","q":["milk","nonfat","fluid"],"not":["chocolate","dry","evaporated"]},
    {"name":"Milk, 2% reduced fat","cat":"Eggs & Dairy","q":["milk","reduced fat","2%","fluid"],"not":["chocolate"]},
    {"name":"Milk, whole","cat":"Eggs & Dairy","q":["milk","whole","3.25%"],"not":["chocolate"]},
    {"name":"Cheddar cheese","cat":"Eggs & Dairy","q":["cheese","cheddar"],"fdc":173414},
    {"name":"Mozzarella, part skim","cat":"Eggs & Dairy","q":["cheese","mozzarella","part-skim"],"not":["low-moisture, part-skim"]},
    {"name":"Parmesan, grated","cat":"Eggs & Dairy","q":["cheese","parmesan","grated"],"not":["reduced fat"]},
    {"name":"Feta cheese","cat":"Eggs & Dairy","q":["cheese","feta"]},
    {"name":"Butter, salted","cat":"Eggs & Dairy","q":["butter","salted"],"not":["whipped","light","unsalted"]},
    {"name":"Cream cheese","cat":"Eggs & Dairy","q":["cheese","cream"],"not":["fat free","low fat"]},

    {"name":"Oats, dry (raw)","cat":"Grains & Starches","q":["oats","regular and quick","dry"],"not":["cooked","instant"]},
    {"name":"Oats, cooked (in water)","cat":"Grains & Starches","q":["oats"],"fdc":173905},
    {"name":"White rice, cooked","cat":"Grains & Starches","q":["rice","white","long-grain","regular","cooked"],"not":["instant","parboiled"]},
    {"name":"Brown rice, cooked","cat":"Grains & Starches","q":["rice","brown","long-grain","cooked"]},
    {"name":"Quinoa, cooked","cat":"Grains & Starches","q":["quinoa","cooked"]},
    {"name":"Pasta, cooked","cat":"Grains & Starches","q":["pasta","cooked","enriched"],"not":["whole","spinach","corn","protein","gluten","homemade","egg","vegetable"]},
    {"name":"Whole wheat pasta, cooked","cat":"Grains & Starches","q":["pasta","whole-wheat","cooked"]},
    {"name":"Whole wheat bread","cat":"Grains & Starches","q":["bread","whole-wheat","commercially"],"not":["toasted"]},
    {"name":"White bread","cat":"Grains & Starches","q":["bread","white","commercially"],"not":["toasted"],"set":{"sodium_mg":490},
     "usda":"Bread, white, commercially prepared (USDA FDC 172818; sodium from the regular loaf, 174924)"},
    {"name":"Flour tortilla","cat":"Grains & Starches","q":["tortillas","flour"],"not":["whole"]},
    {"name":"Corn tortilla","cat":"Grains & Starches","q":["tortillas","corn"],"not":["fried"]},
    {"name":"Sourdough / French bread","cat":"Grains & Starches","q":["bread","french","vienna","includes sourdough"],"not":["toasted","whole wheat"],
     "portions":[{"label":"1 slice (sandwich loaf)","grams":43},{"label":"1 oz","grams":28.4}]},
    {"name":"Grits, cooked","cat":"Grains & Starches","q":["grits","white","cooked with water","without salt"],"not":["instant","yellow"]},
    {"name":"Arepa (cornmeal bread)","cat":"Grains & Starches","q":["arepa"]},
    {"name":"Potato, baked, flesh","cat":"Grains & Starches","q":["potatoes","baked","flesh"],"not":["skin"]},
    {"name":"Sweet potato, baked","cat":"Grains & Starches","q":["sweet potato","cooked","baked","in skin"],"not":["without skin"]},
    {"name":"Cassava (yuca), raw","cat":"Grains & Starches","form":"raw","fdc":"169985","q":["cassava","raw"]},
    {"name":"Cream of rice, dry","cat":"Grains & Starches","form":"dry","fdc":"173900","q":["cream of rice","dry"],
     "drop_portions":["0.25 cup (1 NLEA serving)"],"add_portions":[{"label":"1 cup","grams":180},{"label":"1 tbsp","grams":11}]},
    {"name":"Sweet potato, raw","cat":"Grains & Starches","form":"raw","fdc":"168482","q":["sweet potato","raw","unprepared"]},
    {"name":"Whole wheat pasta, dry","cat":"Grains & Starches","form":"dry","fdc":"169738","q":["pasta","whole-wheat","dry"]},
    {"name":"Bagel, plain","cat":"Grains & Starches","q":["bagels","plain"],"not":["toasted"]},
    {"name":"Couscous, cooked","cat":"Grains & Starches","q":["couscous","cooked"],"drop_portions":["1 cup, dry, yields","1 oz, dry, yields"]},
    {"name":"Rice cake, brown rice","cat":"Grains & Starches","q":["rice cakes","brown rice","plain"]},
    {"name":"English muffin","cat":"Grains & Starches","q":["english muffins","plain"],"not":["toasted"]},
    {"name":"Barley, cooked","cat":"Grains & Starches","q":["barley","pearled","cooked"]},
    {"name":"Popcorn, air-popped","cat":"Grains & Starches","q":["popcorn","air-popped"]},

    {"name":"Black beans, cooked","cat":"Legumes","q":["beans","black","mature seeds","cooked","boiled"],"not":["canned"]},
    {"name":"Chickpeas, cooked","cat":"Legumes","q":["chickpeas","mature seeds","cooked"],"not":["canned"]},
    {"name":"Lentils, cooked","cat":"Legumes","q":["lentils","mature seeds","cooked","boiled"],"not":["sprouted"]},
    {"name":"Kidney beans, cooked","cat":"Legumes","q":["beans","kidney","red","mature seeds","cooked"],"not":["canned"]},
    {"name":"Pinto beans, cooked","cat":"Legumes","q":["beans","pinto","mature seeds","cooked"],"not":["canned"]},
    {"name":"Navy beans, cooked","cat":"Legumes","q":["beans","navy","mature seeds","cooked"],"not":["canned"]},
    {"name":"Soybeans, cooked","cat":"Legumes","q":["soybeans","mature seeds","cooked"],"not":["green","sprouted"]},
    {"name":"Green peas, cooked","cat":"Legumes","q":["peas","green","cooked","boiled"],"not":["canned","split"]},
    {"name":"Hummus","cat":"Legumes","q":["hummus","commercial"]},
    {"name":"Refried beans, canned","cat":"Legumes","q":["refried beans","canned","traditional"]},

    {"name":"Broccoli, cooked","cat":"Vegetables","q":["broccoli","cooked","boiled"],"not":["chinese","raab","leaves"]},
    {"name":"Broccoli, raw","cat":"Vegetables","q":["broccoli","raw"]},
    {"name":"Broccoli florets, frozen","cat":"Vegetables","q":["broccoli","frozen","chopped","unprepared"],"fdc":169968},
    {"name":"Spinach, raw","cat":"Vegetables","q":["spinach","raw"]},
    {"name":"Spinach, cooked","cat":"Vegetables","q":["spinach","cooked","boiled"],"not":["canned"]},
    {"name":"Kale, cooked","cat":"Vegetables","q":["kale","cooked","boiled"]},
    {"name":"Asparagus, cooked","cat":"Vegetables","q":["asparagus","cooked","boiled"]},
    {"name":"Green beans, cooked","cat":"Vegetables","q":["beans","snap","green","cooked","boiled"],"not":["canned"]},
    {"name":"Carrots, cooked","cat":"Vegetables","q":["carrots","cooked","boiled","drained"],"not":["canned","frozen","raw"]},
    {"name":"Bell pepper, cooked","cat":"Vegetables","q":["peppers","sweet","red","cooked","boiled"],"not":["canned","frozen","sauce","green","hot"]},
    {"name":"Brussels sprouts, cooked","cat":"Vegetables","q":["brussels sprouts","cooked","boiled"]},
    {"name":"Cauliflower, cooked","cat":"Vegetables","q":["cauliflower","cooked","boiled"]},
    {"name":"Cauliflower, raw","cat":"Vegetables","form":"raw","fdc":"169986","q":["cauliflower","raw"],
     "drop_portions":["1 cup chopped (1/2\" pieces)"],"add_portions":[{"label":"1 cup chopped","grams":107}]},
    {"name":"Carrots, raw","cat":"Vegetables","q":["carrots","raw"]},
    {"name":"Bell pepper, red, raw","cat":"Vegetables","q":["peppers","sweet","red","raw"]},
    {"name":"Cucumber, raw","cat":"Vegetables","q":["cucumber","with peel","raw"]},
    {"name":"Tomato, raw","cat":"Vegetables","q":["tomatoes","red","ripe","raw","year round"]},
    {"name":"Zucchini, cooked","cat":"Vegetables","q":["squash","summer","zucchini","cooked","boiled"]},
    {"name":"Nopales, cooked","cat":"Vegetables","form":"cooked","fdc":"169388","q":["nopales","cooked","without salt"]},
    {"name":"Chayote, cooked","cat":"Vegetables","form":"cooked","fdc":"170403","q":["chayote","cooked","without salt"]},
    {"name":"Zucchini, raw","cat":"Vegetables","form":"raw","fdc":"169291","q":["squash","summer","zucchini","raw"]},
    {"name":"Mushrooms, cooked","cat":"Vegetables","q":["mushrooms","white","cooked","boiled"]},
    {"name":"Onion, raw","cat":"Vegetables","q":["onions","raw"],"not":["spring","welsh","young"]},
    {"name":"Romaine lettuce","cat":"Vegetables","q":["lettuce","cos or romaine","raw"]},
    {"name":"Cabbage, cooked","cat":"Vegetables","q":["cabbage","cooked","boiled"],"not":["red","savoy","chinese"]},
    {"name":"Sweet corn, cooked","cat":"Vegetables","q":["corn","sweet","yellow","cooked","boiled"],"not":["canned"]},
    {"name":"Beets, cooked","cat":"Vegetables","q":["beets","cooked","boiled"],"not":["canned","greens"]},
    {"name":"Butternut squash, baked","cat":"Vegetables","q":["squash","winter","butternut","cooked","baked"]},
    {"name":"Eggplant, cooked","cat":"Vegetables","q":["eggplant","cooked","boiled"]},
    {"name":"Celery, raw","cat":"Vegetables","q":["celery","raw"]},

    {"name":"Banana, raw","cat":"Fruits","q":["bananas","raw"]},
    {"name":"Apple, raw, with skin","cat":"Fruits","q":["apples","raw","with skin"]},
    {"name":"Blueberries, raw","cat":"Fruits","q":["blueberries","raw"],"not":["wild"]},
    {"name":"Strawberries, raw","cat":"Fruits","q":["strawberries","raw"]},
    {"name":"Raspberries, raw","cat":"Fruits","q":["raspberries","raw"]},
    {"name":"Orange, raw","cat":"Fruits","q":["oranges","raw","all commercial"]},
    {"name":"Grapes, raw","cat":"Fruits","q":["grapes","red or green","raw"]},
    {"name":"Watermelon, raw","cat":"Fruits","q":["watermelon","raw"],"drop_portions":["1 cup, balls","10 watermelon balls"]},
    {"name":"Pineapple, raw","cat":"Fruits","q":["pineapple","raw"]},
    {"name":"Mango, raw","cat":"Fruits","q":["mangos","raw"]},
    {"name":"Avocado, raw","cat":"Fruits","q":["avocados","raw","california"]},
    {"name":"Kiwifruit, raw","cat":"Fruits","q":["kiwifruit","green","raw"]},
    {"name":"Papaya, raw","cat":"Fruits","fdc":"169926","q":["papayas","raw"],"drop_portions":["1 fruit, small"]},
    {"name":"Pear, raw","cat":"Fruits","q":["pears","raw"]},
    {"name":"Peach, raw","cat":"Fruits","q":["peaches","raw"]},
    {"name":"Grapefruit, raw","cat":"Fruits","q":["grapefruit","raw","pink and red"]},
    {"name":"Cherries, sweet, raw","cat":"Fruits","q":["cherries","sweet","raw"],"drop_portions":["1 cup, with pits, yields"]},
    {"name":"Raisins","cat":"Fruits","q":["raisins","seedless"],"not":["golden"]},

    {"name":"Almonds","cat":"Nuts & Seeds","q":["nuts","almonds"],"not":["roasted","oil","salt","blanched","butter","milk","honey"]},
    {"name":"Walnuts","cat":"Nuts & Seeds","q":["nuts","walnuts","english"],"drop_portions":["1 cup, in shell, edible yield (7 nuts)"]},
    {"name":"Brazil nuts","cat":"Nuts & Seeds","q":["nuts","brazilnuts","dried","unblanched"]},
    {"name":"Peanut butter, smooth","cat":"Nuts & Seeds","q":["peanut butter","smooth"],"not":["reduced fat","low sodium"]},
    {"name":"Peanuts, dry-roasted","cat":"Nuts & Seeds","q":["peanuts","all types","dry","roasted","without salt"]},
    {"name":"Almond butter","cat":"Nuts & Seeds","q":["almond butter","plain"],"not":["honey"]},
    {"name":"Cashews, raw","cat":"Nuts & Seeds","q":["nuts","cashew","raw"]},
    {"name":"Pistachios, raw","cat":"Nuts & Seeds","q":["nuts","pistachio","raw"]},
    {"name":"Chia seeds","cat":"Nuts & Seeds","q":["seeds","chia"],
     "add_portions":[{"label":"1 tbsp","grams":12}]},
    {"name":"Flaxseed","cat":"Nuts & Seeds","q":["seeds","flaxseed"]},
    {"name":"Pumpkin seeds","cat":"Nuts & Seeds","q":["seeds","pumpkin","kernels"],"not":["roasted","salt"]},
    {"name":"Sunflower seeds","cat":"Nuts & Seeds","q":["seeds","sunflower seed kernels","dried"],"drop_portions":["1 cup, with hulls, edible yield"]},
    {"name":"Hemp seeds","cat":"Nuts & Seeds","q":["seeds","hemp seed","hulled"]},
    {"name":"Pecans","cat":"Nuts & Seeds","q":["nuts","pecans"],"not":["oil","salt"]},
    {"name":"Macadamia nuts","cat":"Nuts & Seeds","q":["nuts","macadamia","raw"]},
    {"name":"Tahini (sesame butter)","cat":"Nuts & Seeds","q":["seeds","sesame butter","tahini"]},
    {"name":"Pine nuts","cat":"Nuts & Seeds","q":["nuts","pine nuts","dried"]},
    {"name":"Hazelnuts","cat":"Nuts & Seeds","q":["nuts","hazelnuts","filberts"],"not":["roasted","blanched"]},

    {"name":"Chicken drumstick, cooked","cat":"Protein","q":["chicken","drumstick","meat only","roasted"],"not":["skin","fried"]},
    {"name":"Turkey thigh, roasted","cat":"Protein","q":["turkey","thigh","meat only","roasted"],"not":["skin"]},
    {"name":"Duck, lean, cooked","cat":"Protein","q":["duck","domesticated","meat only","roasted"],"not":["skin"],"drop_portions":["1 unit (yield from 1 lb ready-to-cook duck)"]},
    {"name":"Lamb loin chop, lean, cooked","cat":"Protein","q":["lamb","loin","separable lean only","cooked","broiled"],"drop_portions":["1 chop, excluding refuse (yield from 1 raw chop,"]},
    {"name":"Falafel","cat":"Protein","q":["falafel"]},
    {"name":"Haddock, cooked","cat":"Seafood","q":["fish","haddock","cooked","dry heat"]},
    {"name":"Pollock, cooked","cat":"Seafood","q":["fish","pollock","atlantic","cooked","dry heat"]},
    {"name":"Snapper, cooked","cat":"Seafood","q":["fish","snapper","mixed species","cooked","dry heat"]},
    {"name":"Split peas, cooked","cat":"Legumes","q":["peas","split","mature seeds","cooked","boiled"],"not":["canned"]},
    {"name":"White beans, cooked","cat":"Legumes","q":["beans","white","mature seeds","cooked","boiled"],"not":["canned"]},
    {"name":"Lima beans, cooked","cat":"Legumes","q":["lima beans","large","mature seeds","cooked","boiled"],"not":["canned"]},
    {"name":"Black-eyed peas, cooked","cat":"Legumes","q":["cowpeas","common","mature seeds","cooked","boiled"],"not":["canned","leafy"]},
    {"name":"Bulgur, cooked","cat":"Grains & Starches","q":["bulgur","cooked"]},
    {"name":"Wild rice, cooked","cat":"Grains & Starches","q":["wild rice","cooked"]},
    {"name":"Buckwheat groats, cooked","cat":"Grains & Starches","q":["buckwheat groats","roasted","cooked"]},
    {"name":"Buckwheat, dry (groats or flakes)","cat":"Grains & Starches","form":"dry","q":["buckwheat groats","roasted","dry"]},
    {"name":"Millet, cooked","cat":"Grains & Starches","q":["millet","cooked"]},
    {"name":"Gelatin, unflavored, dry","cat":"Protein","form":"dry","fdc":"169599","q":["gelatins","dry powder","unsweetened"]},
    {"name":"Pita bread","cat":"Grains & Starches","q":["bread","pita","white"]},
    {"name":"Rye bread","cat":"Grains & Starches","q":["bread","rye"],"not":["pumpernickel","toasted"]},
    {"name":"Bok choy, cooked","cat":"Vegetables","q":["cabbage","chinese","pak-choi","cooked","boiled"]},
    {"name":"Snap peas, cooked","cat":"Vegetables","q":["peas","edible-podded","cooked","boiled"],"not":["canned"]},
    {"name":"Artichoke, cooked","cat":"Vegetables","q":["artichokes","globe or french","cooked","boiled"],"not":["marinated"]},
    {"name":"Collard greens, cooked","cat":"Vegetables","q":["collards","cooked","boiled"],"not":["canned"]},
    {"name":"Swiss chard, cooked","cat":"Vegetables","q":["chard","swiss","cooked","boiled"]},
    {"name":"Arugula, raw","cat":"Vegetables","q":["arugula","raw"]},
    {"name":"Okra, cooked","cat":"Vegetables","q":["okra","cooked","boiled"],"not":["canned"]},
    {"name":"Leeks, cooked","cat":"Vegetables","q":["leeks","bulb and lower leaf","cooked","boiled"]},
    {"name":"Spaghetti squash, cooked","cat":"Vegetables","q":["squash","winter","spaghetti","cooked","boiled"]},
    {"name":"Cantaloupe, raw","cat":"Fruits","q":["melons","cantaloupe","raw"]},
    {"name":"Blackberries, raw","cat":"Fruits","q":["blackberries","raw"]},
    {"name":"Plums, raw","cat":"Fruits","q":["plums","raw"]},
    {"name":"Apricots, raw","cat":"Fruits","q":["apricots","raw"]},
    {"name":"Pomegranate, raw","cat":"Fruits","q":["pomegranate","raw"]},
    {"name":"Figs, raw","cat":"Fruits","q":["figs","raw"]},
    {"name":"Ricotta cheese, part skim","cat":"Eggs & Dairy","q":["cheese","ricotta","part skim"]},
    {"name":"Swiss cheese","cat":"Eggs & Dairy","q":["cheese","swiss"],"not":["low fat","low sodium"]},
    {"name":"Goat cheese, soft","cat":"Eggs & Dairy","q":["cheese","goat","soft type"]},
    {"name":"Provolone cheese","cat":"Eggs & Dairy","q":["cheese","provolone"],"not":["reduced fat"]},
    {"name":"Olives, ripe","cat":"Condiments & Misc","q":["olives","ripe","canned"]},

    {"name":"Olive oil","cat":"Fats & Oils","q":["oil","olive","salad or cooking"]},
    {"name":"Avocado oil","cat":"Fats & Oils","q":["oil","avocado"]},
    {"name":"Coconut oil","cat":"Fats & Oils","q":["oil","coconut"]},
    {"name":"Canola oil","cat":"Fats & Oils","q":["oil","canola"]},
    {"name":"Flaxseed oil","cat":"Fats & Oils","q":["oil","flaxseed","cold pressed"]},
    {"name":"Sesame oil","cat":"Fats & Oils","q":["oil","sesame","salad or cooking"]},
    {"name":"Mayonnaise","cat":"Fats & Oils","q":["dressing","mayonnaise","regular"],"not":["low","light","fat free","fat-free","imitation","type","reduced"]},

    {"name":"Honey","cat":"Condiments & Misc","q":["honey"]},
    {"name":"Maple syrup","cat":"Condiments & Misc","q":["syrups","maple"]},
    {"name":"Sugar, granulated","cat":"Condiments & Misc","fdc":"169655","q":["sugars","granulated"]},
    {"name":"Tomato paste","cat":"Condiments & Misc","fdc":"170459","q":["tomato products","canned","paste","without salt"]},
    {"name":"Soy sauce","cat":"Condiments & Misc","q":["soy sauce","made from soy and wheat"]},
    {"name":"Yellow mustard","cat":"Condiments & Misc","q":["mustard","prepared","yellow"]},
    {"name":"Ketchup","cat":"Condiments & Misc","q":["catsup"]},
    {"name":"Salsa","cat":"Condiments & Misc","q":["salsa","ready-to-serve"]},
    {"name":"Sriracha / hot sauce","cat":"Condiments & Misc","q":["sauce","hot chile","sriracha"]},
    {"name":"Marinara sauce","cat":"Condiments & Misc","q":["sauce","spaghetti/marinara","ready-to-serve"]},
    {"name":"Dark chocolate 70-85%","cat":"Condiments & Misc","q":["chocolate","dark","70-85%"]},
    {"name":"Coffee, brewed","cat":"Condiments & Misc","q":["coffee","brewed","prepared with tap water"],"not":["espresso","decaffeinated"]},
    {"name":"Almond milk, unsweetened","cat":"Condiments & Misc","q":["almond milk","unsweetened"]},
    {"name":"Cocoa powder, unsweetened","cat":"Condiments & Misc","q":["cocoa","dry powder","unsweetened"]},
    {"name":"Beef, ground 93/7, raw","cat":"Protein","form":"raw","fdc":173110,"q":["beef","ground","93%"]},
    {"name":"Beef, top round, raw","cat":"Protein","form":"raw","fdc":171760,"q":["beef","top round","raw"]},
    {"name":"Salmon, Atlantic farmed, raw","cat":"Seafood","form":"raw","fdc":175167,"q":["salmon","atlantic","farmed","raw"]},
    {"name":"Shrimp, raw","cat":"Seafood","form":"raw","fdc":175179,"q":["shrimp","raw"]},
    {"name":"Tilapia, raw","cat":"Seafood","form":"raw","fdc":175176,"q":["tilapia","raw"]},
    {"name":"Potato, raw","cat":"Grains & Starches","form":"raw","fdc":170026,"q":["potatoes","flesh and skin","raw"],
     "drop_portions":["0.5 cup, diced",'1 Potato large (3" to 4-1/4" dia)','1 Potato medium (2-1/4" to 3-1/4" dia)','1 Potato small (1-3/4" to 2-1/2" dia)'],
     "add_portions":[{"label":"1 small potato","grams":170},{"label":"1 medium potato","grams":213},{"label":"1 large potato","grams":369}]},
    {"name":"Hamburger bun","cat":"Grains & Starches","fdc":172796,"q":["rolls","hamburger"],"drop_portions":["1 oz","1 roll 1 serving"],
     "add_portions":[{"label":"1 bun","grams":44}]},
    {"name":"Whole wheat hamburger bun","cat":"Grains & Starches","fdc":174090,"q":["rolls","hamburger","whole wheat"],
     "drop_portions":["1 roll"],"add_portions":[{"label":"1 bun","grams":56}]},
    {"name":"Naan","cat":"Grains & Starches","fdc":171845,"q":["naan"],"add_portions":[{"label":"1 mini naan","grams":50}]},
    {"name":"Greek yogurt, plain, 2% (lowfat)","cat":"Eggs & Dairy","fdc":170903,"q":["yogurt","greek","plain","lowfat"]},
    {"name":"Rice noodles, cooked","cat":"Grains & Starches","fdc":168914,"q":["rice noodles","cooked"]},
    {"name":"Pita bread, whole wheat","cat":"Grains & Starches","fdc":174916,"q":["bread","pita","whole-wheat"]},
]

RECIPES = [
  {"name":"Mango egg-white smoothie", "kind":"snack",
   "steps":["Add the almond milk to the blender FIRST so the blades have liquid to catch. This is the whole trick to a frozen smoothie blending without stalling.","Add the egg whites and Greek yogurt next, then the pitted dates, and the frozen mango last so its weight pushes everything down.","Blend 60 to 90 seconds until completely smooth. If it stalls, add almond milk a splash at a time, never more than a splash, or you will thin it out.","Use PASTEURIZED carton egg whites, not whites cracked from shell eggs. Carton whites are heat-treated and safe to drink without cooking.","Drink it cold. If you want it thicker, freeze the yogurt in an ice cube tray the night before and blend those in instead of loose yogurt."],
   "ing":[("Mango, raw",420),("Egg white, raw",454),("Greek yogurt, plain, nonfat",170),("Medjool dates",90),("Almond milk, unsweetened",240)]},
  {"name":"Mango egg-white smoothie, high-protein", "kind":"snack",
   "steps":["Same build as the standard version: almond milk first, then egg whites and Greek yogurt, then the dates, frozen mango last.","Add the whey LAST and blend on low for the final 15 seconds. Whipping whey at high speed the whole time foams it up and makes the smoothie airy instead of thick.","Blend 60 to 90 seconds total until smooth.","Use PASTEURIZED carton egg whites, not whites cracked from shell eggs.","The dates are cut roughly in half here and the whey carries the sweetness, so it tastes about the same but leaves you more carbs for rice and tortillas later in the day."],
   "ing":[("Mango, raw",350),("Egg white, raw",454),("Greek yogurt, plain, nonfat",170),("Medjool dates",45),("Whey protein powder",30),("Almond milk, unsweetened",240)]},

  {"name":"Chocolate PB protein yogurt", "kind":"sweet treat",
   "steps":["Add the Greek yogurt, peanut butter, cocoa and honey to a bowl.","Stir hard for 30 seconds until smooth and pudding-like.","Eat as-is, or chill 10 minutes for a thicker set."],
   "ing":[("Greek yogurt, plain, nonfat",170),("Peanut butter, smooth",16),("Cocoa powder, unsweetened",5),("Honey",7)]},
  {"name":"Greek yogurt berry bark", "kind":"sweet treat",
   "steps":["Fold the berries through the yogurt.","Spread thin (about 1cm) on a parchment-lined tray.","Scatter the chopped dark chocolate over the top.","Freeze 2-3 hours until solid, then break into shards. Keep frozen."],
   "ing":[("Greek yogurt, plain, nonfat",170),("Blueberries, raw",40),("Strawberries, raw",40),("Dark chocolate 70-85%",10)]},
  {"name":"Blueberry maple chia pudding", "kind":"sweet treat", "id":"recipe_high-protein_chia_pudding",
   "steps":["Whisk the chia, almond milk and maple syrup together well.","Wait 5 minutes, then whisk again to break up any clumps.","Cover and chill 4 hours or overnight.","Stir and top with the blueberries before eating."],
   "ing":[("Chia seeds",25),("Almond milk, unsweetened",150),("Blueberries, raw",45),("Maple syrup",7)]},
  {"name":"Berry protein fluff", "kind":"sweet treat",
   "steps":["Use frozen raspberries for the best texture.","Add the raspberries, protein powder and almond milk to a blender.","Blend, scraping down, then whip 3-4 minutes until light and fluffy.","Eat right away while airy."],
   "ing":[("Whey protein powder",30),("Raspberries, raw",80),("Almond milk, unsweetened",60)]},
  {"name":"Cottage cheese cheesecake bowl", "kind":"sweet treat",
   "steps":["Blend the cottage cheese on high until completely smooth (no curds).","Spoon into a bowl and drizzle with the honey.","Top with sliced strawberries."],
   "ing":[("Cottage cheese, 2% lowfat",150),("Strawberries, raw",60),("Honey",7)]},
  {"name":"Greek yogurt cookie dough", "kind":"sweet treat",
   "steps":["Blitz the oats into a rough flour.","Mix the yogurt, almond butter, oat flour and honey into a thick dough.","Fold in the chopped dark chocolate.","Chill 15 minutes and eat with a spoon."],
   "ing":[("Greek yogurt, plain, nonfat",150),("Almond butter",16),("Oats, dry (raw)",15),("Dark chocolate 70-85%",10),("Honey",5)]},
  {"name":"Apple & almond butter", "kind":"snack",
   "steps":["Slice the apple into thin rounds or wedges.","Serve with the almond butter for dipping (a dash of cinnamon is nice)."],
   "ing":[("Apple, raw, with skin",150),("Almond butter",16)]},
  {"name":"Cottage cheese & berries", "kind":"snack",
   "steps":["Spoon the cottage cheese into a bowl.","Top with the blueberries (a drizzle of honey optional)."],
   "ing":[("Cottage cheese, 2% lowfat",150),("Blueberries, raw",70)]},

  {"name":"Cottage cheese ice cream (choc-PB)", "kind":"sweet treat",
   "steps":["Add cottage cheese, protein powder, peanut butter, cocoa and honey to a blender.","Blend on high until completely smooth, scraping down once.","Pour into a freezer-safe tub and smooth the top.","Freeze 3-4 hours (or ~1.5h for soft-serve). Sit 5-10 min before scooping."],
   "ing":[("Cottage cheese, 2% lowfat",200),("Whey protein powder",15),("Peanut butter, smooth",12),("Cocoa powder, unsweetened",4),("Honey",8)]},
  {"name":"Chocolate protein mug cake", "kind":"sweet treat",
   "steps":["Blitz the oats into a flour.","Mix oat flour, protein powder, cocoa, egg white, almond milk and honey in a mug until smooth.","Microwave 60-80 seconds until just set (don't overcook or it dries out).","Cool 1 minute; top with a few berries if you like."],
   "ing":[("Whey protein powder",28),("Oats, dry (raw)",15),("Cocoa powder, unsweetened",6),("Egg white, raw",30),("Almond milk, unsweetened",80),("Honey",8)]},
  {"name":"No-bake peanut butter oat balls", "id":"recipe_no-bake_protein_balls", "kind":"snack", "makes":5,
   "steps":["Stir the oats, protein powder and flaxseed together.","Mix in the peanut butter and honey until a sticky dough forms (add a splash of milk if dry).","Fold in the chopped dark chocolate.","Roll into ~5 balls and chill 20 minutes. Keep refrigerated.","One serving = 1 ball."],
   "ing":[("Oats, dry (raw)",40),("Peanut butter, smooth",32),("Whey protein powder",20),("Honey",15),("Flaxseed",8),("Dark chocolate 70-85%",10)]},
  {"name":"Banana protein nice cream", "kind":"sweet treat",
   "steps":["Freeze sliced banana ahead (at least 2 hours).","Add frozen banana, protein powder, almond milk and peanut butter to a blender.","Blend, scraping down, until thick and creamy like soft-serve.","Eat right away, or freeze 30 min for a firmer scoop."],
   "ing":[("Banana, raw",120),("Whey protein powder",20),("Almond milk, unsweetened",40),("Peanut butter, smooth",10)]},
  {"name":"Flourless banana brownie", "kind":"sweet treat", "makes":4, "id":"recipe_flourless_protein_brownie",
   "steps":["Heat oven to 350°F (175°C) and line a small tin.","Blend banana, cocoa, almond butter, protein powder and honey into a smooth batter.","Fold in the chopped chocolate and spread in the tin.","Bake 12-15 min until just set (still fudgy in the middle). Cool, then cut into 4.","One serving = 1 brownie."],
   "ing":[("Banana, raw",100),("Cocoa powder, unsweetened",12),("Almond butter",24),("Whey protein powder",20),("Honey",10),("Dark chocolate 70-85%",8)]},
  {"name":"High-protein banana pudding", "kind":"sweet treat",
   "steps":["Blend the cottage cheese, half the banana and the maple syrup until silky smooth.","Slice the remaining banana.","Layer the pudding with banana slices in a jar.","Chill 20 minutes before eating."],
   "ing":[("Cottage cheese, 2% lowfat",150),("Banana, raw",80),("Maple syrup",8)]},
  {"name":"Apple nachos", "kind":"snack",
   "steps":["Slice the apple into thin rounds and fan out on a plate.","Warm the peanut butter 15 seconds so it drizzles, then drizzle over the apple.","Sprinkle with the chopped dark chocolate (and cinnamon if you have it).","Eat straight away."],
   "ing":[("Apple, raw, with skin",150),("Peanut butter, smooth",20),("Dark chocolate 70-85%",8)]},
  {"name":"Chocolate chia protein pudding", "kind":"sweet treat",
   "steps":["Whisk the chia, protein powder, cocoa, honey and almond milk together well.","Wait 5 minutes, then whisk again to break up clumps.","Cover and chill 4 hours or overnight.","Stir and top with berries."],
   "ing":[("Chia seeds",20),("Whey protein powder",15),("Cocoa powder, unsweetened",5),("Almond milk, unsweetened",140),("Honey",8),("Blueberries, raw",40)]},
  {"name":"Chocolate chip protein ice cream", "kind":"sweet treat", "id":"recipe_cookies_and_cream_protein_ice_cream",
   "steps":["Add the cottage cheese, whey protein, and almond milk to a blender.","Blend on high 1-2 minutes until completely smooth with no curds.","Chop the dark chocolate into small bits and stir them in by hand.","Pour into a small container and freeze 2-3 hours, stirring once after the first hour for a softer scoop.","Let it sit out 5 minutes before scooping."],
   "ing":[("Cottage cheese, nonfat",150),("Whey protein powder",15),("Almond milk, unsweetened",30),("Dark chocolate 70-85%",8)]},
  {"name":"Chocolate PBfit fudge pops", "kind":"sweet treat",
   "steps":["Whisk the almond milk, whey protein, PBfit, cocoa, and honey in a bowl until smooth with no lumps.","Pour into popsicle molds (or small cups with a stick).","Freeze at least 4 hours or overnight until solid.","Run the mold under warm water for a few seconds to release."],
   "ing":[("Almond milk, unsweetened",120),("Whey protein powder",20),("PBfit powdered peanut butter",12),("Cocoa powder, unsweetened",6),("Honey",5)]},
  {"name":"Chocolate tofu mousse", "kind":"sweet treat", "id":"recipe_chocolate_silken_tofu_mousse",
   "steps":["Weigh the tofu from the block (firm or extra-firm, not silken), wrap it in paper towels and press it under a heavy pan for 10 minutes, then pat it dry: wet tofu makes a watery mousse.","Break the chocolate into small pieces and melt it with the almond milk in the microwave in 15-second bursts, stirring each time, until smooth.","Right away, blend the tofu, the warm chocolate, the cocoa, the maple syrup, ½ tsp vanilla and a pinch of salt in a food processor or a strong blender for 2-3 minutes, scraping down the sides, until smooth and pudding-thick. If the tofu will not pull into the blade, add almond milk a teaspoon at a time.","Spoon it into cups and chill at least 1 hour, until set. It keeps 3 days covered in the fridge; stir it before you eat it. (Vegan with a dairy-free chocolate.)"],
   "ing":[("Tofu, firm",150),("Cocoa powder, unsweetened",10),("Maple syrup",10),("Almond milk, unsweetened",16),("Dark chocolate 70-85%",14)]},
  {"name":"Peanut Butter Chocolate Protein Chia Pudding", "kind":"sweet treat",
   "steps":["Whisk the protein powder, cocoa, and PBfit into the almond milk until there are no lumps.","Whisk in the chia seeds and maple syrup.","Wait 5 minutes, whisk again to break up any clumps, then cover and chill 4 hours or overnight.","Stir before eating. (Vegan.)"],
   "ing":[("Chia seeds",20),("Almond milk, unsweetened",150),("Pea & rice protein powder",20),("Cocoa powder, unsweetened",5),("PBfit powdered peanut butter",10),("Maple syrup",8)]},
  {"name":"Peanut Butter Banana Soft-Serve", "kind":"sweet treat",
   "steps":["Slice a ripe banana and freeze it for at least 4 hours.","Blend the frozen banana with the almond milk, pulsing and scraping down, until it turns creamy like soft-serve.","Add the protein powder and PBfit and blend 20 seconds more.","Eat right away, or freeze 30 minutes for a firmer scoop. (Vegan.)"],
   "ing":[("Banana, raw",120),("Almond milk, unsweetened",40),("Pea & rice protein powder",15),("PBfit powdered peanut butter",12)]},
  {"name":"Baked Cinnamon Apple with Oat Crumble", "kind":"sweet treat",
   "steps":["Heat the oven or air fryer to 375F.","Core the apple, cut it into thick slices, toss with half the cinnamon, and lay the slices in a small baking dish.","Rub the oats, almond butter, maple syrup, and the rest of the cinnamon together into a crumbly mix and scatter it over the apple.","Bake 20 to 25 minutes (air fryer 12 to 15) until the apple is soft and the top is golden. (Vegan.)"],
   "ing":[("Apple, raw, with skin",180),("Oats, dry (raw)",15),("Almond butter",6),("Maple syrup",8),("Cinnamon, ground",2)]},
  {"name":"Dark Chocolate Strawberries", "kind":"sweet treat",
   "steps":["Melt the dark chocolate in the microwave in 20-second bursts, stirring between each.","Dip each strawberry halfway and set it on parchment.","Chill 10 minutes until the chocolate sets. (Vegan.)"],
   "ing":[("Strawberries, raw",150),("Dark chocolate 70-85%",20)]},
  {"name":"Triple-berry cottage cheese bark", "kind":"sweet treat",
   "steps":["Blend the cottage cheese smooth with the honey.","Spread it about 1cm thick on a parchment-lined tray.","Press the blueberries, strawberries, and raspberries into the top.","Freeze 2-3 hours until solid, then break into shards. Keep frozen."],
   "ing":[("Cottage cheese, nonfat",150),("Blueberries, raw",30),("Strawberries, raw",30),("Raspberries, raw",20),("Honey",5)]},
  {"name":"Pumpkin spice protein fluff", "kind":"sweet treat",
   "steps":["Add the canned pumpkin, whey protein, almond milk, and maple to a bowl.","Whip hard with a hand mixer or vigorous whisk for 2-3 minutes until light and fluffy.","Add a pinch of cinnamon and nutmeg if you have them.","Chill 15 minutes and eat cold."],
   "ing":[("Pumpkin, canned",120),("Whey protein powder",25),("Almond milk, unsweetened",40),("Maple syrup",6)]},
  {"name":"Lemon cheesecake protein mousse", "kind":"sweet treat",
   "steps":["Blend the cottage cheese, whey, and honey completely smooth.","Stir in a squeeze of fresh lemon juice and a little grated lemon zest.","Spoon into a cup and chill 20 minutes to firm up."],
   "ing":[("Cottage cheese, nonfat",150),("Whey protein powder",15),("Honey",6)]},
  {"name":"Tiramisu ricotta cream cups", "kind":"sweet treat",
   "steps":["Stir the ricotta, whey, and honey until smooth and creamy.","Swirl the cold strong coffee through it.","Spoon into a cup and dust the top with the cocoa through a small sieve.","Chill 20 minutes."],
   "ing":[("Ricotta cheese, part skim",100),("Whey protein powder",15),("Coffee, brewed",30),("Cocoa powder, unsweetened",4),("Honey",6)]},
  {"name":"Vanilla berry protein chia pudding", "kind":"sweet treat",
   "steps":["Whisk the chia, almond milk, vanilla whey, and honey together well.","Wait 5 minutes, then whisk again to break up any clumps.","Cover and chill 4 hours or overnight.","Top with sliced strawberries before eating."],
   "ing":[("Chia seeds",20),("Almond milk, unsweetened",140),("Whey protein powder",12),("Strawberries, raw",40),("Honey",5)]},
  {"name":"Strawberry cheesecake protein jar", "kind":"sweet treat",
   "steps":["Blend the cottage cheese, whey, and honey until smooth and thick.","Dice the strawberries.","Layer the cream and strawberries in a small jar.","Chill 15 minutes."],
   "ing":[("Cottage cheese, 2% lowfat",120),("Strawberries, raw",50),("Whey protein powder",12),("Honey",5)]},
  {"name":"Pumpkin pie protein whip", "kind":"sweet treat",
   "steps":["Stir the canned pumpkin, Greek yogurt, whey, and maple together until smooth.","Add cinnamon, ginger, and a pinch of nutmeg if you have them.","Whip 1 minute until airy and chill before eating."],
   "ing":[("Pumpkin, canned",100),("Greek yogurt, plain, nonfat",80),("Whey protein powder",12),("Maple syrup",6)]},
  {"name":"Cheesy nutritional yeast popcorn", "kind":"snack",
   "steps":["Air-pop the popcorn, or use plain pre-popped.","Mist it lightly with a little spray oil so the topping sticks.","Sprinkle the nutritional yeast and a little salt over the top and toss.","Eat right away while warm and crunchy."],
   "ing":[("Popcorn, air-popped",20),("Nutritional yeast",6)]},
  {"name":"Sesame chili edamame", "kind":"snack",
   "steps":["Steam or microwave the edamame in their pods until hot, 2-3 minutes.","Toss with a splash of tamari (gluten-free soy sauce), a few drops of toasted sesame oil, and a pinch of chili flakes.","Sprinkle with sesame seeds and eat by squeezing the beans from the pods."],
   "ing":[("Edamame, cooked",120)]},
  {"name":"Cottage cheese ranch veggie dip", "kind":"snack",
   "steps":["Blend the cottage cheese smooth.","Stir in garlic powder, onion powder, dried dill, salt, and pepper to make a quick ranch.","Slice the cucumber into sticks and dip."],
   "ing":[("Cottage cheese, nonfat",120),("Cucumber, raw",100)]},
  {"name":"Pickle & seaweed crunch plate", "kind":"snack",
   "steps":["Slice the dill pickles into spears or chips.","Arrange them with the roasted seaweed snack sheets.","Eat together for a salty, crunchy, very low-calorie plate."],
   "ing":[("Pickles, dill",65),("Seaweed snack, roasted",5)]},
  {"name":"Dilly tuna cucumber rounds", "kind":"snack",
   "steps":["Drain the tuna well and flake it in a bowl.","Mix in the Greek yogurt, a squeeze of lemon, chopped dill, salt, and pepper.","Slice the cucumber into thick rounds.","Spoon a little tuna salad onto each cucumber round."],
   "ing":[("Tuna, light, canned in water",80),("Greek yogurt, plain, nonfat",20),("Cucumber, raw",100)]},
  {"name":"Strawberry sugar-free jello parfait", "kind":"snack",
   "steps":["Have the sugar-free gelatin already set in the fridge, then cut it into cubes.","Layer the Greek yogurt, jello cubes, and sliced strawberries in a glass.","Eat cold."],
   "ing":[("Sugar-free gelatin, prepared",117),("Greek yogurt, plain, nonfat",100),("Strawberries, raw",40)]},
  {"name":"Protein hot cocoa", "kind":"snack",
   "steps":["Warm the almond milk in a mug or small pot until steaming (don't boil).","Whisk the cocoa and honey into a little of the warm milk first to make a paste.","Let it cool slightly, then whisk in the whey protein off the heat so it doesn't clump.","Sip warm."],
   "ing":[("Almond milk, unsweetened",200),("Whey protein powder",20),("Cocoa powder, unsweetened",6),("Honey",5)]},
  {"name":"Cottage cheese cheesecake pudding cup", "kind":"snack",
   "steps":["Blend the cottage cheese and almond milk completely smooth.","Add the dry sugar-free pudding mix and blend again until thick.","Chill 10-15 minutes to set into a thick pudding."],
   "ing":[("Cottage cheese, nonfat",150),("Almond milk, unsweetened",40),("Sugar-free instant pudding mix, dry",8)]},
  {"name":"Miso tofu greens broth", "kind":"snack",
   "steps":["Heat about 1.5 cups of water or low-sodium broth in a small pot until hot but not boiling.","Cube the firm tofu and add it with the spinach; simmer gently 2-3 minutes.","Take the pot OFF the heat, then whisk the miso paste into a little of the broth and stir it back in (never boil miso).","Add grated ginger and sliced green onion and sip."],
   "ing":[("Tofu, firm",80),("Spinach, cooked",50),("Miso paste",12)]},
  {"name":"Kimchi egg-white scramble cup", "kind":"snack",
   "steps":["Chop the kimchi roughly.","Heat a nonstick pan over medium with a tiny mist of oil.","Add the kimchi and warm 1 minute, then pour in the egg whites.","Stir gently 2-3 minutes until just set and fluffy.","Top with sliced green onion."],
   "ing":[("Egg white, raw",120),("Kimchi",40)]},
  {"name":"Tomato white bean soup", "kind":"snack",
   "steps":["Warm a little water or low-sodium broth in a pot.","Add the chopped tomato and cook 5 minutes until saucy.","Add the white beans and spinach and simmer 5 minutes.","Season with garlic, basil, salt, and pepper. For a creamy body, mash some of the beans against the pot."],
   "ing":[("White beans, cooked",80),("Tomato, raw",120),("Spinach, cooked",40)]},
  {"name":"PBfit banana rice cake stacks", "kind":"snack",
   "steps":["Mix the PBfit with a little water until it's a spreadable peanut butter.","Spread it over the rice cakes.","Slice the banana and lay it on top.","Add a pinch of cinnamon and eat right away so the rice cakes stay crisp."],
   "ing":[("Rice cake, brown rice",18),("PBfit powdered peanut butter",12),("Banana, raw",50)]},
  {"name":"Matcha Protein Panna Cotta", "kind":"sweet treat", "makes":2,
   "steps":["Prepare the sugar-free gelatin per its package but use only HALF the water it calls for, so it sets firm. You need about 60 g of the still-liquid prepared gelatin for this recipe. Keep it warm and liquid (do not let it set yet).","In a small saucepan, gently warm the skim milk over low heat until it is hot but not boiling (you will see steam, about 150°F).","Whisk the matcha powder into 1 tablespoon of the warm milk first, in a separate cup, until it forms a smooth paste with no lumps. Then whisk that paste back into the rest of the warm milk. (Mixing matcha into a little liquid first prevents clumps.)","Take the milk off the heat. Whisk in the honey, then the still-liquid prepared gelatin, until fully combined.","Let the mixture cool for 5 minutes so it is warm but not hot. Then whisk in the whey protein powder and the Greek yogurt until completely smooth. (Adding protein and yogurt off direct heat keeps it from getting grainy.)","Pour the mixture into 2 small cups, ramekins, or glasses.","Refrigerate for at least 4 hours, or until fully set and wobbly when you nudge the cup.","Before serving, chop the pistachios and sprinkle them on top for crunch and color."],
   "ing":[("Milk, nonfat / skim",150),("Greek yogurt, plain, nonfat",100),("Whey protein powder",25),("Sugar-free gelatin, prepared",60),("Honey",10),("Matcha green tea powder",3),("Pistachios, raw",10)]},
  {"name":"Apple Pie Protein Nachos", "kind":"sweet treat", "makes":2,
   "steps":["Preheat the oven to 325°F (160°C) and line a baking sheet with parchment paper.","Core the apple and slice it as thin as you can into rounds or thin wedges (thin slices crisp up better). Lay them in a single layer on the parchment, not overlapping.","Sprinkle the apple slices with half of the cinnamon. Bake for 20-30 minutes, flipping once halfway, until the edges are dry and lightly crisp. Watch closely near the end so they do not burn. Let them cool; they crisp more as they cool.","Make the date caramel: pit the dates, soak them in hot water for 10 minutes, then drain. Blend the soaked dates with 2-3 tablespoons of water and 5 g of the whey protein powder until you get a smooth, pourable caramel. Add water a little at a time to reach a drizzle consistency.","Make the cinnamon yogurt dip: stir together the Greek yogurt, the remaining whey protein powder, and the rest of the cinnamon until smooth and thick.","Pile the cooled apple crisps on a plate like nachos. Dollop or drizzle the cinnamon yogurt dip over them.","Drizzle the date caramel over the top.","Roughly chop the walnuts and scatter them over everything. Serve right away so the apple chips stay crisp."],
   "ing":[("Apple, raw, with skin",150),("Greek yogurt, plain, nonfat",120),("Whey protein powder",20),("Medjool dates",24),("Walnuts",14),("Cinnamon, ground",2)]},
  {"name":"Dubai-Style Pistachio Tahini Crunch Bars", "kind":"sweet treat", "makes":4,
   "steps":["Pit the Medjool dates and put them in a small bowl. Cover with hot (not boiling) water and let them soak for 10 minutes so they soften. This makes them easy to mash.","Drain the dates. Add the soaked dates and the dry oats to a food processor (or chop finely by hand and mash hard with a fork). Blend until it forms a sticky, slightly crumbly dough.","Line a small loaf pan or food container (about 5x5 inches) with parchment paper. Press the date-oat dough firmly and evenly into the bottom with the back of a spoon to make a flat base. Put it in the freezer while you make the filling.","Finely chop 25 g of the pistachios (save 15 g for the top). In a bowl, stir together the chopped pistachios, whey protein powder, tahini, and almond milk. Add the almond milk a splash at a time and stir until you get a thick, spreadable green paste. If it is too stiff, add 1 more teaspoon of almond milk; if too loose, add a pinch more protein powder.","Take the base out of the freezer. Spread the pistachio-tahini filling evenly over the base with a spoon or small spatula. Smooth the top.","Melt the dark chocolate: break it into small pieces, microwave in 20-second bursts, stirring between each, until just melted (about 40-60 seconds total). Do not overheat.","Drizzle or spread the melted chocolate over the filling. Immediately sprinkle the remaining 15 g chopped pistachios on top so they stick.","Freeze for 30 minutes (or refrigerate 2 hours) until firm. Lift out by the parchment and cut into 4 bars. Store in the fridge."],
   "ing":[("Medjool dates",90),("Oats, dry (raw)",40),("Whey protein powder",30),("Pistachios, raw",40),("Tahini (sesame butter)",30),("Almond milk, unsweetened",40),("Dark chocolate 70-85%",30)]},
  {"name":"Cottage Cheese Tiramisu Cups", "kind":"sweet treat", "makes":2,
   "steps":["Brew a small amount of strong coffee and let it cool to room temperature. You need about 60 g (roughly 1/4 cup). Pour it into a shallow bowl.","Make the cream: add the cottage cheese, Greek yogurt, whey protein powder, and honey to a blender or a tall cup if using an immersion blender. Blend for 30-60 seconds until completely smooth with no lumps. The cottage cheese curds must fully disappear so it tastes like mascarpone cream.","Break the rice cakes into rough bite-size pieces. These act as the ladyfingers.","Quickly dip the rice cake pieces into the cooled coffee, one at a time, for just 1-2 seconds each. Do not soak them long or they go mushy. Lay a layer of dipped pieces in the bottom of a small glass or jar.","Spoon about half of the cream over the coffee-dipped rice cakes and smooth it flat.","Add a second layer of coffee-dipped rice cake pieces, then top with the rest of the cream and smooth the surface.","Cover and refrigerate at least 2 hours (or overnight). This lets the rice cakes soften into a cake-like layer.","Just before serving, dust the top evenly with the cocoa powder using a small sieve or by tapping it through your fingers."],
   "ing":[("Cottage cheese, 2% lowfat",150),("Greek yogurt, plain, nonfat",80),("Whey protein powder",25),("Honey",10),("Coffee, brewed",60),("Rice cake, brown rice",18),("Cocoa powder, unsweetened",4)]},
  {"name":"Frozen Greek Yogurt Berry Clusters", "kind":"sweet treat", "makes":4,
   "steps":["Line a baking sheet or flat plate (one that fits in your freezer) with parchment paper.","In a bowl, stir together the Greek yogurt, whey protein powder, and honey until thick and smooth. It should be like a stiff mousse; if it is too thick to stir, add 1 teaspoon of water.","Gently fold in the whole blueberries and raspberries with a spatula. Fold slowly so the raspberries stay mostly intact and do not turn everything pink.","Using a spoon, drop rounded heaps (about 2 tablespoons each) onto the parchment, spacing them apart. You should get roughly 8-10 clusters. Each heap should have visible berries poking out.","Freeze for at least 3 hours, until the clusters are solid all the way through.","Melt the dark chocolate in the microwave in 20-second bursts, stirring between each, until just melted (about 30-40 seconds).","Take the frozen clusters out and quickly drizzle the melted chocolate over them with a spoon. The chocolate sets almost instantly on the cold clusters.","Peel the clusters off the parchment and store them in a freezer bag or container in the freezer. Let them sit out 2-3 minutes before eating so they are not rock-hard."],
   "ing":[("Greek yogurt, plain, nonfat",200),("Whey protein powder",20),("Blueberries, raw",60),("Raspberries, raw",50),("Honey",10),("Dark chocolate 70-85%",15)]},
  {"name":"Pumpkin Tahini Protein Blondie Bites", "kind":"sweet treat", "makes":6,
   "steps":["Preheat the oven to 350°F (175°C). Line a small muffin tin (or use silicone muffin cups) with about 6 liners, or lightly grease them.","Drain and rinse the cooked chickpeas well, then pat them dry with a paper towel. Dry chickpeas blend smoother.","Add the chickpeas, canned pumpkin, dry oats, whey protein powder, maple syrup, and the egg to a food processor or blender. Blend for 1-2 minutes, stopping to scrape the sides, until the batter is completely smooth with no chunks of chickpea.","Spoon the batter evenly into the 6 muffin cups, filling each about three-quarters full.","Warm the tahini for 5-10 seconds in the microwave so it is runny. Drop a small teaspoon of tahini onto the top of each blondie bite, then drag a toothpick through it to make a pretty swirl.","Bake for 18-22 minutes, until the tops are set and a toothpick inserted in the center comes out mostly clean (a little moist is good for fudgy bites).","Let them cool in the tin for 10 minutes (they firm up as they cool), then sprinkle a tiny pinch of flaky salt on top if you have it.","Store in the fridge for up to 4 days. Eat cold or warm slightly."],
   "ing":[("Chickpeas, cooked",120),("Pumpkin, canned",80),("Oats, dry (raw)",30),("Whey protein powder",25),("Maple syrup",25),("Tahini (sesame butter)",20),("Egg, whole, raw",50)]},
  {"name":"Protein Croffle Bites with Strawberry Cottage-Cheese Cream", "kind":"sweet treat", "makes":3,
   "steps":["Plug in and preheat a waffle iron (a mini one works great). Lightly grease it with a tiny bit of oil or cooking spray.","Make the batter: add the dry oats, whole egg, egg white, and whey protein powder to a blender. Blend for about 30 seconds until you have a smooth, pourable batter. If it is very thick, add 1 tablespoon of water.","Pour the batter into the hot waffle iron (do not overfill). Close it and cook for 3-5 minutes, until the croffle bite is golden and firm and lifts away cleanly. Cook in batches if your iron is small.","While the croffles cook, make the cream: add the cottage cheese and honey to a blender or tall cup and blend until completely smooth (30-60 seconds), so it whips up like a frosting.","Dice the fresh strawberries small. Fold most of them into the cottage-cheese cream, saving a few for the top.","Let the croffle bites cool for 2 minutes so they crisp up slightly.","Spread or dollop the strawberry cream over the croffle bites and scatter the reserved diced strawberries on top. Eat right away while the croffle is crisp."],
   "ing":[("Oats, dry (raw)",40),("Egg, whole, raw",50),("Egg white, raw",30),("Whey protein powder",25),("Cottage cheese, 2% lowfat",100),("Strawberries, raw",60),("Honey",8)]},
  {"name":"Salted Date-Caramel Stuffed Dates", "kind":"sweet treat", "makes":4, "id":"recipe_salted_date-caramel_protein_stuffed_dates",
   "steps":["Slice each Medjool date down one side (do not cut all the way through) and remove the pit. You are making a little pocket. Use about 4 dates.","Make the protein caramel: in a small bowl, stir together the PBfit powder, whey protein powder, and almond milk. Add the almond milk slowly and stir until you get a thick, smooth, scoopable caramel. If it is too dry, add a few more drops of almond milk.","Spoon or pipe the caramel into the pocket of each date, filling it generously. Press one or two roasted peanuts into the caramel of each date for crunch.","Gently close the date around the filling. Place the stuffed dates on a parchment-lined plate and freeze for 15 minutes so they firm up (this makes dipping easier).","Melt the dark chocolate in the microwave in 20-second bursts, stirring between each, until just melted (about 30-40 seconds).","Dip the bottom half of each chilled stuffed date into the melted chocolate, or drizzle the chocolate over the top. Set them back on the parchment.","Sprinkle a tiny pinch of flaky salt on the chocolate while it is still wet.","Refrigerate for 10 minutes until the chocolate is set. Store in the fridge."],
   "ing":[("Medjool dates",96),("PBfit powdered peanut butter",20),("Whey protein powder",12),("Almond milk, unsweetened",25),("Peanuts, dry-roasted",16),("Dark chocolate 70-85%",20)]},
  {"name":"Whipped Ricotta & Roasted Cherry Protein Toast", "kind":"sweet treat", "makes":2,
   "steps":["Pit the cherries and cut them in half. Put them in a small pan with the honey over medium heat.","Cook the cherries, stirring now and then, for 6-8 minutes until they soften and release a thick, syrupy juice. Then take them off the heat and let them cool slightly while you make the ricotta.","Make the whipped ricotta: add the ricotta and whey protein powder to a bowl. Whisk hard with a fork or use a small blender for 30 seconds until light, fluffy, and smooth. If it is stiff, add 1-2 teaspoons of water.","Toast the whole wheat bread (2 slices) until golden and crisp.","Spread the whipped ricotta thickly and evenly over the warm toast.","Spoon the roasted cherries and their syrup over the ricotta.","Chop the pistachios and sprinkle them on top for crunch. Eat right away while the toast is still crisp and the cherries are warm."],
   "ing":[("Whole wheat bread",56),("Ricotta cheese, part skim",100),("Whey protein powder",15),("Cherries, sweet, raw",100),("Honey",12),("Pistachios, raw",12)]},
  {"name":"No-Bake Banana Pudding Protein Jars", "kind":"sweet treat", "makes":2,
   "steps":["In a medium bowl, whisk together the skim milk and the dry sugar-free vanilla pudding mix for about 1 minute, until it starts to thicken.","Add the Greek yogurt and whey protein powder to the same bowl. Whisk until completely smooth and thick, like a creamy custard. Let it sit for 5 minutes to thicken fully.","Slice the banana into thin coins.","Crush the rice cakes into small pieces with your hands (these stand in for vanilla wafers). Keep them chunky for crunch.","Assemble in a glass jar or cup: spoon a layer of the protein custard on the bottom, then a layer of banana slices, then a sprinkle of crushed rice cake. Repeat the layers until everything is used, finishing with custard on top.","Top with a few banana slices and a little crushed rice cake.","Chill in the fridge for at least 1 hour so the rice cake softens slightly into a cake-like layer. Eat within a day so the banana stays fresh."],
   "ing":[("Greek yogurt, plain, nonfat",170),("Milk, nonfat / skim",100),("Sugar-free instant pudding mix, dry",15),("Whey protein powder",20),("Banana, raw",90),("Rice cake, brown rice",18)]},
]

BRANDS = {
  "Whey protein powder":"Optimum Nutrition Gold Standard, Dymatize ISO100, Premier Protein, Ghost",
  "Greek yogurt, plain, whole":"Fage 5%, Chobani Whole Milk",
  "Rice noodles, cooked":"Thai Kitchen, Annie Chun's, Lotus Foods pad thai noodles",
  "Yogurt, plain, low fat":"Chobani, Dannon",
  "Cottage cheese, 2% lowfat":"Good Culture, Daisy, Breakstone's",
  "Cottage cheese, nonfat":"Friendship",
  "Milk, nonfat / skim":"Horizon Organic, store brand",
  "Milk, 2% reduced fat":"Fairlife, Horizon Organic, store brand",
  "Milk, whole":"Fairlife, Horizon Organic, store brand",
  "Almond milk, unsweetened":"Califia",
  "Oats, dry (raw)":"Quaker, Bob's Red Mill",
  "Oats, cooked (in water)":"Quaker, Bob's Red Mill",
  "Peanut butter, smooth":"Jif, Skippy, Smucker's Natural",
  "Almond butter":"Justin's, MaraNatha",
  "Whole wheat bread":"Dave's Killer Bread",
  "White bread":"Nature's Own, Sara Lee",
  "Pasta, cooked":"Barilla, De Cecco",
  "Whole wheat pasta, cooked":"Barilla",
  "Flour tortilla":"Mission, La Banderita",
  "Corn tortilla":"Mission, La Banderita",
  "Bagel, plain":"Dave's Killer Bread",
  "English muffin":"Thomas', Bays",
  "Rice cake, brown rice":"Quaker, Lundberg",
  "Popcorn, air-popped":"plain popcorn kernels, popped without oil (most bagged popcorn is popped in oil)",
  "Dark chocolate 70-85%":"Hu",
  "Cocoa powder, unsweetened":"Hershey's, Ghirardelli",
  "Maple syrup":"any 100% pure maple",
  "Honey":"any raw honey",
  "Hummus":"Sabra",
  "Salsa":"Tostitos, Pace, Mrs. Renfro's",
  "Sriracha / hot sauce":"Huy Fong (rooster), Yellowbird",
  "Marinara sauce":"Prego",
  "Mayonnaise":"Hellmann's, Duke's, Primal Kitchen",
  "Yellow mustard":"French's, Heinz",
  "Soy sauce":"Kikkoman, San-J (gluten-free)",
  "Cheddar cheese":"Tillamook, Cabot, Kraft",
  "Mozzarella, part skim":"store brand",
  "Parmesan, grated":"BelGioioso, Kraft, store brand",
  "Feta cheese":"Athenos, Président",
  "Cream cheese":"Philadelphia, store brand",
  "Butter, salted":"Kerrygold, Land O'Lakes, Challenge",
  "Tuna, light, canned in water":"StarKist",
  "Salmon, pink, canned":"Bumble Bee",
  "Sardines, canned in oil":"Season",
  "Tempeh":"Lightlife, Tofurky, SoyBoy",
  "Edamame, cooked":"Seapoint Farms, store-brand frozen shelled",
  "Chia seeds":"Bob's Red Mill, Navitas, Nutiva",
  "Flaxseed":"Bob's Red Mill, Spectrum",
  "Hemp seeds":"Manitoba Harvest",
  "Olive oil":"California Olive Ranch, Bertolli, Pompeian",
  "Avocado oil":"Chosen Foods, Primal Kitchen",
  "Coconut oil":"Nutiva, Spectrum",
  "Coffee, brewed":"any brewed coffee",
  "Black beans, cooked":"Bush's, Goya, Eden (or dried)",
  "Chickpeas, cooked":"Bush's, Goya, Eden (or dried)",
  "Ham, extra lean":"Boar's Head",
  "Bacon, cooked":"any (Applegate for nitrate-free)",
}

def load_csv(name):
    with open(os.path.join(RAW, name), newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))

cat_map = {r["id"]: r["description"] for r in load_csv("food_category.csv")}
foods_raw = load_csv("food.csv")
FOODS_INDEX = [(r["fdc_id"], r["description"], r["food_category_id"]) for r in foods_raw]

def find_match(entry):
    if entry.get("fdc"):
        for fdc, desc, catid in FOODS_INDEX:
            if fdc == str(entry["fdc"]):
                return fdc, desc
        return None
    q = [k.lower() for k in entry["q"]]
    notk = [k.lower() for k in entry.get("not", [])]
    prefer = (entry.get("prefer") or "").lower()
    cands = []
    for fdc, desc, catid in FOODS_INDEX:
        d = desc.lower()
        if all(k in d for k in q) and not any(n in d for n in notk):
            cands.append((fdc, desc))
    if not cands:
        return None
    def saltrank(desc):
        d = desc.lower()
        if "without salt" in d or "no salt" in d or "unsalted" in d: return 0
        if "with salt" in d: return 2
        return 1
    cands.sort(key=lambda it: (0 if prefer and prefer in it[1].lower() else 1, saltrank(it[1]), len(it[1])))
    return cands[0]

selected = {}
unmatched = []
for entry in WHITELIST:
    m = find_match(entry)
    if not m:
        unmatched.append(entry["name"]); continue
    fdc, desc = m
    if fdc in selected:
        unmatched.append(entry["name"] + " (dup of %s)" % selected[fdc]["name"]); continue
    e = dict(entry); e["_fdc"] = fdc; e["_desc"] = desc
    selected[fdc] = e

nutr = {fdc: {} for fdc in selected}
with open(os.path.join(RAW, "food_nutrient.csv"), newline="", encoding="utf-8") as f:
    rdr = csv.reader(f)
    header = next(rdr)
    i_fdc, i_nut, i_amt = header.index("fdc_id"), header.index("nutrient_id"), header.index("amount")
    for row in rdr:
        fdc = row[i_fdc]
        if fdc in nutr and row[i_nut] in WANTED_IDS:
            try:
                nutr[fdc][row[i_nut]] = float(row[i_amt])
            except ValueError:
                pass

unit_map = {r["id"]: r["name"] for r in load_csv("measure_unit.csv")}
portions = {fdc: [] for fdc in selected}
for r in load_csv("food_portion.csv"):
    fdc = r["fdc_id"]
    if fdc not in portions:
        continue
    try:
        grams = float(r["gram_weight"])
    except (ValueError, KeyError):
        continue
    if grams <= 0:
        continue
    amount = r.get("amount") or ""
    unit = unit_map.get(r.get("measure_unit_id"), "")
    modifier = (r.get("modifier") or "").strip()
    if unit in ("undetermined", ""):
        unit = modifier or (r.get("portion_description") or "").strip() or "serving"
        modifier = ""
    if modifier and modifier.lower() == unit.lower():
        modifier = ""
    try:
        amt_num = float(amount) if amount else 1.0
    except ValueError:
        amt_num = 1.0
    amt_disp = (str(int(amt_num)) if amt_num == int(amt_num) else str(amt_num))
    label = " ".join(x for x in [amt_disp, unit, modifier] if x).strip()
    portions[fdc].append({"label": label[:48], "grams": round(grams, 1)})

def val(d, nid, fallbacks=()):
    if str(nid) in d:
        return d[str(nid)]
    for fb in fallbacks:
        if fb is not None and str(fb) in d:
            return d[str(fb)]
    return None

def fa(d, key):
    prim, fb = FA[key]
    v = val(d, prim)
    if (v is None or v == 0) and fb is not None:
        v = val(d, fb)
    return v or 0.0

PORTION_FALLBACK = {
  "Eggs & Dairy":          [{"label":"1 cup","grams":245},{"label":"1/2 cup","grams":123}],
  "Protein":               [{"label":"3 oz","grams":85},{"label":"4 oz","grams":113}],
  "Seafood":               [{"label":"3 oz","grams":85},{"label":"1 fillet","grams":113}],
  "Grains & Starches":     [{"label":"1/2 cup cooked","grams":100},{"label":"1 oz","grams":28}],
  "Legumes":               [{"label":"1/2 cup cooked","grams":90},{"label":"1 cup cooked","grams":180}],
  "Vegetables":            [{"label":"1 cup","grams":90},{"label":"1/2 cup","grams":45}],
  "Fruits":                [{"label":"1 cup","grams":150},{"label":"1 medium","grams":120}],
  "Nuts & Seeds":          [{"label":"1 oz","grams":28},{"label":"1 tbsp","grams":16}],
  "Fats & Oils":           [{"label":"1 tbsp","grams":14},{"label":"1 tsp","grams":4.5}],
  "Condiments & Misc":     [{"label":"1 tbsp","grams":15}],
  "Sweet Treats & Snacks": [{"label":"1 serving","grams":40}],
}

out_foods = []
report = []
no_fiber = []
for fdc, e in selected.items():
    d = nutr[fdc]
    dl = e["_desc"].lower()
    if any(k in dl for k in ["cooked","boiled","roasted","grilled","braised","baked","steamed","cooked with water","pan-browned"]):
        form = "cooked"
    elif "canned" in dl: form = "canned"
    elif (" dry" in dl or dl.endswith("dry")) and "curd" not in dl: form = "dry"
    elif "raw" in dl: form = "raw"
    else: form = ""
    if "form" in e: form = e["form"]
    food = {"id": fdc, "name": e["name"], "cat": e["cat"], "usda": e.get("usda") or e["_desc"], "form": form}
    if e["name"] in BRANDS: food["brands"] = BRANDS[e["name"]]
    present = 0; tracked = 0
    for key, (prim, fbs, unit) in NUTRIENTS.items():
        v = e.get("set", {}).get(key, val(d, prim, fbs))
        if key == "fiber_g" and v is None: no_fiber.append(e["name"])
        if key == "vit_d_ug" and (v is None):
            iu = val(d, VIT_D_IU)
            if iu is not None:
                v = round(iu * 0.025, 3)
        food[key] = round(v, 4) if isinstance(v, float) else (v or 0)
        if key not in ("kcal","protein_g","fat_g","carb_g") and key not in AA_KEYS:
            tracked += 1
            if v not in (None, 0):
                present += 1
    ala, epa, dha, dpa, sda = fa(d,"ala"), fa(d,"epa"), fa(d,"dha"), fa(d,"dpa"), fa(d,"sda")
    la, aa, gla = fa(d,"la"), fa(d,"aa"), fa(d,"gla")
    omega3 = ala + epa + dha + dpa + sda
    omega6 = la + aa + gla
    food["omega3_g"] = round(omega3, 4)
    food["omega6_g"] = round(omega6, 4)
    food["epa_dha_mg"] = round((epa + dha) * 1000, 1)
    food["ala_g"] = round(ala, 4)
    food["omega9_g"] = round(fa(d, "oleic"), 4)
    food["data_quality"] = round(present / tracked, 2) if tracked else 0
    seen = set(); plist = []
    for p in portions[fdc]:
        if p["label"] in seen:
            continue
        seen.add(p["label"]); plist.append(p)
    plist = [p for p in plist if p["grams"] <= 1200]
    plist = plist[:5]
    if e.get("drop_portions"):
        _drop = set(e["drop_portions"])
        _missing = _drop - {p["label"] for p in plist}
        if _missing:
            print("  ! drop_portions not found for %s: %s" % (e["name"], sorted(_missing)))
        plist = [p for p in plist if p["label"] not in _drop]
    if e.get("add_portions"):
        _have = {p["label"] for p in plist}
        plist += [dict(x) for x in e["add_portions"] if x["label"] not in _have]
    if e.get("portions"):
        plist = [dict(x) for x in e["portions"]]
    if not plist:
        plist = [dict(x) for x in PORTION_FALLBACK.get(food["cat"], [{"label": "100 g", "grams": 100}])]
    food["portions"] = plist
    out_foods.append(food)
    report.append({"name": e["name"], "cat": e["cat"], "fdc": fdc, "usda_desc": e["_desc"],
                   "kcal": food["kcal"], "protein_g": food["protein_g"], "carb_g": food["carb_g"],
                   "fat_g": food["fat_g"], "omega3_g": food["omega3_g"], "epa_dha_mg": food["epa_dha_mg"],
                   "data_quality": food["data_quality"], "n_portions": len(plist)})

out_foods.sort(key=lambda x: (x["cat"], x["name"]))


MANUAL_FOODS = [
  {'name': 'Good Culture 2% cottage cheese', 'id': 'brand_good_culture_cottage_cheese_2', 'cat': 'Eggs & Dairy', 'data_quality': 0.07, 'form': '', 'brands': 'Good Culture', 'usda': "Good Culture 2% low-fat classic cottage cheese, milk (label 1/2 cup = 110g: 90 kcal, 14P, 2F, 4C, 380mg sodium). Values from the product label.", 'per100': {'kcal': 81.82, 'protein_g': 12.73, 'fat_g': 1.82, 'carb_g': 3.64, 'sugar_g': 3.64, 'satfat_g': 1.36, 'cholesterol_mg': 9.09, 'calcium_mg': 100.0, 'potassium_mg': 118.18, 'sodium_mg': 345.45, 'histidine_g': 0.373, 'isoleucine_g': 0.677, 'leucine_g': 1.278, 'lysine_g': 1.069, 'methionine_g': 0.308, 'cystine_g': 0.076, 'phenylalanine_g': 0.661, 'tyrosine_g': 0.692, 'threonine_g': 0.572, 'tryptophan_g': 0.168, 'valine_g': 0.856}, 'portions': [{'label': '1/2 cup', 'grams': 110}]},
  {'name': "Rao's Homemade marinara", 'id': 'brand_raos_marinara', 'cat': 'Condiments & Misc', 'data_quality': 0.07, 'form': '', 'brands': "Rao's", 'usda': "Rao's Homemade marinara (label 1/2 cup = 125g: 100 kcal, 2P, 7F, 6C, 1 fiber, 420mg sodium). Values from the product label.", 'per100': {'kcal': 80.0, 'protein_g': 1.6, 'fat_g': 5.6, 'carb_g': 4.8, 'fiber_g': 0.8, 'sugar_g': 3.2, 'satfat_g': 0.8, 'calcium_mg': 16.0, 'potassium_mg': 296.0, 'sodium_mg': 336.0}, 'portions': [{'label': '1/2 cup', 'grams': 125}]},
  {'name': 'S&W organic black beans, canned', 'id': 'brand_sw_organic_black_beans', 'cat': 'Legumes', 'data_quality': 0.07, 'form': '', 'brands': 'S&W', 'usda': "S&W organic canned black beans (label 1/2 cup = 130g: 100 kcal, 7P, 0F, 20C, 7 fiber, 90mg sodium). Values from the product label.", 'per100': {'kcal': 76.92, 'protein_g': 5.38, 'carb_g': 15.38, 'fiber_g': 5.38, 'sugar_g': 0.77, 'calcium_mg': 30.77, 'iron_mg': 1.31, 'potassium_mg': 307.69, 'sodium_mg': 69.23, 'histidine_g': 0.15, 'isoleucine_g': 0.238, 'leucine_g': 0.43, 'lysine_g': 0.37, 'methionine_g': 0.081, 'cystine_g': 0.058, 'phenylalanine_g': 0.291, 'tyrosine_g': 0.152, 'threonine_g': 0.227, 'tryptophan_g': 0.064, 'valine_g': 0.282}, 'portions': [{'label': '1/2 cup', 'grams': 130}]},
  {'name': 'Edamame in pods, steam bag', 'id': 'brand_edamame_in_pods_bag', 'cat': 'Protein', 'data_quality': 0.07, 'form': '', 'brands': 'Organic edamame in pods, 12-bag pack (Costco)', 'usda': "Organic edamame, young soybeans in pods, soy (label 1 bag = 226g with the pods: 140 kcal, 12P, 5F, 11C, 4 fiber, 5mg sodium). Values from the product label.", 'per100': {'kcal': 61.95, 'protein_g': 5.31, 'fat_g': 2.21, 'carb_g': 4.87, 'fiber_g': 1.77, 'sugar_g': 0.88, 'satfat_g': 0.22, 'calcium_mg': 48.67, 'iron_mg': 0.88, 'potassium_mg': 236.28, 'sodium_mg': 2.21, 'histidine_g': 0.119, 'isoleucine_g': 0.134, 'leucine_g': 0.332, 'lysine_g': 0.332, 'methionine_g': 0.063, 'cystine_g': 0.055, 'phenylalanine_g': 0.218, 'tyrosine_g': 0.15, 'threonine_g': 0.148, 'tryptophan_g': 0.056, 'valine_g': 0.144}, 'portions': [{'label': '1 bag', 'grams': 226}]},
  {"name":"Carbe Diem high-fiber pasta, dry","id":"brand_carbe_diem_high_protein_pasta","cat":"Grains & Starches","form":"dry","brands":"Carbe Diem",
   "usda":"Carbe Diem high-fiber wheat pasta (manufacturer label; 56g/2oz dry serving)",
   "per100":{"kcal":196,"protein_g":14.3,"fat_g":0.9,"carb_g":71.4,"fiber_g":42.9,"sugar_g":0,"satfat_g":0,"sodium_mg":134,"iron_mg":1.25},
   "portions":[{"label":"1 serving (2 oz dry)","grams":56}]},
  {"name":"Mission Carb Balance tortilla, soft taco","cat":"Grains & Starches","form":"","brands":"Mission Carb Balance",
   "usda":"Mission Carb Balance soft taco wheat flour tortilla (manufacturer label; 42g each)",
   "per100":{"kcal":167,"protein_g":14.3,"fat_g":4.8,"carb_g":45.2,"fiber_g":35.7,"sugar_g":0,"satfat_g":1.2,"sodium_mg":762},
   "portions":[{"label":"1 tortilla","grams":42}]},
  {"name":"Mission Carb Balance tortilla, burrito (large)","cat":"Grains & Starches","form":"","brands":"Mission Carb Balance",
   "usda":"Mission Carb Balance burrito wheat flour tortilla (manufacturer label; 70g each = 110 kcal, 10p, 6f, 32c, 28 fiber)",
   "per100":{"kcal":157,"protein_g":14.3,"fat_g":8.6,"carb_g":45.7,"fiber_g":40.0,"sugar_g":0,"satfat_g":1.4,"sodium_mg":486},
   "portions":[{"label":"1 tortilla (large)","grams":70}]},
  {"name":"Mission Carb Balance tortilla, whole wheat","cat":"Grains & Starches","form":"","brands":"Mission Carb Balance",
   "usda":"Mission Carb Balance whole wheat soft taco tortilla (label 1 tortilla = 43g: 60 kcal, 5P, 3.5F, 20C, 18 fiber, 330mg sodium; verified missionfoods.com label 2026-09)",
   "per100":{"kcal":140,"protein_g":11.6,"fat_g":8.1,"carb_g":46.5,"fiber_g":41.9,"sugar_g":0,"satfat_g":3.5,"sodium_mg":767.4,"calcium_mg":162.8,"iron_mg":1.16,"potassium_mg":69.8},
   "portions":[{"label":"1 tortilla","grams":43}]},
  {"name":"Psyllium husk","cat":"Condiments & Misc","form":"",
   "usda":"Psyllium husk, whole (USDA FDC 2417873). Fiber supplement, ~70g soluble fiber/100g; metabolizable kcal is low (fiber-aware).",
   "per100":{"kcal":180,"protein_g":0,"fat_g":0,"carb_g":80,"fiber_g":70,"sugar_g":0,"satfat_g":0,"sodium_mg":35,"potassium_mg":200},
   "portions":[{"label":"1 tbsp","grams":5},{"label":"1 tsp","grams":3}]},
  {"name":"Soy protein isolate, powder","cat":"Protein","form":"","brands":"NOW Sports",
   "usda":"Soy protein isolate. NOW Sports Soy Protein Isolate label (24g: 90 kcal, 20P, 0.5F, 0C; verified USDA FDC 2378495 + Open Food Facts, 2026-09); micros from USDA FDC 174276. Near-zero carb/fat; the leanest plant protein per calorie.",
   "per100":{"kcal":375,"protein_g":83.3,"fat_g":2.1,"carb_g":0,"fiber_g":0,"sugar_g":0,"satfat_g":0,"sodium_mg":708.3,"calcium_mg":804.2,"iron_mg":12.5,"potassium_mg":58.3,"magnesium_mg":39,"phosphorus_mg":776,"zinc_mg":4.0,"copper_mg":1.6,"manganese_mg":1.5,"folate_ug":180},
   "portions":[{"label":"1 scoop (30g)","grams":30}]},
  {"name":"Seitan / wheat gluten, prepared (ready-to-eat)","id":"brand_seitan_prepared_ready_to_eat","cat":"Protein","form":"cooked","brands":"Upton's Naturals Traditional Seitan",
   "usda":"Seitan, ready-to-eat wheat gluten. Upton's Naturals Traditional Seitan (label 2 oz = 57g: 90 kcal, 18P, 0.5F, 5C, <1 fiber, 0 sugar, 440mg sodium; verified uptonsnaturals.com + Open Food Facts 705105357713 + USDA FDC 1492993, 2026-09). Water, vital wheat gluten, soy sauce (soybeans, wheat), whole wheat flour. Contains wheat, soy.",
   "per100":{"kcal":157.9,"protein_g":31.6,"fat_g":0.9,"carb_g":8.8,"fiber_g":0.9,"sugar_g":0.0,"satfat_g":0.0,"sodium_mg":771.9,"calcium_mg":70.2,"iron_mg":2.46,"potassium_mg":105.3},
   "portions":[{"label":"3 oz","grams":85},{"label":"4 oz","grams":113},{"label":"2 oz (label serving)","grams":57}]},
  {"name":"Pea protein isolate, powder","cat":"Protein","form":"","brands":"NOW Sports, Naked Pea, Anthony's",
   "usda":"Pea protein isolate, pure single-source (manufacturer label; ~80g protein/100g). Soy-free vegan isolate. Distinct from the pea+rice blend.",
   "per100":{"kcal":375,"protein_g":80,"fat_g":7,"carb_g":7,"fiber_g":6,"sugar_g":0,"satfat_g":0.8,"sodium_mg":1100,"iron_mg":12,"potassium_mg":40},
   "portions":[{"label":"1 scoop (33g)","grams":33}]},
  {"name":"Micellar casein, powder","cat":"Eggs & Dairy","form":"","brands":"Optimum Nutrition, NOW, Naked Casein",
   "usda":"Micellar casein (manufacturer label; ~82g protein/100g, slow-digesting). High-satiety evening protein on a cut.",
   "per100":{"kcal":357,"protein_g":82,"fat_g":1.5,"carb_g":7,"fiber_g":0,"sugar_g":4,"satfat_g":1,"sodium_mg":600,"calcium_mg":1400,"phosphorus_mg":800,"magnesium_mg":25,"zinc_mg":3.0,"riboflavin_mg":0.5,"vit_b12_ug":1.5,"selenium_ug":30},
   "portions":[{"label":"1 scoop (33g)","grams":33}]},
  {"name":"Skyr, plain nonfat","cat":"Eggs & Dairy","form":"","brands":"Siggi's",
   "usda":"Skyr, plain nonfat Icelandic strained yogurt (manufacturer label). ~11g protein/100g, near-zero fat; leanest strained dairy.",
   "per100":{"kcal":63,"protein_g":11,"fat_g":0.2,"carb_g":4,"fiber_g":0,"sugar_g":3.5,"satfat_g":0.1,"sodium_mg":52,"calcium_mg":150,"potassium_mg":160},
   "portions":[{"label":"1 cup (170g)","grams":170},{"label":"1 container (150g)","grams":150}]},
  {"name":"Ground chicken breast, 98% lean, cooked","cat":"Protein","form":"cooked","brands":"Perdue Fresh Ground Chicken Breast (98% lean)",
   "usda":"Ground chicken breast 98/2, cooked. Perdue Fresh Ground Chicken Breast raw label (4 oz = 112g raw: 120 kcal, 25P, 2F, 0.5 sat, 75mg sodium; verified perdue.com + USDA FDC 2631696 + Open Food Facts, 2026-09) converted to cooked with the USDA yield x1.335 (label: 112g raw = 84g cooked). Other micros from USDA SR 171477 chicken breast, roasted, scaled by protein.",
   "per100":{"kcal":143.0,"protein_g":29.8,"fat_g":2.4,"carb_g":0,"fiber_g":0,"sugar_g":0,"satfat_g":0.6,"transfat_g":0,"cholesterol_mg":95.4,
             "sodium_mg":89.4,"potassium_mg":537.6,"calcium_mg":14.4,"iron_mg":0.999,"vit_d_ug":0.096,
             "magnesium_mg":27.9,"phosphorus_mg":219,"zinc_mg":0.961,"copper_mg":0.047,"manganese_mg":0.016,"selenium_ug":26.5,
             "vit_a_ug":5.76,"vit_e_mg":0.259,"vit_k_ug":0.288,"thiamin_mg":0.067,"riboflavin_mg":0.11,"niacin_mg":13.2,"pantothenic_mg":0.927,
             "vit_b6_mg":0.576,"folate_ug":3.84,"vit_b12_ug":0.327,"choline_mg":81.9,
             "mufa_g":0.834,"pufa_g":0.518,"omega3_g":0.047,"ala_g":0.02,"omega6_g":0.437,"omega9_g":0.699,"epa_dha_mg":20.2,
             "histidine_g":0.9251,"isoleucine_g":1.5736,"leucine_g":2.2364,"lysine_g":2.5314,"methionine_g":0.8252,"cystine_g":0.3814,
             "phenylalanine_g":1.1826,"tyrosine_g":1.0058,"threonine_g":1.2585,"tryptophan_g":0.3478,"valine_g":1.4785},
   "portions":[{"label":"4 oz cooked","grams":112}]},
  {"name":"Flounder/sole, cooked","cat":"Seafood","form":"cooked",
   "usda":"Flatfish (flounder & sole species), cooked, dry heat (USDA FDC 174197). Very lean white fish.",
   "per100":{"kcal":86.0,"protein_g":15.24,"fat_g":2.37,"satfat_g":0.542,"mufa_g":0.657,"pufa_g":0.459,"transfat_g":0.014,"cholesterol_mg":56.0,"calcium_mg":25.0,"iron_mg":0.23,"magnesium_mg":22.0,"phosphorus_mg":309.0,"potassium_mg":197.0,"sodium_mg":363.0,"zinc_mg":0.39,"copper_mg":0.023,"manganese_mg":0.017,"selenium_ug":32.6,"vit_a_ug":12.0,"vit_e_mg":0.77,"vit_d_ug":3.5,"vit_k_ug":0.1,"thiamin_mg":0.026,"riboflavin_mg":0.025,"niacin_mg":1.278,"pantothenic_mg":0.227,"vit_b6_mg":0.115,"folate_ug":6.0,"vit_b12_ug":1.31,"choline_mg":79.9,"histidine_g":0.374,"isoleucine_g":0.754,"leucine_g":1.335,"lysine_g":1.561,"methionine_g":0.56,"cystine_g":0.183,"phenylalanine_g":0.624,"tyrosine_g":0.588,"threonine_g":0.719,"tryptophan_g":0.197,"valine_g":0.8,"carb_g":0,"fiber_g":0,"sugar_g":0,"omega3_g":0.37,"omega6_g":0.073,"ala_g":0.021,"omega9_g":0.439,"epa_dha_mg":300.0},
   "portions":[{"label":"1 fillet (~127g)","grams":127},{"label":"4 oz","grams":113}]},
  {"name":"Lobster, cooked","cat":"Seafood","form":"cooked",
   "usda":"Lobster, northern, cooked, moist heat (USDA FDC 174209). Very lean shellfish.",
   "per100":{"kcal":89,"protein_g":19,"fat_g":0.86,"carb_g":0,"fiber_g":0,"sugar_g":0,"satfat_g":0.2,"sodium_mg":486,"potassium_mg":230,"zinc_mg":3.5,"selenium_ug":42,
             "omega3_g":0.253,"ala_g":0.05,"epa_dha_mg":195},
   "portions":[{"label":"1 cup","grams":145},{"label":"4 oz","grams":113}]},
  {"name":"Octopus, cooked","cat":"Seafood","form":"cooked",
   "usda":"Octopus, common, cooked, moist heat (USDA FDC 174249). Lean, very high protein.",
   "per100":{"kcal":164,"protein_g":29.82,"fat_g":2.08,"carb_g":4.4,"fiber_g":0,"sugar_g":0,"satfat_g":0.46,"sodium_mg":460,"potassium_mg":630,"iron_mg":9.5,"vit_b12_ug":36,"omega3_g":0.382,"epa_dha_mg":314},
   "portions":[{"label":"4 oz","grams":113}]},
  {"name":"Wheat bran, crude","cat":"Grains & Starches","form":"","brands":"Bob's Red Mill",
   "usda":"Bob's Red Mill Wheat Bran (label 1/4 cup = 13g: 45 kcal, 2P, 0F, 9C, 5 fiber, 0 sugar, 0mg sodium; verified bobsredmill.com 2026-09, prior 15g = 50 kcal label in USDA FDC 2632580 + Open Food Facts). Magnesium from USDA SR 169722. A low-fat fiber tool to stir into oats or a bowl.",
   "per100":{"kcal":346.2,"protein_g":15.4,"fat_g":0.0,"carb_g":69.2,"fiber_g":38.5,"sugar_g":0.0,"satfat_g":0.0,"sodium_mg":0.0,"calcium_mg":84.6,"potassium_mg":1200.0,"magnesium_mg":611,"iron_mg":15.4},
   "portions":[{"label":"1/4 cup","grams":13},{"label":"2 tbsp","grams":6.5}]},
  {"name":"Garlic, raw","cat":"Vegetables","form":"raw","usda":"Garlic, raw (prebiotic allium, inulin/FOS)",
   "per100":{"kcal":149,"protein_g":6.4,"fat_g":0.5,"carb_g":33.1,"fiber_g":2.1,"sugar_g":1.0,"satfat_g":0.09,"sodium_mg":17,"calcium_mg":181,"iron_mg":1.7,"potassium_mg":401,"magnesium_mg":25,"vit_c_mg":31.2,"vit_b6_mg":1.235,"manganese_mg":1.672},
   "portions":[{"label":"1 clove","grams":3},{"label":"1 tbsp minced","grams":8}]},
  {"name":"Kefir, plain low-fat","cat":"Eggs & Dairy","form":"","brands":"Lifeway",
   "usda":"Kefir, plain low-fat cultured milk (live probiotic cultures). Lifeway Lowfat Plain Unsweetened label (1 cup = 110 kcal, 10P, 2F, 9C; verified USDA FDC 2418096 + Open Food Facts, 2026-09)",
   "per100":{"kcal":45.3,"protein_g":4.1,"fat_g":0.8,"carb_g":3.7,"fiber_g":0,"sugar_g":3.7,"satfat_g":0.6,"sodium_mg":51.4,"calcium_mg":160.5,"potassium_mg":156.4,"phosphorus_mg":100,"magnesium_mg":12,"zinc_mg":0.5,"riboflavin_mg":0.17,"vit_b12_ug":0.4,"vit_a_ug":20,"vit_d_ug":1.0},
   "portions":[{"label":"1 cup","grams":243},{"label":"1/2 cup","grams":122}]},
  {"name":"Sauerkraut (raw, live cultures)","cat":"Vegetables","form":"",
   "usda":"Sauerkraut, fermented raw/refrigerated (live cultures)",
   "per100":{"kcal":19,"protein_g":0.9,"fat_g":0.1,"carb_g":4.3,"fiber_g":2.9,"sugar_g":1.8,"satfat_g":0,"sodium_mg":661,"calcium_mg":30,"iron_mg":1.5,"potassium_mg":170,"vit_c_mg":15},
   "portions":[{"label":"2 tbsp","grams":30},{"label":"1/4 cup","grams":36}]},
  {"name":"Kimchi","cat":"Vegetables","form":"",
   "usda":"Kimchi, fermented (live cultures)",
   "per100":{"kcal":15,"protein_g":1.1,"fat_g":0.5,"carb_g":2.4,"fiber_g":1.6,"sugar_g":1.0,"satfat_g":0,"sodium_mg":498,"calcium_mg":33,"iron_mg":2.5,"potassium_mg":151,"vit_c_mg":18},
   "portions":[{"label":"2 tbsp","grams":30},{"label":"1/4 cup","grams":42}]},
  {"name":"Vegan kimchi","cat":"Vegetables","form":"",
   "usda":"Kimchi, vegan / plant-based (no animal ingredients; live cultures)",
   "per100":{"kcal":15,"protein_g":1.1,"fat_g":0.5,"carb_g":2.6,"fiber_g":1.6,"sugar_g":1.1,"satfat_g":0,"sodium_mg":480,"calcium_mg":33,"iron_mg":2.5,"potassium_mg":151,"vit_c_mg":18},
   "portions":[{"label":"2 tbsp","grams":30},{"label":"1/4 cup","grams":42}]},
  {"name":"Miso paste","cat":"Condiments & Misc","form":"",
   "usda":"Miso, fermented soybean paste (live cultures)",
   "per100":{"kcal":199,"protein_g":12.8,"fat_g":6.0,"carb_g":26.5,"fiber_g":5.4,"sugar_g":6.2,"satfat_g":1.0,"sodium_mg":3728,"calcium_mg":57,"iron_mg":2.5,"potassium_mg":210},
   "portions":[{"label":"1 tbsp","grams":18}]},
  {"name":"PBfit powdered peanut butter","cat":"Nuts & Seeds","form":"","brands":"PBfit, PB2",
   "usda":"Powdered peanut butter (PBfit / PB2 style, ~87% defatted; manufacturer label)",
   "per100":{"kcal":440,"protein_g":50.0,"fat_g":15.6,"carb_g":31.2,"fiber_g":12.5,"sugar_g":12.5,"satfat_g":3.1,"sodium_mg":562,"potassium_mg":700,"magnesium_mg":160,"iron_mg":3.8},
   "portions":[{"label":"2 tbsp","grams":16},{"label":"1 tbsp","grams":8}]},
  {"name":"Tofu, firm","id":"172475","cat":"Protein","form":"raw","brands":"Nasoya Organic Extra Firm",
   "usda":"Tofu, firm / extra firm, water-packed. Nasoya Organic Extra Firm Tofu (label 3 oz = 85g: 90 kcal, 9P, 4.5F, 0.5 sat, 3C, 1 fiber, 1 sugar, 5mg sodium; verified nasoya.com label + USDA FDC 1487112, 2026-09). Other micros and amino acids scaled from USDA SR 172475 by protein. Water, organic soybeans, calcium sulfate, magnesium chloride.",
   "per100":{"kcal":105.9,"protein_g":10.6,"fat_g":5.3,"carb_g":3.5,"fiber_g":1.2,"sugar_g":1.2,"satfat_g":0.6,"mufa_g":1.2,"pufa_g":2.9,"transfat_g":0,"cholesterol_mg":0,
             "sodium_mg":5.9,"calcium_mg":118,"iron_mg":1.69,"potassium_mg":82,"vit_d_ug":0,
             "magnesium_mg":35.6,"phosphorus_mg":116.6,"zinc_mg":0.964,"copper_mg":0.232,"manganese_mg":0.725,"selenium_ug":10.7,"vit_c_mg":0.123,
             "thiamin_mg":0.097,"riboflavin_mg":0.063,"niacin_mg":0.234,"pantothenic_mg":0.082,"vit_b6_mg":0.056,"folate_ug":17.8,
             "omega3_g":0.343,"ala_g":0.343,"omega6_g":2.557,"omega9_g":1.185,"epa_dha_mg":0,
             "histidine_g":0.2645,"isoleucine_g":0.5211,"leucine_g":0.8544,"lysine_g":0.542,"methionine_g":0.1295,"cystine_g":0.035,
             "phenylalanine_g":0.5125,"tyrosine_g":0.4303,"threonine_g":0.4818,"tryptophan_g":0.1442,"valine_g":0.534},
   "portions":[{"label":"3 oz","grams":85},{"label":"0.5 cup","grams":126},{"label":"1 package (14 oz)","grams":397}]},
  {"name":"Tofu, silken","cat":"Protein","form":"",
   "usda":"Tofu, silken / soft (USDA)",
   "per100":{"kcal":52,"protein_g":4.8,"fat_g":2.7,"carb_g":2.0,"fiber_g":0.2,"sugar_g":1.0,"satfat_g":0.4,"sodium_mg":4,"calcium_mg":32,"iron_mg":1.1,"potassium_mg":150,"magnesium_mg":27},
   "portions":[{"label":"1/2 cup","grams":124},{"label":"3 oz","grams":85}]},
  {"name":"Pumpkin, canned","cat":"Vegetables","form":"canned",
   "usda":"Pumpkin, canned, without salt (USDA)",
   "per100":{"kcal":34,"protein_g":1.1,"fat_g":0.28,"carb_g":8.1,"fiber_g":2.9,"sugar_g":3.3,"satfat_g":0.15,"sodium_mg":5,"potassium_mg":206,"calcium_mg":26,"iron_mg":1.4,"vit_a_ug":778,"vit_c_mg":4.2},
   "portions":[{"label":"1/2 cup","grams":123},{"label":"1 cup","grams":245}]},
  {"name":"Pickles, dill","cat":"Vegetables","form":"",
   "usda":"Pickles, cucumber, dill (USDA)",
   "per100":{"kcal":12,"protein_g":0.5,"fat_g":0.2,"carb_g":2.6,"fiber_g":1.0,"sugar_g":1.3,"satfat_g":0,"sodium_mg":1208,"potassium_mg":75,"vit_k_ug":47},
   "portions":[{"label":"1 spear","grams":35},{"label":"1 medium","grams":65}]},
  {"name":"Nutritional yeast","cat":"Condiments & Misc","form":"",
   "usda":"Nutritional yeast, fortified flakes (manufacturer label)",
   "per100":{"kcal":345,"protein_g":45.0,"fat_g":5.0,"carb_g":36.0,"fiber_g":21.0,"sugar_g":0,"satfat_g":0.8,"sodium_mg":150,"potassium_mg":2000,"iron_mg":5,"zinc_mg":25,"vit_b6_mg":17,"thiamin_mg":40,"riboflavin_mg":38,"niacin_mg":250,"folate_ug":2400,"vit_b12_ug":480},
   "portions":[{"label":"2 tbsp","grams":10},{"label":"1 tbsp","grams":5}]},
  {"name":"Seaweed snack, roasted","cat":"Vegetables","form":"",
   "usda":"Roasted seaweed snack, oil-roasted nori (typical gimMe/SeaSnax label; ~1g protein, ~70mg sodium per 5g pack). Eaten in tiny amounts; per-100g is a label estimate.",
   "per100":{"kcal":520,"protein_g":26.0,"fat_g":36.0,"carb_g":30.0,"fiber_g":5.0,"sugar_g":0,"satfat_g":4.0,"sodium_mg":1400,"potassium_mg":1600,"iron_mg":18,"calcium_mg":150,"vit_a_ug":520,"vit_c_mg":35},
   "portions":[{"label":"1 pack (5g)","grams":5},{"label":"2 packs","grams":10}]},
  {"name":"Nori sheets","cat":"Vegetables","form":"","brands":"any plain sushi nori (not the oiled snack packs)",
   "usda":"Sushi nori, plain roasted seaweed sheets (label 1 sheet = 2.5 g: 5 kcal, 1P, 0F, 1C, 1 fiber; USDA Branded 1862744 and 2488997, read 2026-10-02)",
   "per100":{"kcal":200,"protein_g":40.0,"fat_g":0,"carb_g":40.0,"fiber_g":40.0,"sugar_g":0,"satfat_g":0,"sodium_mg":120},
   "portions":[{"label":"1 sheet","grams":2.5}]},
  {"name":"Turkey pepperoni","cat":"Protein","form":"","brands":"Hormel Turkey Pepperoni, Great Value",
   "usda":"Hormel Turkey Pepperoni (label 17 slices = 30 g: 70 kcal, 9P, 4F, 0C, 570 mg sodium; USDA Branded 2595836, read 2026-10-02)",
   "per100":{"kcal":233,"protein_g":30.0,"fat_g":13.3,"carb_g":0,"fiber_g":0,"sugar_g":0,"satfat_g":5.0,"sodium_mg":1900},
   "portions":[{"label":"1 slice","grams":1.8},{"label":"17 slices","grams":30}]},
  {"name":"Ramen noodles, dry","cat":"Grains & Starches","form":"dry","brands":"Lotus Foods Millet & Brown Rice Ramen (plain noodle cakes, not instant ramen)",
   "usda":"Lotus Foods Millet & Brown Rice Ramen noodle cakes (label 1/2 cake = 35 g: 120 kcal, 4P, 1.5F, 23C, 2 fiber, 0 mg sodium; USDA Branded 2395211, read 2026-10-05)",
   "per100":{"kcal":343,"protein_g":11.4,"fat_g":4.29,"carb_g":65.7,"fiber_g":5.7,"sugar_g":0,"satfat_g":0,"sodium_mg":0,"potassium_mg":483,"iron_mg":2.86,"calcium_mg":74},
   "portions":[{"label":"1 cake","grams":70}]},
  {"name":"Sugar-free gelatin, prepared","cat":"Sweet Treats & Snacks","form":"",
   "usda":"Sugar-free gelatin dessert (Jell-O style), prepared with water (label)",
   "per100":{"kcal":8,"protein_g":1.7,"fat_g":0,"carb_g":0,"fiber_g":0,"sugar_g":0,"satfat_g":0,"sodium_mg":42},
   "portions":[{"label":"1/2 cup","grams":117},{"label":"1 cup","grams":234}]},
  {"name":"Sugar-free instant pudding mix, dry","cat":"Condiments & Misc","form":"dry",
   "usda":"Sugar-free fat-free instant pudding mix, dry powder (label)",
   "per100":{"kcal":286,"protein_g":0,"fat_g":0,"carb_g":71,"fiber_g":0,"sugar_g":0,"satfat_g":0,"sodium_mg":3857},
   "portions":[{"label":"1 serving dry","grams":8}]},
  {"name":"Cheese, reduced-fat cheddar","cat":"Eggs & Dairy","form":"","brands":"Tillamook",
   "usda":"Cheese, cheddar, reduced fat (2% milk; label)",
   "per100":{"kcal":282,"protein_g":24.0,"fat_g":18.0,"carb_g":6.0,"fiber_g":0,"sugar_g":1.0,"satfat_g":11.0,"sodium_mg":700,"calcium_mg":700,"phosphorus_mg":540,"zinc_mg":3.5,"selenium_ug":14,"riboflavin_mg":0.35,"vit_b12_ug":0.9,"vit_a_ug":240},
   "portions":[{"label":"1 slice","grams":20},{"label":"1 oz","grams":28}]},
  {"name":"Mayonnaise, light","cat":"Condiments & Misc","form":"","brands":"Hellmann's Light",
   "usda":"Mayonnaise, light / reduced-fat (label)",
   "per100":{"kcal":233,"protein_g":0.5,"fat_g":23.3,"carb_g":6.7,"fiber_g":0,"sugar_g":0,"satfat_g":3.5,"sodium_mg":733},
   "portions":[{"label":"1 tbsp","grams":15}]},
  {"name":"BBQ sauce","cat":"Condiments & Misc","form":"",
   "usda":"Barbecue sauce (USDA)",
   "per100":{"kcal":172,"protein_g":0.6,"fat_g":0.6,"carb_g":40.8,"fiber_g":0.9,"sugar_g":33.2,"satfat_g":0.1,"sodium_mg":1027,"potassium_mg":230},
   "portions":[{"label":"1 tbsp","grams":17},{"label":"2 tbsp","grams":34}]},
  {"name":"Parmesan cheese, shredded","cat":"Eggs & Dairy","form":"","brands":"BelGioioso",
   "usda":"Cheese, parmesan, shredded",
   "per100":{"kcal":415,"protein_g":37.86,"fat_g":27.34,"carb_g":3.41,"fiber_g":0,"sugar_g":0.9,"satfat_g":17.37,"sodium_mg":1696,"calcium_mg":1100,"phosphorus_mg":730,"zinc_mg":3.8,"selenium_ug":22,"riboflavin_mg":0.39,"vit_b12_ug":1.2,"vit_a_ug":200,"magnesium_mg":44,"iron_mg":0.9},
   "portions":[{"label":"1 tbsp","grams":5},{"label":"1 oz","grams":28}]},
  {"name":"Tzatziki (Greek yogurt sauce)","cat":"Condiments & Misc","form":"","brands":"Trader Joe's",
   "usda":"Tzatziki, Greek yogurt-cucumber-garlic sauce (label), Greek/Mediterranean",
   "per100":{"kcal":107,"protein_g":4,"fat_g":7.5,"carb_g":5,"fiber_g":0,"sugar_g":3.5,"satfat_g":3.0,"sodium_mg":320,"calcium_mg":80},
   "portions":[{"label":"2 tbsp","grams":30}]},
  {"name":"Greek yogurt ranch dressing","cat":"Condiments & Misc","form":"","brands":"Bolthouse Farms",
   "usda":"Greek-yogurt ranch dressing (label), lighter ranch, also a sour-cream/mayo substitute",
   "per100":{"kcal":167,"protein_g":3.3,"fat_g":13.3,"carb_g":10,"fiber_g":0,"sugar_g":6.7,"satfat_g":2.0,"sodium_mg":867},
   "portions":[{"label":"2 tbsp","grams":30}]},
  {"name":"Teriyaki sauce, sugar-free","cat":"Condiments & Misc","form":"","brands":"G Hughes",
   "usda":"Sugar-free teriyaki sauce (G Hughes label), Asian glaze, no added sugar",
   "per100":{"kcal":33,"protein_g":0,"fat_g":0,"carb_g":7,"fiber_g":0,"sugar_g":0,"satfat_g":0,"sodium_mg":1600},
   "portions":[{"label":"1 tbsp","grams":18}]},
  {"name":"Coconut aminos","cat":"Condiments & Misc","form":"","brands":"Bragg, Coconut Secret",
   "usda":"Coconut aminos (soy-free soy-sauce alternative; label)",
   "per100":{"kcal":100,"protein_g":0,"fat_g":0,"carb_g":20,"fiber_g":0,"sugar_g":20,"satfat_g":0,"sodium_mg":1800},
   "portions":[{"label":"1 tbsp","grams":15}]},
  {"name":"Dijon mustard","cat":"Condiments & Misc","form":"","brands":"Grey Poupon",
   "usda":"Dijon mustard (label)",
   "per100":{"kcal":66,"protein_g":4,"fat_g":4,"carb_g":6,"fiber_g":4,"sugar_g":2,"satfat_g":0.3,"sodium_mg":2400},
   "portions":[{"label":"1 tsp","grams":5},{"label":"1 tbsp","grams":15}]},
  {"name":"Spicy brown mustard","cat":"Condiments & Misc","form":"","brands":"Gulden's, French's",
   "usda":"Spicy brown mustard (label)",
   "per100":{"kcal":70,"protein_g":4,"fat_g":4,"carb_g":6,"fiber_g":4,"sugar_g":1,"satfat_g":0.3,"sodium_mg":1300},
   "portions":[{"label":"1 tsp","grams":5}]},
  {"name":"Salsa verde (tomatillo)","cat":"Condiments & Misc","form":"","brands":"Herdez, La Costena",
   "usda":"Salsa verde, tomatillo-based (label), Mexican green salsa",
   "per100":{"kcal":32,"protein_g":0,"fat_g":0,"carb_g":6.5,"fiber_g":0,"sugar_g":3.2,"satfat_g":0,"sodium_mg":742},
   "portions":[{"label":"2 tbsp","grams":30}]},
  {"name":"Pico de gallo","cat":"Condiments & Misc","form":"","brands":"fresh / store-made",
   "usda":"Pico de gallo, fresh tomato-onion-cilantro salsa (label), Mexican",
   "per100":{"kcal":25,"protein_g":1.0,"fat_g":0.2,"carb_g":5.0,"fiber_g":1.5,"sugar_g":3.0,"satfat_g":0,"sodium_mg":200},
   "portions":[{"label":"2 tbsp","grams":30}]},
  {"name":"Hot sauce, cayenne (Frank's-style)","cat":"Condiments & Misc","form":"","brands":"Frank's RedHot, Texas Pete",
   "usda":"Cayenne pepper hot sauce, vinegar-based (label), buffalo/Louisiana style, near-zero calorie",
   "per100":{"kcal":11,"protein_g":0.5,"fat_g":0.37,"carb_g":1.75,"fiber_g":0.3,"sugar_g":0.9,"satfat_g":0,"sodium_mg":2643},
   "portions":[{"label":"1 tsp","grams":5},{"label":"1 tbsp","grams":15}]},
  {"name":"Sugar-free maple syrup","cat":"Condiments & Misc","form":"","brands":"ChocZero, Lakanto",
   "usda":"Sugar-free maple syrup, monkfruit/fiber sweetened (label; NET carbs shown)",
   "per100":{"kcal":160,"protein_g":0,"fat_g":0,"carb_g":75,"fiber_g":70,"sugar_g":0,"satfat_g":0,"sodium_mg":25},
   "portions":[{"label":"1 tbsp","grams":20},{"label":"2 tbsp","grams":40}]},
  {"name":"Sugar-free chocolate syrup","cat":"Condiments & Misc","form":"","brands":"ChocZero",
   "usda":"Sugar-free chocolate syrup (label; NET carbs shown)",
   "per100":{"kcal":176,"protein_g":0,"fat_g":0,"carb_g":71,"fiber_g":67,"sugar_g":0,"satfat_g":0,"sodium_mg":24},
   "portions":[{"label":"1 tbsp","grams":18}]},
  {"name":"Sugar-free fruit jam","cat":"Condiments & Misc","form":"","brands":"Smucker's Sugar Free",
   "usda":"No-sugar-added fruit preserves (label; NET carbs shown)",
   "per100":{"kcal":60,"protein_g":0,"fat_g":0,"carb_g":25,"fiber_g":20,"sugar_g":5,"satfat_g":0,"sodium_mg":0},
   "portions":[{"label":"1 tbsp","grams":16}]},
  {"name":"Dark chocolate chips, no sugar added","cat":"Sweet Treats & Snacks","form":"","brands":"Lily's",
   "usda":"No-sugar-added dark chocolate chips, stevia/erythritol sweetened (label; NET carbs)",
   "per100":{"kcal":357,"protein_g":7.1,"fat_g":32.1,"carb_g":28.5,"fiber_g":21.4,"sugar_g":0,"satfat_g":21.4,"sodium_mg":0},
   "portions":[{"label":"1 tbsp","grams":15},{"label":"1 oz","grams":28}]},
  {"name":"Cinnamon, ground","cat":"Condiments & Misc","form":"","usda":"Spices, cinnamon, ground (USDA)",
   "per100":{"kcal":247,"protein_g":4.0,"fat_g":1.2,"carb_g":81.0,"fiber_g":53.0,"sugar_g":2.2,"satfat_g":0.3,"sodium_mg":10,"calcium_mg":1002,"iron_mg":8.3,"manganese_mg":17},
   "portions":[{"label":"1 tsp","grams":2.6}]},
  {"name":"Matcha green tea powder","cat":"Condiments & Misc","form":"","usda":"Matcha, culinary green tea powder (label; used in tiny amounts)",
   "per100":{"kcal":347,"protein_g":27.4,"fat_g":6.5,"carb_g":44.7,"fiber_g":38,"sugar_g":0,"satfat_g":0,"sodium_mg":6,"potassium_mg":2700,"calcium_mg":420,"iron_mg":17,"magnesium_mg":230,"vit_c_mg":60,"vit_a_ug":290},
   "portions":[{"label":"1 tsp","grams":2}]},
  {"name":"Medjool dates","cat":"Fruits","form":"","brands":"",
   "usda":"Dates, medjool (USDA), whole-food sweetener for no-bake desserts",
   "per100":{"kcal":277,"protein_g":1.8,"fat_g":0.2,"carb_g":75.0,"fiber_g":6.7,"sugar_g":66.0,"satfat_g":0,"sodium_mg":1,"potassium_mg":696,"magnesium_mg":54,"calcium_mg":64,"iron_mg":0.9,"copper_mg":0.36,"manganese_mg":0.3,"vit_b6_mg":0.25,"phosphorus_mg":62,"folate_ug":15},
   "portions":[{"label":"1 date","grams":24},{"label":"2 dates","grams":48}]},
  {"name":"Gochujang (Korean chili paste)","cat":"Condiments & Misc","form":"","brands":"Chung Jung One, Annie Chun's",
   "usda":"Chung Jung One Sunchang Gochujang label, 1 Tbsp (20g) = 40 kcal (USDA FDC Branded 2113732)",
   "per100":{"kcal":200,"protein_g":5,"fat_g":0,"carb_g":45,"fiber_g":5,"sugar_g":15,"satfat_g":0,"sodium_mg":2400,"iron_mg":3.6},
   "portions":[{"label":"1 tbsp","grams":20}]},
  {"name":"Chipotle in adobo","cat":"Condiments & Misc","form":"","brands":"San Marcos",
   "per100":{"kcal":67,"protein_g":1.5,"fat_g":1,"carb_g":13.3,"fiber_g":3.5,"sugar_g":6.7,"satfat_g":0.2,"sodium_mg":800},
   "portions":[{"label":"1 tbsp","grams":15}]},
  {"name":"Enchilada sauce, red","cat":"Condiments & Misc","form":"","brands":"Las Palmas",
   "per100":{"kcal":25,"protein_g":1.7,"fat_g":0.8,"carb_g":5,"fiber_g":1.7,"sugar_g":3.3,"satfat_g":0.1,"sodium_mg":617},
   "portions":[{"label":"1/4 cup","grams":60}]},
  {"name":"Ponzu sauce","cat":"Condiments & Misc","form":"","brands":"Kikkoman, Marukan",
   "per100":{"kcal":67,"protein_g":3,"fat_g":0,"carb_g":13,"fiber_g":0,"sugar_g":7,"satfat_g":0,"sodium_mg":3200},
   "portions":[{"label":"1 tbsp","grams":18}]},
  {"name":"Harissa paste","cat":"Condiments & Misc","form":"","brands":"Mina",
   "per100":{"kcal":67,"protein_g":0,"fat_g":3.3,"carb_g":6.7,"fiber_g":0,"sugar_g":0,"satfat_g":0.3,"sodium_mg":533},
   "portions":[{"label":"1 tbsp","grams":15}]},
  {"name":"Chimichurri sauce","cat":"Condiments & Misc","form":"","brands":"fresh / store-made",
   "per100":{"kcal":366,"protein_g":1.5,"fat_g":37,"carb_g":3.3,"fiber_g":1.5,"sugar_g":1,"satfat_g":5.5,"sodium_mg":800},
   "portions":[{"label":"1 tbsp","grams":15}]},
  {"name":"Light peanut sauce (PB powder)","cat":"Condiments & Misc","form":"","brands":"homemade (PB2-based)",
   "per100":{"kcal":145,"protein_g":9,"fat_g":4,"carb_g":14,"fiber_g":3,"sugar_g":6,"satfat_g":1.0,"sodium_mg":520},
   "portions":[{"label":"2 tbsp","grams":30}]},

  {"name":"Shirataki noodles (konjac)","cat":"Grains & Starches","form":"","brands":"konjac",
   "usda":"Glucomannan konjac 'miracle' noodle (manufacturer label; ~200g drained bag)",
   "per100":{"kcal":10,"protein_g":0.2,"fat_g":0,"carb_g":3.0,"fiber_g":3.0,"sugar_g":0,"satfat_g":0,"sodium_mg":10,"calcium_mg":25},
   "portions":[{"label":"1 bag (drained)","grams":200},{"label":"1 cup","grams":113}]},
  {"name":"Riced cauliflower, cooked","cat":"Vegetables","form":"cooked","brands":"",
   "usda":"Cauliflower riced and cooked (a dedicated white-rice swap, ~25 kcal vs ~205/cup rice)",
   "per100":{"kcal":25,"protein_g":1.9,"fat_g":0.5,"carb_g":5.0,"fiber_g":2.3,"sugar_g":2.0,"satfat_g":0.1,"sodium_mg":30,"potassium_mg":300,"vit_c_mg":40},
   "portions":[{"label":"1 cup","grams":155},{"label":"1 serving","grams":200}]},
  {"name":"Chicken broth, low-sodium","cat":"Condiments & Misc","form":"","brands":"",
   "usda":"Low-sodium chicken broth (soup-first volume lever; ~4 kcal per cup)",
   "per100":{"kcal":4,"protein_g":0.9,"fat_g":0.1,"carb_g":0.4,"fiber_g":0,"sugar_g":0,"satfat_g":0,"sodium_mg":95,"potassium_mg":40},
   "portions":[{"label":"1 cup","grams":240}]},
  {"name":"Bone broth, chicken","cat":"Condiments & Misc","form":"","brands":"",
   "usda":"Chicken bone broth (~8-10g protein per cup of mostly warm water; appetite-blunting sipper)",
   "per100":{"kcal":17,"protein_g":4.0,"fat_g":0.2,"carb_g":0,"fiber_g":0,"sugar_g":0,"satfat_g":0.1,"sodium_mg":120,"calcium_mg":10},
   "portions":[{"label":"1 cup","grams":240}]},
  {"name":"Daikon radish, raw","cat":"Vegetables","form":"raw","brands":"",
   "usda":"Daikon (white radish), raw, ~94% water, shredded into slaws/bowls or noodle ribbons",
   "per100":{"kcal":18,"protein_g":0.6,"fat_g":0.1,"carb_g":4.0,"fiber_g":1.6,"sugar_g":2.5,"satfat_g":0,"sodium_mg":21,"potassium_mg":227,"vit_c_mg":22},
   "portions":[{"label":"1 cup, sliced","grams":116}]},
  {"name":"Radish, raw","cat":"Vegetables","form":"raw","brands":"",
   "usda":"Red radish, raw, ~95% water, crunchy chip/cracker replacement and bowl topper",
   "per100":{"kcal":16,"protein_g":0.7,"fat_g":0.1,"carb_g":3.4,"fiber_g":1.6,"sugar_g":1.9,"satfat_g":0,"sodium_mg":39,"potassium_mg":233,"vit_c_mg":14.8},
   "portions":[{"label":"1 cup, sliced","grams":116}]},
  {"name":"Jicama, raw","cat":"Vegetables","form":"raw","brands":"",
   "usda":"Jicama, raw, ~90% water with high 4.9g fiber/100g, crisp sticks for dips or slaw base (USDA FDC 170073)",
   "per100":{"kcal":38.0,"protein_g":0.72,"fat_g":0.09,"carb_g":8.82,"fiber_g":4.9,"sugar_g":1.8,"satfat_g":0.021,"mufa_g":0.005,"pufa_g":0.043,"calcium_mg":12.0,"iron_mg":0.6,"magnesium_mg":12.0,"phosphorus_mg":18.0,"potassium_mg":150.0,"sodium_mg":4.0,"zinc_mg":0.16,"copper_mg":0.048,"manganese_mg":0.06,"selenium_ug":0.7,"vit_a_ug":1.0,"vit_c_mg":20.2,"vit_e_mg":0.46,"vit_k_ug":0.3,"thiamin_mg":0.02,"riboflavin_mg":0.029,"niacin_mg":0.2,"pantothenic_mg":0.135,"vit_b6_mg":0.042,"folate_ug":12.0,"choline_mg":13.6,"histidine_g":0.019,"isoleucine_g":0.016,"leucine_g":0.025,"lysine_g":0.026,"methionine_g":0.007,"cystine_g":0.006,"phenylalanine_g":0.017,"tyrosine_g":0.012,"threonine_g":0.018,"valine_g":0.022,"omega3_g":0.014,"omega6_g":0.029,"ala_g":0.014,"omega9_g":0.005},
   "portions":[{"label":"1 cup, sliced","grams":120}]},
  {"name":"Cabbage, raw","cat":"Vegetables","form":"raw","brands":"",
   "usda":"Green cabbage, raw (slaw/taco volume; cheap, crunchy, ~25 kcal/100g)",
   "per100":{"kcal":25,"protein_g":1.3,"fat_g":0.1,"carb_g":5.8,"fiber_g":2.5,"sugar_g":3.2,"satfat_g":0,"sodium_mg":18,"potassium_mg":170,"vit_c_mg":36.6,"vit_k_ug":76},
   "portions":[{"label":"1 cup, shredded","grams":70},{"label":"1 cup, chopped","grams":89}]},
  {"name":"Iceberg lettuce, raw","cat":"Vegetables","form":"raw","brands":"",
   "usda":"Iceberg lettuce, raw (lettuce-wrap / bulk-the-bowl green; ~14 kcal/100g)",
   "per100":{"kcal":14,"protein_g":0.9,"fat_g":0.1,"carb_g":3.0,"fiber_g":1.2,"sugar_g":2.0,"satfat_g":0,"sodium_mg":10,"potassium_mg":141,"vit_k_ug":24},
   "portions":[{"label":"1 cup, shredded","grams":57},{"label":"1 cup, chopped","grams":72}]},

  {"name":"Chicken leg quarters, roasted (meat only)","cat":"Protein","form":"cooked","brands":"",
   "usda":"Chicken leg quarter, roasted, meat only (cheapest animal protein per dollar)",
   "per100":{"kcal":184,"protein_g":24.0,"fat_g":9.2,"carb_g":0,"fiber_g":0,"sugar_g":0,"satfat_g":2.5,"sodium_mg":90,"potassium_mg":230,"iron_mg":1.1,"zinc_mg":2.4},
   "portions":[{"label":"1 leg quarter (meat only)","grams":140},{"label":"3 oz","grams":85}]},
  {"name":"Mackerel, jack, canned, drained","cat":"Seafood","form":"canned","brands":"",
   "usda":"Jack mackerel, canned, drained (cheap omega-3 fish; ~1.3g EPA+DHA/100g)",
   "per100":{"kcal":156,"protein_g":23.2,"fat_g":6.3,"carb_g":0,"fiber_g":0,"sugar_g":0,"satfat_g":1.8,"sodium_mg":379,"calcium_mg":241,"omega3_g":1.5,"epa_dha_mg":1300,"vit_b12_ug":5.4,"selenium_ug":44,"phosphorus_mg":240,"vit_d_ug":9,"zinc_mg":1.1,"niacin_mg":6,"magnesium_mg":27},
   "portions":[{"label":"3 oz","grams":85},{"label":"1/2 cup","grams":80}]},
  {"name":"Chicken breast, canned, drained","cat":"Protein","form":"canned","brands":"",
   "usda":"Canned chicken breast, drained (shelf-stable, cheap lean protein)",
   "per100":{"kcal":162,"protein_g":28.0,"fat_g":6.0,"carb_g":0,"fiber_g":0,"sugar_g":0,"satfat_g":1.7,"sodium_mg":400,"potassium_mg":150},
   "portions":[{"label":"3 oz","grams":85},{"label":"1 can","grams":142}]},
  {"name":"Nonfat dry milk powder","cat":"Eggs & Dairy","form":"","brands":"",
   "usda":"Nonfat dry milk powder (cheap protein top-up; 36g protein/100g, shelf-stable)",
   "per100":{"kcal":362,"protein_g":36.2,"fat_g":0.8,"carb_g":52.0,"fiber_g":0,"sugar_g":52.0,"satfat_g":0.5,"sodium_mg":535,"calcium_mg":1257,"potassium_mg":1794,"phosphorus_mg":985,"magnesium_mg":110,"zinc_mg":4.1,"riboflavin_mg":1.8,"vit_b12_ug":4.0,"vit_a_ug":350,"vit_d_ug":6.2,"thiamin_mg":0.35,"vit_b6_mg":0.3,"folate_ug":50,"selenium_ug":27,"choline_mg":89},
   "portions":[{"label":"1/4 cup","grams":30},{"label":"2 tbsp","grams":15}]},
  {"name":"TVP (textured soy protein), dry","cat":"Protein","form":"dry","brands":"",
   "usda":"Textured soy protein (TVP), dry (cheapest high-protein high-fiber plant protein; rehydrate 1:1)",
   "per100":{"kcal":366,"protein_g":51.1,"fat_g":1.2,"carb_g":32.9,"fiber_g":17.5,"sugar_g":11.0,"satfat_g":0.2,"sodium_mg":3,"iron_mg":6.0,"potassium_mg":1500,"phosphorus_mg":700,"magnesium_mg":290,"zinc_mg":5.0,"copper_mg":2.9,"folate_ug":305,"calcium_mg":350},
   "portions":[{"label":"1/4 cup dry","grams":25},{"label":"2 tbsp dry","grams":12}]},
  {"name":"Tuna, light, canned in oil, drained","cat":"Seafood","form":"canned","brands":"",
   "usda":"Light tuna, canned in oil, drained (budget protein; more fat than water-packed; EPA+DHA from USDA FDC 173708)",
   "per100":{"kcal":186,"protein_g":26.5,"fat_g":8.2,"carb_g":0,"fiber_g":0,"sugar_g":0,"satfat_g":1.5,"sodium_mg":354,"omega3_g":0.202,"ala_g":0.074,"epa_dha_mg":128},
   "portions":[{"label":"3 oz","grams":85},{"label":"1 can","grams":142}]},

  {"name":"Pea & rice protein powder","cat":"Protein","form":"","brands":"Orgain Organic Protein Plant Based, Vanilla Bean",
   "usda":"Vegan pea + rice protein powder. Orgain Organic Protein Plant Based, vanilla flavor (label 2 scoops = 46g: 150 kcal, 21P, 3.5F, 15C, 4 fiber, <1g sugar, 390mg sodium; verified orgain.com label + Open Food Facts 851770003254, 2026-09)",
   "per100":{"kcal":326.1,"protein_g":45.7,"fat_g":7.6,"carb_g":32.6,"fiber_g":8.7,"sugar_g":1.1,"satfat_g":1.1,"sodium_mg":847.8,"calcium_mg":130.4,"iron_mg":14.13,"potassium_mg":217.4},
   "portions":[{"label":"1 scoop","grams":23},{"label":"2 scoops","grams":46}]},
  {"name":"Whey protein powder","cat":"Protein","form":"","brands":"Optimum Nutrition Gold Standard, Ekkovision, Ryse Loaded",
   "usda":"Whey protein (isolate + concentrate), per-100g from brand labels: macros from the Ekkovision Whey label (34g scoop), calcium, potassium, sodium and cholesterol from the Gold Standard 100% Whey label (USDA FDC Branded 2508555)",
   "per100":{"kcal":382,"protein_g":76.5,"fat_g":2.9,"carb_g":8.8,"fiber_g":0.5,"sugar_g":5.9,"satfat_g":1.5,
             "sodium_mg":338.7,"calcium_mg":419.4,"potassium_mg":483.9,"phosphorus_mg":581,"zinc_mg":8.72,"cholesterol_mg":112.9,
             "leucine_g":8.03,"lysine_g":7.27,"isoleucine_g":4.59,"valine_g":4.36,"threonine_g":5.20,"methionine_g":1.61,"cystine_g":1.84,"phenylalanine_g":2.30,"tyrosine_g":2.60,"tryptophan_g":1.53,"histidine_g":1.38},
   "portions":[{"label":"1 scoop","grams":34},{"label":"2 scoops","grams":68}]},
  {"name":"Granola","cat":"Grains & Starches","form":"","brands":"Bear Naked, Nature Valley, Quaker, store brand",
   "usda":"Cereal, granola (USDA FDC 2708461)","per100":{"kcal":420,"protein_g":9.82,"fat_g":13.0,"carb_g":67.4,"fiber_g":7.4,"sugar_g":22.2,"satfat_g":1.34,"sodium_mg":161,"iron_mg":3.4,"potassium_mg":330,"magnesium_mg":90},
   "portions":[{"label":"1/4 cup","grams":30},{"label":"1/2 cup","grams":61}]},
  {"name":"Granola, low-fat","cat":"Grains & Starches","form":"","brands":"Kellogg's Low Fat Granola",
   "usda":"Kellogg's Low Fat Granola without raisins (USDA FDC 751956)","per100":{"kcal":389,"protein_g":8.7,"fat_g":5.7,"carb_g":80.9,"fiber_g":7.0,"sugar_g":28.3,"satfat_g":1.4,"sodium_mg":257},
   "portions":[{"label":"1/2 cup","grams":52}]},
  {"name":"Granola, high-protein","cat":"Grains & Starches","form":"","brands":"Magic Spoon, Purely Elizabeth Protein, Nature's Path Protein",
   "usda":"High-protein granola (Magic Spoon PB label; the lean high-protein crunch option)","per100":{"kcal":450,"protein_g":23.3,"fat_g":25.0,"carb_g":31.7,"fiber_g":11.7,"sugar_g":3.3,"satfat_g":3.5,"sodium_mg":230,"calcium_mg":80},
   "portions":[{"label":"1/3 cup","grams":30},{"label":"2/3 cup","grams":60}]},
  {"name":"Chickpea pasta, cooked","cat":"Grains & Starches","form":"cooked","brands":"Banza",
   "usda":"Banza chickpea pasta, cooked (dry label 56g=190kcal/11P/35C/5fib/3F; 2.36x cooked yield, 56g dry -> ~132g cooked)","per100":{"kcal":144,"protein_g":8.3,"fat_g":2.3,"carb_g":26.5,"fiber_g":3.8,"sugar_g":0.6,"satfat_g":0.3,"sodium_mg":15,"iron_mg":3.0,"potassium_mg":210,"folate_ug":40,"magnesium_mg":45,"phosphorus_mg":110,"zinc_mg":1.0,"copper_mg":0.25,"manganese_mg":0.7},
   "portions":[{"label":"1 cup cooked","grams":132}]},
  {"name":"Edamame pasta, cooked","cat":"Grains & Starches","form":"cooked","brands":"Explore Cuisine",
   "usda":"Explore Cuisine organic edamame spaghetti, cooked (dry label 56g=180kcal/24P/20C/13fib/4F; 2.36x cooked yield, 56g dry -> ~132g cooked)","per100":{"kcal":136,"protein_g":18.2,"fat_g":3.0,"carb_g":15.1,"fiber_g":9.8,"sugar_g":1.5,"satfat_g":0.4,"sodium_mg":5,"iron_mg":5.3,"potassium_mg":954,"calcium_mg":106,"magnesium_mg":106},
   "portions":[{"label":"1 cup cooked","grams":132}]},
  {"name":"Beef, ground 97/3, cooked","cat":"Protein","form":"cooked","brands":"97% lean ground beef",
   "usda":"Beef, ground, 97% lean / 3% fat, cooked (USDA SR Legacy)","per100":{"kcal":144,"protein_g":26.0,"fat_g":3.5,"carb_g":0,"fiber_g":0,"sugar_g":0,"satfat_g":1.5,"sodium_mg":69,"calcium_mg":7,"iron_mg":2.6,"zinc_mg":5.8,"vit_b12_ug":2.4},
   "portions":[{"label":"3 oz","grams":85},{"label":"4 oz","grams":113}]},
  {"name":"Mozzarella, fat-free","cat":"Eggs & Dairy","form":"","brands":"Kraft Fat Free shredded mozzarella",
   "usda":"Cheese, nonfat / fat-free mozzarella. Kraft Fat Free shredded mozzarella label (1/4 cup = 28g: 45 kcal, 9P, 0F, 2C; verified USDA FDC 2599712 + Open Food Facts, 2026-09); micros from USDA SR Legacy","per100":{"kcal":160.7,"protein_g":32.1,"fat_g":0,"carb_g":7.1,"fiber_g":0,"sugar_g":0,"satfat_g":0,"sodium_mg":1000,"calcium_mg":892.9,"cholesterol_mg":17.9,"phosphorus_mg":460,"zinc_mg":3.0,"selenium_ug":16,"riboflavin_mg":0.3,"vit_b12_ug":0.9,"vit_a_ug":130,"magnesium_mg":11},
   "portions":[{"label":"1/4 cup shredded","grams":28},{"label":"1 oz","grams":28}]},
  {"name":"Bran cereal, high-fiber (Fiber One)","cat":"Grains & Starches","form":"","brands":"General Mills Fiber One Original Bran",
   "usda":"General Mills Fiber One Original Bran (label 40g serving, verified)","per100":{"kcal":225.0,"protein_g":7.5,"fat_g":2.5,"carb_g":82.5,"fiber_g":45.0,"sugar_g":1.2,"satfat_g":0,"sodium_mg":350},
   "portions":[{"label":"2/3 cup","grams":40},{"label":"2 tbsp (sprinkle)","grams":12}]},
  {"name":"All-Bran cereal","cat":"Grains & Starches","form":"","brands":"Kellogg's All-Bran Original",
   "usda":"Kellogg's All-Bran Original (label 41g serving, verified)","per100":{"kcal":292.7,"protein_g":12.2,"fat_g":2.4,"carb_g":85.4,"fiber_g":29.3,"sugar_g":22.0,"satfat_g":0,"sodium_mg":232},
   "portions":[{"label":"2/3 cup","grams":41},{"label":"2 tbsp (sprinkle)","grams":12}]},
  {"name":"Grape-Nuts cereal","cat":"Grains & Starches","form":"","brands":"Post Grape-Nuts The Original",
   "usda":"Post Grape-Nuts The Original (label 58g serving, verified)","per100":{"kcal":344.8,"protein_g":10.3,"fat_g":1.7,"carb_g":81.0,"fiber_g":12.1,"sugar_g":8.6,"satfat_g":0,"sodium_mg":483},
   "portions":[{"label":"1/2 cup","grams":58},{"label":"2 tbsp (sprinkle)","grams":12}]},
  {"name":"SmartBran cereal, high-fiber","cat":"Grains & Starches","form":"","brands":"Nature's Path Organic SmartBran",
   "usda":"Nature's Path Organic SmartBran psyllium + oat bran (label 40g serving, verified)","per100":{"kcal":275.0,"protein_g":10.0,"fat_g":2.5,"carb_g":80.0,"fiber_g":42.5,"sugar_g":20.0,"satfat_g":0,"sodium_mg":425},
   "portions":[{"label":"3/4 cup","grams":40},{"label":"2 tbsp (sprinkle)","grams":12}]},
  {"name":"Kashi GO cereal (protein & fiber)","cat":"Grains & Starches","form":"","brands":"Kashi GO Original Protein & Fiber",
   "usda":"Kashi GO Original Protein & Fiber (label 63g serving, verified)","per100":{"kcal":317.5,"protein_g":19.0,"fat_g":3.2,"carb_g":71.4,"fiber_g":19.0,"sugar_g":14.3,"satfat_g":0,"sodium_mg":214},
   "portions":[{"label":"1 1/4 cups","grams":63},{"label":"2 tbsp (sprinkle)","grams":12}]},
  {"name":"Catalina Crunch cereal (high-protein)","cat":"Grains & Starches","form":"","brands":"Catalina Crunch (keto, zero sugar)",
   "usda":"Catalina Crunch Cinnamon Toast keto cereal (label 36g serving: 110 kcal, 11P, 5F, 14C, 9 fiber; verified USDA FDC 2640459 + Open Food Facts, 2026-09)","per100":{"kcal":305.6,"protein_g":30.6,"fat_g":13.9,"carb_g":38.9,"fiber_g":25.0,"sugar_g":0.0,"satfat_g":1.4,"sodium_mg":305.6,"calcium_mg":138.9,"iron_mg":4.44,"potassium_mg":83.3},
   "portions":[{"label":"1/2 cup","grams":36},{"label":"2 tbsp (sprinkle)","grams":12}]},
  {"name":"Premier Protein shake, ready-to-drink","cat":"Eggs & Dairy","form":"","brands":"Premier Protein (11 fl oz bottle)",
   "usda":"Premier Protein Chocolate ready-to-drink shake, milk protein concentrate and calcium caseinate (label 1 shake = 11 fl oz: 160 kcal, 30P, 3F, 4C, 2 fiber, 1 sugar, 230mg sodium; premierprotein.com 2026-09)",
   "per100":{"kcal":47.1,"protein_g":8.82,"fat_g":0.88,"carb_g":1.18,"fiber_g":0.59,"sugar_g":0.29,"satfat_g":0.29,"sodium_mg":67.6,"potassium_mg":94.1,"calcium_mg":191.2,
             "cholesterol_mg":4.412,"vit_d_ug":1.765,"iron_mg":0.7941,"vit_a_ug":67.65,"vit_c_mg":6.765,"vit_e_mg":1.118,"vit_k_ug":8.824,"thiamin_mg":0.07059,"riboflavin_mg":0.07647,"niacin_mg":0.9412,"vit_b6_mg":0.1,"folate_ug":23.53,"vit_b12_ug":0.1412,"pantothenic_mg":0.2941,"phosphorus_mg":161.8,"iodine_ug":6.765,"magnesium_mg":25,"zinc_mg":0.8235,"selenium_ug":2.353,"copper_mg":0.06765,"manganese_mg":0.1029},
   "portions":[{"label":"1 shake (11 fl oz)","grams":340}]},
  {"name":"Chobani 30g protein Greek yogurt drink","cat":"Eggs & Dairy","form":"","brands":"Chobani 30G, Vanilla Ice Cream",
   "usda":"Chobani 30G Protein lowfat Greek yogurt drink, Vanilla Ice Cream (label 1 bottle = 14 fl oz: 220 kcal, 30P, 4F, 17C, 0.5 fiber, 11 sugar, 0 added; 2026-10)",
   "per100":{"kcal":50.6,"protein_g":6.9,"fat_g":0.92,"carb_g":3.91,"fiber_g":0.11,"sugar_g":2.53,"satfat_g":0.57,"sodium_mg":57.5,"potassium_mg":126.4,"calcium_mg":80.5,"iron_mg":0.07,"vit_d_ug":0},
   "portions":[{"label":"1 bottle (14 fl oz)","grams":435}]},
  {"name":"fairlife Nutrition Plan shake","cat":"Eggs & Dairy","form":"","brands":"fairlife Nutrition Plan, Chocolate or Vanilla",
   "usda":"fairlife Nutrition Plan Chocolate ready-to-drink shake, ultra-filtered milk (label 1 bottle = 11.5 fl oz: 150 kcal, 30P, 2.5F, 4C, 1 fiber, 2 sugar; fairlife.com 2026-10)",
   "per100":{"kcal":42.0,"protein_g":8.4,"fat_g":0.7,"carb_g":1.12,"fiber_g":0.28,"sugar_g":0.56,"satfat_g":0.42,"sodium_mg":64.4,"potassium_mg":128.9,"calcium_mg":204.5,"iron_mg":0.53,"vit_d_ug":1.4,"vit_a_ug":56.0,"vit_b12_ug":0.39,"phosphorus_mg":142.9,"iodine_ug":28.0,"magnesium_mg":14.0,"zinc_mg":1.68,"selenium_ug":5.6},
   "portions":[{"label":"1 bottle (11.5 fl oz)","grams":357}]},
  {"name":"Yasso frozen Greek yogurt bar","cat":"Eggs & Dairy","form":"","brands":"Yasso, Mint Chocolate Chip",
   "usda":"Yasso Mint Chocolate Chip frozen Greek yogurt bar (label 1 bar = 65 g: 100 kcal, 5P, 2F, 16C, 0 fiber, 13 sugar; USDA Branded 2026-10)",
   "per100":{"kcal":153.8,"protein_g":7.69,"fat_g":3.08,"carb_g":24.6,"fiber_g":0,"sugar_g":20.0,"satfat_g":2.31,"sodium_mg":69.1,"potassium_mg":246.0,"calcium_mg":231.1,"iron_mg":0.92,"vit_a_ug":25.1},
   "portions":[{"label":"1 bar (65g)","grams":65}]},
  {"name":"Chobani vanilla Greek yogurt, nonfat","cat":"Eggs & Dairy","form":"","brands":"Chobani Vanilla Nonfat Greek Yogurt",
   "usda":"Chobani Vanilla Nonfat Greek Yogurt (label 1 container = 150 g: 110 kcal, 12P, 0F, 15C, 0 fiber, 14 sugar incl. 9 added; USDA FDC Branded 2652627, 2026-10)",
   "per100":{"kcal":73.0,"protein_g":8.0,"fat_g":0,"carb_g":10.0,"fiber_g":0,"sugar_g":9.33,"satfat_g":0,"sodium_mg":37.0,"potassium_mg":93.0,"calcium_mg":67.0,"iron_mg":0,"vit_d_ug":0},
   "portions":[{"label":"1 container (5.3 oz)","grams":150}]},
  {"name":"DAVID protein bar","cat":"Sweet Treats & Snacks","form":"","brands":"DAVID (Gold)",
   "usda":"DAVID Gold protein bar (label per bar ~62g: 150 kcal, 28P, 2F, 12C incl. 7g allulose, 1 fiber, 100mg sodium); milk protein isolate, whey, egg white, collagen; thefeed.com panel + davidprotein.com, 2026-09",
   "per100":{"kcal":241.9,"protein_g":45.16,"fat_g":3.23,"carb_g":19.35,"fiber_g":1.61,"sugar_g":0,"satfat_g":3.23,"sodium_mg":161.3},
   "portions":[{"label":"1 bar","grams":62}]},
  {"name":"Bitchin' Sauce, Original","cat":"Condiments & Misc","form":"","brands":"Bitchin' Sauce",
   "usda":"Bitchin' Sauce Original almond dip (label 2 tbsp = 28g: 90 kcal, 9F, 2C, 2P, 140mg sodium; USDA FDC 718828, 2026-09); contains tree nuts (almond)",
   "per100":{"kcal":321.4,"protein_g":7.14,"fat_g":32.14,"carb_g":7.14,"fiber_g":1.79,"sugar_g":0,"satfat_g":3.57,"sodium_mg":500},
   "portions":[{"label":"2 tbsp","grams":28},{"label":"1 tbsp","grams":14}]},
  {"name":"Normandy vegetable blend, frozen","cat":"Vegetables","form":"","brands":"Kirkland Signature Normandy-Style (Costco)",
   "usda":"Frozen Normandy-style vegetable blend: broccoli, cauliflower, carrots (median of USDA FDC branded Normandy blends 2504688, 2433147, 2435565, 2071783; weigh frozen)",
   "per100":{"kcal":32,"protein_g":1.25,"fat_g":0,"carb_g":6.2,"fiber_g":2.5,"sugar_g":2.0,"satfat_g":0,"sodium_mg":30},
   "portions":[{"label":"1 cup","grams":100},{"label":"3/4 cup","grams":81}]},
  {"name":"Fiber One Clusters cereal","cat":"Grains & Starches","form":"","brands":"General Mills Fiber One Honey Clusters",
   "usda":"General Mills Fiber One Honey Clusters (label 1 cup = 54g serving: 170 kcal, 4P, 2F, 45C, 10 fiber, 9 sugar, 200mg sodium; verified fiberone.com + USDA FDC 2724732, 2026-09). Whole grain wheat, wheat bran, honey; may contain almond.",
   "per100":{"kcal":314.8,"protein_g":7.4,"fat_g":3.7,"carb_g":83.3,"fiber_g":18.5,"sugar_g":16.7,"satfat_g":0.0,"sodium_mg":370.4,"calcium_mg":240.7,"iron_mg":30.0,"potassium_mg":444.4},
   "portions":[{"label":"1 cup","grams":54},{"label":"1/4 cup (sprinkle)","grams":13.5}]},
  {"name":"All-Bran Bran Buds cereal","cat":"Grains & Starches","form":"","brands":"Kellogg's All-Bran Bran Buds",
   "usda":"Kellogg's All-Bran Bran Buds (label 1/2 cup = 45g serving: 120 kcal, 4P, 1.5F, 36C, 17 fiber, 12 added sugar, 290mg sodium; verified WK Kellogg SmartLabel 2026-09-21 + USDA FDC 2595873). Wheat bran + psyllium seed husk.",
   "per100":{"kcal":266.7,"protein_g":8.9,"fat_g":3.3,"carb_g":80.0,"fiber_g":37.8,"sugar_g":26.7,"satfat_g":0.0,"sodium_mg":644.4,"calcium_mg":44.4,"iron_mg":13.1,"potassium_mg":777.8,"folate_ug":100.0},
   "portions":[{"label":"1/2 cup","grams":45},{"label":"2 tbsp (sprinkle)","grams":11}]},
  {"name":"Oat bran, dry (Bob's Red Mill)","cat":"Grains & Starches","form":"dry","brands":"Bob's Red Mill Oat Bran",
   "usda":"Bob's Red Mill Oat Bran hot cereal, dry (label 1/3 cup = 40g serving: 150 kcal, 7P, 3F, 26C, 7 fiber, 1 sugar, 0mg sodium; verified bobsredmill.com + USDA FDC 2671850, 2026-09).",
   "per100":{"kcal":375.0,"protein_g":17.5,"fat_g":7.5,"carb_g":65.0,"fiber_g":17.5,"sugar_g":2.5,"satfat_g":2.5,"sodium_mg":0.0,"calcium_mg":50.0,"iron_mg":5.0,"potassium_mg":502.5},
   "portions":[{"label":"1/3 cup dry","grams":40},{"label":"2 tbsp (sprinkle)","grams":15}]},
  {"name":"Ezekiel 4:9 sprouted whole grain bread","cat":"Grains & Starches","form":"","brands":"Food For Life Ezekiel 4:9",
   "usda":"Food For Life Ezekiel 4:9 Sprouted Whole Grain Bread (label 1 slice = 34g serving: 80 kcal, 4P, 0.5F, 15C, 3 fiber, 0 sugar, 75mg sodium; verified foodforlife.com label image + USDA FDC 2676901, 2026-09). Sprouted wheat, barley, millet, lentils, soybeans, spelt, wheat gluten.",
   "per100":{"kcal":235.3,"protein_g":11.8,"fat_g":1.5,"carb_g":44.1,"fiber_g":8.8,"sugar_g":0.0,"satfat_g":0.0,"sodium_mg":220.6,"calcium_mg":26.5,"iron_mg":2.94,"potassium_mg":232.4,"thiamin_mg":0.29,"niacin_mg":5.88,"vit_b6_mg":0.29,"folate_ug":29.4,"phosphorus_mg":208.8,"magnesium_mg":76.5,"zinc_mg":2.94,"selenium_ug":38.2,"manganese_mg":2.35},
   "portions":[{"label":"1 slice","grams":34}]},
  {"name":"Dave's Killer Bread Powerseed","cat":"Grains & Starches","form":"","brands":"Dave's Killer Bread Powerseed",
   "usda":"Dave's Killer Bread Powerseed organic wheat bread (label 1 slice = 42g serving: 90 kcal, 5P, 2F, 18C, 4 fiber, 1 sugar, 130mg sodium; verified daveskillerbread.com nutrition panel 04-2024 + Open Food Facts 013764027282, 2026-09).",
   "per100":{"kcal":214.3,"protein_g":11.9,"fat_g":4.8,"carb_g":42.9,"fiber_g":9.5,"sugar_g":2.4,"satfat_g":0.0,"sodium_mg":309.5,"calcium_mg":95.2,"iron_mg":2.38,"potassium_mg":261.9},
   "portions":[{"label":"1 slice","grams":42}]},
  {"name":"Arnold Keto bread","cat":"Grains & Starches","form":"","brands":"Arnold Keto (Superior Keto) Bread",
   "usda":"Arnold Keto Bread, wheat (label 1 slice = 28g serving: 40 kcal, 5P, 1.5F, 10C, 9 fiber, 0 sugar, 150mg sodium; verified Arnold/Bimbo SmartLabel 2026-03-09 + Open Food Facts 073410957561, 2026-09). Contains wheat, soy.",
   "per100":{"kcal":142.9,"protein_g":17.9,"fat_g":5.4,"carb_g":35.7,"fiber_g":32.1,"sugar_g":0.0,"satfat_g":0.0,"sodium_mg":535.7,"calcium_mg":125.0,"iron_mg":1.43,"potassium_mg":142.9},
   "portions":[{"label":"1 slice","grams":28}]},
  {"name":"Royo bagel","cat":"Grains & Starches","form":"","brands":"ROYO Bread Co. keto-friendly bagel",
   "usda":"ROYO Bread Co. Plain Keto-Friendly Bagel (label 1 bagel = 78g serving: 70 kcal, 9P, 1F, 37C, 32 fiber, 1 sugar (1 added), 0 sat fat, 400mg sodium, 20mg calcium, 1mg iron, 70mg potassium; verified eatroyo.com product page nutrition-facts image, 2026-12-10; the page lists all four flavours at 70-80 kcal, 10g protein). Contains wheat.",
   "per100":{"kcal":89.7,"protein_g":11.5,"fat_g":1.3,"carb_g":47.4,"fiber_g":41.0,"sugar_g":1.3,"satfat_g":0.0,"sodium_mg":512.8,"calcium_mg":25.6,"iron_mg":1.28,"potassium_mg":89.7},
   "portions":[{"label":"1 bagel","grams":78}]},
  {"name":"Cottage cheese, 1% (Sealtest)","cat":"Eggs & Dairy","form":"","brands":"Sealtest 1% Cottage Cheese (Canada)",
   "usda":"Sealtest 1% Cottage Cheese Product, Agropur, Canada (label per 125 mL = 1/2 cup: 90 kcal, 13P, 1F, 8C, 0 fiber, 7 sugar, 370mg sodium; verified sealtest.ca 2026-12-10; 125 mL = 119 g by USDA cottage cheese density). Contains milk.",
   "per100":{"kcal":75.6,"protein_g":10.9,"fat_g":0.84,"carb_g":6.72,"fiber_g":0.0,"sugar_g":5.88,"satfat_g":0.84,"cholesterol_mg":8.4,"sodium_mg":310.9,"calcium_mg":84.0,"iron_mg":0.08,"potassium_mg":105.0},
   "portions":[{"label":"1/2 cup (125 mL)","grams":119}]},
  {"name":"Thomas' Light Multi-Grain English muffin","cat":"Grains & Starches","form":"","brands":"Thomas' Light Multi-Grain",
   "usda":"Thomas' Light Multi-Grain English Muffins (label 1 muffin = 57g serving: 100 kcal, 4P, 1F, 26C, 8 fiber, <1 sugar, 170mg sodium; verified Thomas'/Bimbo SmartLabel 2024-10-11 + USDA FDC 2596972, 2026-09). Contains wheat, whey, soy.",
   "per100":{"kcal":175.4,"protein_g":7.0,"fat_g":1.8,"carb_g":45.6,"fiber_g":14.0,"sugar_g":0.9,"satfat_g":0.0,"sodium_mg":298.2,"calcium_mg":175.4,"iron_mg":1.75,"potassium_mg":87.7},
   "portions":[{"label":"1 muffin","grams":57}]},
  {"name":"Ole Xtreme Wellness high fiber tortilla","cat":"Grains & Starches","form":"","brands":"Ole Xtreme Wellness High Fiber",
   "usda":"Ole Mexican Foods Xtreme Wellness High Fiber soft taco wheat tortilla, 8 inch (label 1 tortilla = 45g serving: 60 kcal, 4P, 1.5F, 16C, 12 fiber, 0 sugar, 320mg sodium; verified olemex.com label image + product page, 2026-09).",
   "per100":{"kcal":133.3,"protein_g":8.9,"fat_g":3.3,"carb_g":35.6,"fiber_g":26.7,"sugar_g":0.0,"satfat_g":0.0,"sodium_mg":711.1,"calcium_mg":137.8,"iron_mg":2.22,"potassium_mg":44.4},
   "portions":[{"label":"1 tortilla","grams":45}]},
  {"name":"La Banderita Carb Counter soft taco tortilla","cat":"Grains & Starches","form":"","brands":"La Banderita Carb Counter (2g net carbs)",
   "usda":"La Banderita Carb Counter 2g Net Carbs soft taco wheat tortilla, 8 inch (label 1 tortilla = 42g serving: 60 kcal, 3P, 1.5F, 15C, 12 fiber, 0 sugar, 300mg sodium; verified olemex.com label image + Open Food Facts 027331001414, 2026-09).",
   "per100":{"kcal":142.9,"protein_g":7.1,"fat_g":3.6,"carb_g":35.7,"fiber_g":28.6,"sugar_g":0.0,"satfat_g":0.0,"sodium_mg":714.3,"calcium_mg":142.9,"potassium_mg":26.2},
   "portions":[{"label":"1 tortilla","grams":42}]},
  {"name":"Wasa Light Rye crispbread crackers","cat":"Grains & Starches","form":"","brands":"Wasa Light Rye",
   "usda":"Wasa Light Rye crispbread (label 2 slices = 18g serving: 60 kcal, 2P, 0F, 15C, 4 fiber, 0 sugar, 70mg sodium; verified wasa.com + Open Food Facts 033617322616, 2026-09). Whole grain rye flour, salt; may contain wheat, milk, sesame.",
   "per100":{"kcal":333.3,"protein_g":11.1,"fat_g":0.0,"carb_g":83.3,"fiber_g":22.2,"sugar_g":0.0,"satfat_g":0.0,"sodium_mg":388.9,"calcium_mg":50.0,"iron_mg":5.56,"potassium_mg":483.3},
   "portions":[{"label":"2 slices","grams":18},{"label":"1 slice","grams":9}]},
  {"name":"Fiber One 70 Calorie brownie, chocolate fudge","cat":"Sweet Treats & Snacks","form":"","brands":"General Mills Fiber One 70 Calorie Brownies",
   "usda":"General Mills Fiber One 70 Calorie Chocolate Fudge Brownie (label 1 brownie = 25g serving: 70 kcal, 2P, 3F, 17C, 7 fiber, 2 sugar, 85mg sodium; verified fiberone.com + USDA FDC 2725389, 2026-09). Contains wheat, egg, soy, whey (milk).",
   "per100":{"kcal":280.0,"protein_g":8.0,"fat_g":12.0,"carb_g":68.0,"fiber_g":28.0,"sugar_g":8.0,"satfat_g":4.0,"sodium_mg":340.0,"iron_mg":8.8},
   "portions":[{"label":"1 brownie","grams":25}]},
  {"name":"fairlife 2% ultra-filtered milk","cat":"Eggs & Dairy","form":"","brands":"fairlife 2% Reduced Fat",
   "usda":"fairlife 2% reduced fat ultra-filtered milk (label 1 cup = 240 mL: 120 kcal, 13P, 4.5F, 6C, 0 fiber, 6 sugar; USDA FDC Branded 600167, read 2026-11-25)",
   "per100":{"kcal":48.5,"protein_g":5.26,"fat_g":1.82,"carb_g":2.43,"fiber_g":0,"sugar_g":2.43,"satfat_g":1.21,"cholesterol_mg":7.8,"sodium_mg":48.5,"potassium_mg":162,"calcium_mg":162,"vit_d_ug":1.02,"vit_a_ug":121},
   "portions":[{"label":"1 cup (240 mL)","grams":247}]},
  {"name":"Balsamic glaze","cat":"Condiments & Misc","form":"","brands":"De Nigris, DeLallo, Mussini, store brand",
   "usda":"Balsamic glaze, median of 8 USDA FDC Branded labels (1 tbsp = 15 mL / 18 g: 35 kcal, 9C, 0F, 0P; read 2026-11-25)",
   "per100":{"kcal":194,"protein_g":0,"fat_g":0,"carb_g":50,"fiber_g":0,"sugar_g":33.3,"satfat_g":0,"sodium_mg":28},
   "portions":[{"label":"1 tbsp","grams":18}]},
  {"name":"Trader Joe's Corn and Chile salsa","cat":"Condiments & Misc","form":"","brands":"Trader Joe's Corn and Chile Tomato-less Salsa",
   "usda":"Trader Joe's Corn and Chile Tomato-less Salsa (label 2 tbsp = 34 g: 45 kcal, 1P, 0F, 10C, 1 fiber, 6 sugar, 85mg sodium; USDA FDC Branded 397391, read 2026-11-25)",
   "per100":{"kcal":132,"protein_g":2.94,"fat_g":0,"carb_g":29.41,"fiber_g":2.9,"sugar_g":17.65,"satfat_g":0,"sodium_mg":250,"vit_c_mg":7.1},
   "portions":[{"label":"2 tbsp","grams":34}]},
]
def finalize_manual(m):
    fid = m.get("id") or ("brand_" + m["name"].lower().replace(" ","_").replace(",","").replace("(","").replace(")","").replace("-","_"))
    food = {"id": fid, "name": m["name"], "cat": m["cat"], "usda": m.get("usda","Manufacturer label"), "form": m.get("form","")}
    if "brands" in m: food["brands"] = m["brands"]
    p = m["per100"]
    for key in NUTRIENTS:
        food[key] = p.get(key, 0)
    for key in ("omega3_g","omega6_g","epa_dha_mg","ala_g","omega9_g"):
        food[key] = p.get(key, 0)
    tracked = present = 0
    for key in NUTRIENTS:
        if key in ("kcal","protein_g","fat_g","carb_g"): continue
        tracked += 1
        if food.get(key): present += 1
    food["data_quality"] = m.get("data_quality", round(present / tracked, 2) if tracked else 0)
    food["portions"] = m.get("portions", [])
    return food
out_foods += [finalize_manual(m) for m in MANUAL_FOODS]

AA_PROFILE = {
    "dairy":  {"leucine":.091,"lysine":.073,"isoleucine":.048,"valine":.060,"threonine":.037,"methionine":.024,"cystine":.010,"phenylalanine":.050,"tyrosine":.042,"tryptophan":.013,"histidine":.027},
    "egg":    {"leucine":.086,"lysine":.068,"isoleucine":.050,"valine":.058,"threonine":.044,"methionine":.025,"cystine":.022,"phenylalanine":.052,"tyrosine":.040,"tryptophan":.013,"histidine":.025},
    "meat":   {"leucine":.080,"lysine":.085,"isoleucine":.045,"valine":.050,"threonine":.044,"methionine":.026,"cystine":.011,"phenylalanine":.040,"tyrosine":.034,"tryptophan":.011,"histidine":.032},
    "fish":   {"leucine":.081,"lysine":.092,"isoleucine":.046,"valine":.051,"threonine":.044,"methionine":.030,"cystine":.011,"phenylalanine":.039,"tyrosine":.034,"tryptophan":.011,"histidine":.029},
    "soy":    {"leucine":.074,"lysine":.060,"isoleucine":.045,"valine":.047,"threonine":.040,"methionine":.012,"cystine":.012,"phenylalanine":.048,"tyrosine":.036,"tryptophan":.013,"histidine":.025},
    "legume": {"leucine":.079,"lysine":.069,"isoleucine":.044,"valine":.052,"threonine":.038,"methionine":.013,"cystine":.011,"phenylalanine":.054,"tyrosine":.028,"tryptophan":.012,"histidine":.028},
    "grain":  {"leucine":.073,"lysine":.031,"isoleucine":.038,"valine":.048,"threonine":.032,"methionine":.018,"cystine":.020,"phenylalanine":.049,"tyrosine":.030,"tryptophan":.012,"histidine":.024},
    "whey":   {"leucine":.105,"lysine":.095,"isoleucine":.055,"valine":.054,"threonine":.065,"methionine":.022,"cystine":.024,"phenylalanine":.030,"tyrosine":.032,"tryptophan":.020,"histidine":.017},
    "gluten": {"leucine":.068,"lysine":.017,"isoleucine":.037,"valine":.040,"threonine":.025,"methionine":.015,"cystine":.020,"phenylalanine":.053,"tyrosine":.033,"tryptophan":.010,"histidine":.020},
}
def aa_profile_for(f):
    n = f["name"].lower(); c = f.get("cat","")
    if "nutritional yeast" in n or "seaweed" in n or "nori" in n or "spirulina" in n: return "soy"
    if "whey" in n or ("protein powder" in n and "pea" not in n and "rice" not in n): return "whey"
    if "soy protein isolate" in n: return "soy"
    if "pea protein isolate" in n: return "legume"
    if "casein" in n: return "dairy"
    if "pea & rice" in n or "pea and rice" in n: return "soy"
    if "seitan" in n or "wheat gluten" in n: return "gluten"
    if "tofu" in n or "tempeh" in n or "edamame" in n or "soy" in n or "tvp" in n: return "soy"
    if c == "Eggs & Dairy": return "egg" if ("egg" in n and "eggplant" not in n) else "dairy"
    if c == "Seafood": return "fish"
    if c == "Legumes" or "bean" in n or "lentil" in n or "chickpea" in n or "hummus" in n or "pea" in n: return "legume"
    if c == "Meat & Poultry" or any(k in n for k in ("chicken","beef","turkey","pork","lamb","duck","ham","bison","venison")): return "meat"
    if c == "Grains & Starches" or "granola" in n or "oat" in n or "bread" in n or "rice" in n or "pasta" in n: return "grain"
    return None
AA_FIELDS = ["leucine","lysine","isoleucine","valine","threonine","methionine","cystine","phenylalanine","tyrosine","tryptophan","histidine"]
for f in out_foods:
    if f.get("protein_g",0) >= 3 and not f.get("leucine_g",0):
        prof = aa_profile_for(f)
        if prof:
            pr = AA_PROFILE[prof]; P = f["protein_g"]
            for a in AA_FIELDS: f[a+"_g"] = round(P*pr[a], 4)

SUM_FIELDS = list(NUTRIENTS.keys()) + ["omega3_g","omega6_g","epa_dha_mg","ala_g","omega9_g"]
food_by_name = {f["name"]: f for f in out_foods}
recipe_out = []
for rc in RECIPES:
    tot = {k:0.0 for k in SUM_FIELDS}; grams = 0.0; ings = []; missing = False
    for nm, g in rc["ing"]:
        f = food_by_name.get(nm)
        if not f:
            print("  ! recipe '%s' missing ingredient: %s" % (rc["name"], nm)); missing = True; break
        grams += g; ings.append({"name": nm, "g": g})
        for k in SUM_FIELDS:
            tot[k] += (f.get(k,0) or 0) / 100.0 * g
    if missing or grams <= 0:
        continue
    makes = rc.get("makes", 1)
    batch_g = round(grams)
    serving_g = max(5, round(grams / makes))
    rf = {"id": rc.get("id") or "recipe_"+rc["name"].lower().replace(" ","_").replace("&","and"),
          "name": rc["name"], "cat": "Sweet Treats & Snacks", "usda": "Recipe: " + ", ".join(i["name"] for i in ings),
          "form": "recipe", "recipe": True, "kind": rc["kind"], "steps": rc.get("steps", []),
          "ingredients": ings, "serving_g": serving_g, "batch_g": batch_g, "makes": makes}
    for k in SUM_FIELDS:
        rf[k] = round(tot[k] / grams * 100.0, 4)
    rf["data_quality"] = round(sum(food_by_name[i["name"]]["data_quality"] for i in ings)/len(ings), 2)
    rf["portions"] = ([{"label":"1 serving","grams":serving_g},{"label":"whole batch","grams":batch_g}]
                      if makes>1 else [{"label":"1 serving","grams":serving_g},{"label":"1/2 serving","grams":max(5,round(serving_g/2))}])
    recipe_out.append(rf)
    report.append({"name":rc["name"],"cat":"Recipe","fdc":"-","usda_desc":"+".join(i["name"] for i in ings),
                   "kcal":rf["kcal"],"protein_g":rf["protein_g"],"carb_g":rf["carb_g"],"fat_g":rf["fat_g"],
                   "omega3_g":rf["omega3_g"],"epa_dha_mg":rf["epa_dha_mg"],"data_quality":rf["data_quality"],
                   "n_portions":round(grams)})
out_foods += recipe_out

out_foods.sort(key=lambda x: (x["cat"], x["name"]))

audit_flags = []
for f in out_foods:
    fib = f.get("fiber_g", 0) or 0
    atw = 4*f["protein_g"] + 4*max(0, f["carb_g"]-fib) + 2*fib + 9*f["fat_g"]
    kc = f["kcal"]
    if kc <= 0 and atw > 5:
        audit_flags.append((f["name"], "0 kcal but macros=%.0f" % atw))
    elif atw > 10 and (kc/atw > 1.35 or kc/atw < 0.55):
        audit_flags.append((f["name"], "kcal=%.0f vs est=%.0f (ratio %.2f)" % (kc, atw, kc/atw)))

DRI = {
  "meta": {
    "source": "US/Canada Dietary Reference Intakes (RDA, or AI where no RDA). Adults 19-50.",
    "notes": "sodium = upper limit (CDRR 2300mg); omega-3 EPA+DHA target = 2000mg/day MINIMUM and total omega-3 = 2g MINIMUM (OB preference, above the ~250-500mg general-health floor, most clients will need fatty fish or a fish-oil supplement to hit it). FIBER target = max(30g, 14g/1000kcal) and is treated as a MINIMUM to meet or exceed: the Reynolds et al. 2019 Lancet dose-response meta-analysis found full benefit (15-30% lower all-cause/CV mortality, 16-24% less CHD/stroke/T2D/colorectal cancer) at 25-35g+/day."
  },
  "male": {
    "fiber_g":"calc","sodium_mg":2300,
    "calcium_mg":1000,"iron_mg":8,"magnesium_mg":400,"phosphorus_mg":700,"potassium_mg":3400,
    "zinc_mg":11,"copper_mg":0.9,"manganese_mg":2.3,"selenium_ug":55,"iodine_ug":150,
    "vit_a_ug":900,"vit_c_mg":90,"vit_d_ug":15,"vit_e_mg":15,"vit_k_ug":120,
    "thiamin_mg":1.2,"riboflavin_mg":1.3,"niacin_mg":16,"pantothenic_mg":5,"vit_b6_mg":1.3,
    "folate_ug":400,"vit_b12_ug":2.4,"choline_mg":550,
    "omega3_g":2.0,"omega6_g":17,"epa_dha_mg":2000
  },
  "female": {
    "fiber_g":"calc","sodium_mg":2300,
    "calcium_mg":1000,"iron_mg":18,"magnesium_mg":310,"phosphorus_mg":700,"potassium_mg":2600,
    "zinc_mg":8,"copper_mg":0.9,"manganese_mg":1.8,"selenium_ug":55,"iodine_ug":150,
    "vit_a_ug":700,"vit_c_mg":75,"vit_d_ug":15,"vit_e_mg":15,"vit_k_ug":90,
    "thiamin_mg":1.1,"riboflavin_mg":1.1,"niacin_mg":14,"pantothenic_mg":5,"vit_b6_mg":1.3,
    "folate_ug":400,"vit_b12_ug":2.4,"choline_mg":425,
    "omega3_g":2.0,"omega6_g":12,"epa_dha_mg":2000
  }
}

NUTRIENT_META = [
  ["protein_g","Protein","g","macro"],["carb_g","Carbs","g","macro"],["fat_g","Fat","g","macro"],
  ["fiber_g","Fiber","g","macro"],["sodium_mg","Sodium","mg","limit"],
  ["omega3_g","Omega-3 (total)","g","fat"],["omega6_g","Omega-6 (total)","g","fat"],
  ["epa_dha_mg","EPA+DHA","mg","fat"],
  ["vit_a_ug","Vitamin A","µg","vitamin"],["vit_c_mg","Vitamin C","mg","vitamin"],
  ["vit_d_ug","Vitamin D","µg","vitamin"],["vit_e_mg","Vitamin E","mg","vitamin"],
  ["vit_k_ug","Vitamin K","µg","vitamin"],["thiamin_mg","Thiamin (B1)","mg","vitamin"],
  ["riboflavin_mg","Riboflavin (B2)","mg","vitamin"],["niacin_mg","Niacin (B3)","mg","vitamin"],
  ["pantothenic_mg","Pantothenic (B5)","mg","vitamin"],["vit_b6_mg","Vitamin B6","mg","vitamin"],
  ["folate_ug","Folate","µg","vitamin"],["vit_b12_ug","Vitamin B12","µg","vitamin"],
  ["choline_mg","Choline","mg","vitamin"],
  ["calcium_mg","Calcium","mg","mineral"],["iron_mg","Iron","mg","mineral"],
  ["magnesium_mg","Magnesium","mg","mineral"],["phosphorus_mg","Phosphorus","mg","mineral"],
  ["potassium_mg","Potassium","mg","mineral"],["zinc_mg","Zinc","mg","mineral"],
  ["copper_mg","Copper","mg","mineral"],["manganese_mg","Manganese","mg","mineral"],
  ["selenium_ug","Selenium","µg","mineral"],
]

SUPPLEMENTS = [
  {"key":"fishoil","label":"Fish oil (Omega-3)","dose":"about 2,000 mg EPA+DHA a day","add":{"epa_dha_mg":2000,"omega3_g":2.15}},
  {"key":"vitd","label":"Vitamin D3","dose":"2000 IU","add":{"vit_d_ug":50}},
  {"key":"multi","label":"Multivitamin (Ekkovision)","dose":"3 caps","brand":"Ekkovision","add":{"vit_a_ug":1500,"vit_c_mg":500,"vit_d_ug":125,"vit_e_mg":150,"vit_k_ug":700,"thiamin_mg":6,"vit_b6_mg":15,"folate_ug":600,"vit_b12_ug":250,"zinc_mg":30,"selenium_ug":100,"manganese_mg":6},
   "variants":[{"brand":"Ritual","dose":"2 caps",
     "male":{"label":"Multivitamin (Ritual Essential for Men 18+)","product":"Essential for Men 18+",
             "add":{"vit_a_ug":180,"vit_d_ug":50,"vit_e_mg":6.7,"folate_ug":200,"vit_b12_ug":8,"magnesium_mg":30,"zinc_mg":2.4,"epa_dha_mg":330,"omega3_g":0.33,"vit_k_ug":90}},
     "female":{"label":"Multivitamin (Ritual Essential for Women 18+)","product":"Essential for Women 18+",
             "add":{"vit_d_ug":50,"vit_e_mg":6.7,"folate_ug":1000,"vit_b12_ug":8,"iron_mg":8,"magnesium_mg":30,"epa_dha_mg":330,"omega3_g":0.33,"vit_k_ug":90}}},
     {"brand":"Thorne","dose":"2 caps",
      "male":{"label":"Multivitamin (Thorne Basic Nutrients 2/Day)","product":"Basic Nutrients 2/Day",
              "add":{"vit_a_ug":1500,"vit_c_mg":250,"vit_d_ug":50,"vit_e_mg":16.5,"vit_k_ug":400,"thiamin_mg":50,"riboflavin_mg":12,"niacin_mg":80,"pantothenic_mg":45,"vit_b6_mg":20,"folate_ug":667,"vit_b12_ug":600,"calcium_mg":52,"magnesium_mg":20,"zinc_mg":15,"selenium_ug":200,"copper_mg":0.75,"manganese_mg":3}}},
     {"brand":"Nature Made","dose":"1 tablet",
      "male":{"label":"Multivitamin (Nature Made Multi For Him)","product":"Multi For Him",
              "add":{"vit_a_ug":750,"vit_c_mg":180,"vit_d_ug":25,"vit_e_mg":22.5,"vit_k_ug":80,"thiamin_mg":1.5,"riboflavin_mg":1.7,"niacin_mg":20,"vit_b6_mg":4,"folate_ug":665,"vit_b12_ug":18,"pantothenic_mg":10,"calcium_mg":160,"magnesium_mg":100,"zinc_mg":11,"selenium_ug":55,"copper_mg":0.9,"manganese_mg":2.3}},
      "female":{"label":"Multivitamin (Nature Made Multi For Her)","product":"Multi For Her",
              "add":{"vit_a_ug":750,"vit_c_mg":180,"vit_d_ug":25,"vit_e_mg":22.5,"vit_k_ug":80,"thiamin_mg":1.5,"riboflavin_mg":1.7,"niacin_mg":20,"vit_b6_mg":2,"folate_ug":1000,"vit_b12_ug":6,"pantothenic_mg":10,"calcium_mg":250,"iron_mg":18,"magnesium_mg":100,"zinc_mg":11,"selenium_ug":55,"copper_mg":0.9,"manganese_mg":2.3}}}]},
  {"key":"magnesium","label":"Magnesium","dose":"200mg","add":{"magnesium_mg":200}},
  {"key":"calcium","label":"Calcium","dose":"500mg","add":{"calcium_mg":500}},
  {"key":"iron","label":"Iron","dose":"25 mg a day","when":"Only if a blood test shows your iron is low. Ask your doctor before you start.","add":{"iron_mg":25}},
  {"key":"b12","label":"Vitamin B12","dose":"500µg","add":{"vit_b12_ug":500}},
  {"key":"creatine","label":"Creatine","dose":"5g","add":{}},
  {"key":"protein_whey","label":"Whey protein","dose":"1 scoop ≈ 25g protein","diet":"animal","add":{"kcal":108,"protein_g":25,"carb_g":2}},
  {"key":"protein_plant","label":"Plant protein","dose":"1 scoop ≈ 24g protein","diet":"plant","add":{"kcal":112,"protein_g":24,"carb_g":4}},
]

with open(os.path.join(APP_DATA, "foods.js"), "w", encoding="utf-8") as f:
    f.write("// Auto-generated by data-build/build_foods.py from USDA FoodData Central (SR Legacy).\n")
    f.write("// Per-100g values. Do not edit by hand; re-run the builder.\n")
    f.write("window.OB_FOODS = ")
    json.dump(out_foods, f, ensure_ascii=False, separators=(",", ":"))
    f.write(";\n")

with open(os.path.join(APP_DATA, "dri.js"), "w", encoding="utf-8") as f:
    f.write("// Daily reference targets (DRI) + nutrient display metadata.\n")
    f.write("window.OB_DRI = ");      json.dump(DRI, f, ensure_ascii=False); f.write(";\n")
    f.write("window.OB_NUTRIENT_META = "); json.dump(NUTRIENT_META, f, ensure_ascii=False); f.write(";\n")
    f.write("window.OB_SUPPLEMENTS = "); json.dump(SUPPLEMENTS, f, ensure_ascii=False); f.write(";\n")

with open(os.path.join(HERE, "build_report.csv"), "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=list(report[0].keys()))
    w.writeheader(); w.writerows(report)

print("Foods: %d (%d USDA + %d recipes)" % (len(out_foods), len(out_foods)-len(recipe_out), len(recipe_out)))
print("foods.js bytes:", os.path.getsize(os.path.join(APP_DATA, "foods.js")))
print("\nACCURACY AUDIT (calories vs macros): %s" % ("ALL %d FOODS PASS ✓" % len(out_foods) if not audit_flags else "%d FLAGGED:" % len(audit_flags)))
for nm, why in audit_flags:
    print("   ⚠ %s, %s" % (nm, why))
name_flags = []
for f in out_foods:
    if not f.get("recipe"): continue
    s_ = (f.get("serving_g") or 150) / 100.0; p_ = f["protein_g"] * s_; kc_ = (f["kcal"] * s_) or 1; share_ = p_ * 4 / kc_
    n_ = f["name"].lower()
    if "high-protein" in n_ and p_ < 15: name_flags.append((f["name"], "'high-protein' with %.0f g protein per serving" % p_))
    elif "protein" in n_ and p_ < 10 and share_ < 0.25: name_flags.append((f["name"], "'protein' with %.0f g protein (%.0f%% of calories)" % (p_, share_ * 100)))
print("RECIPE NAME AUDIT: %s" % ("ALL %d RECIPE NAMES HONEST ✓" % sum(1 for f in out_foods if f.get("recipe")) if not name_flags else "%d FLAGGED:" % len(name_flags)))
for nm, why in name_flags:
    print("   ⚠ %s, %s" % (nm, why))
if no_fiber:
    print("\nNO FIBRE VALUE IN USDA (%d), shown as 0 g: %s" % (len(no_fiber), "; ".join(no_fiber)))
if unmatched:
    print("\nUNMATCHED (%d), fix keywords or pin fdc:" % len(unmatched))
    for u in unmatched:
        print("   -", u)
