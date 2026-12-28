"use strict";

// The departments used to group a store's list, in the order they are shown.
// The ids are saved with items, so don't change them. The names can change.
const DEPARTMENTS = [
  { id: "produce", name: "Produce" },
  { id: "bakery", name: "Bakery" },
  { id: "meat", name: "Meat & Seafood" },
  { id: "dairy", name: "Dairy & Eggs" },
  { id: "pantry", name: "Pantry" },
  { id: "snacks", name: "Snacks & Sweets" },
  { id: "drinks", name: "Drinks" },
  { id: "frozen", name: "Frozen" },
  { id: "home", name: "Home Goods" },
  { id: "care", name: "Health & Personal Care" },
  { id: "other", name: "Other" },
];

// Words and phrases that suggest a department. Plurals are matched automatically.
const DEPARTMENT_WORDS = {
  produce: `apple, apricot, artichoke, arugula, asparagus, avocado, banana, basil, bean sprout,
    beet, bell pepper, berry, blackberry, blueberry, bok choy, broccoli, brussels sprout, butternut squash,
    cabbage, cantaloupe, carrot, cauliflower, celery, chard, cherry, chive, cilantro, clementine,
    collard, corn, corn on the cob, cranberry, cucumber, daikon, dill, eggplant, enoki, fennel, fig, fruit,
    garlic, ginger, grape, grapefruit, green bean, green onion, green pepper, herb, honeydew, jalapeno,
    kale, kimchi, kiwi, leek, lemon, lemongrass, lettuce, lime, mandarin, mango, melon, mint,
    mushroom, nectarine, okra, onion, orange, papaya, parsley, parsnip, pea, peach, pear, peppers,
    pineapple, plantain, plum, pomegranate, potato, pumpkin, radish, raspberry, red pepper, rhubarb,
    romaine, rosemary, sage, salad, scallion, shallot, snap pea, snow pea, spinach, spring mix,
    sprout, squash, strawberry, sweet potato, thai basil, thyme, tofu, tomatillo, tomato, turnip,
    vegetable, veggie, watermelon, yam, yellow pepper, yuca, zucchini`,
  bakery: `bagel, baguette, biscuit, bread, brioche, bun, cake, ciabatta, cornbread, croissant,
    cupcake, danish, donut, doughnut, english muffin, flatbread, focaccia, loaf, muffin, naan, pie,
    pita, roll, sourdough, tortilla, wrap`,
  meat: `bacon, beef, bologna, bratwurst, brisket, catfish, chicken, chorizo, clam, cod, crab,
    deli meat, drumstick, duck, fish, ground beef, ham, hot dog, kielbasa, lamb, lobster, lunch meat,
    meat, meatball, mussel, oyster, pepperoni, pork, pork chop, prosciutto, rib, roast, salami,
    salmon, sausage, scallop, shrimp, steak, tenderloin, tilapia, trout, tuna steak, turkey, veal, wing`,
  dairy: `butter, buttermilk, cheddar, cheese, cottage cheese, cream, creamer, egg, feta, ghee,
    gouda, half and half, kefir, margarine, milk, mozzarella, parmesan, provolone, ricotta,
    sour cream, whipped cream, yogurt, yoghurt`,
  pantry: `agave, almond butter, almond flour, apple butter, applesauce, baby food, baking chocolate, baking powder,
    baking soda, barley, bay leaf, bean, black bean, black pepper, bouillon, breadcrumb, bread crumb,
    broth, cake mix, canned, capers, cashew butter, cereal, chickpea, chili, chili crisp, chocolate chip, cinnamon,
    cocoa powder, coconut cream, coconut milk, condensed milk, condiment, cooking spray, cornmeal, cornstarch, couscous, cream of tartar, cookie butter, crushed tomato, diced tomato, tomato puree, stewed tomato,
    cumin, curry paste, dressing, evaporated milk, extract, fish sauce, flake, flour, frosting, gelatin,
    gochujang, gochugaru, gravy, honey, hot sauce, hummus, jam, jelly, kasha, ketchup, lentil,
    mac and cheese, macaroni, maple syrup, marinade, mayo, mayonnaise, millet, mirin, miso, mix,
    molasses, mustard, noodle, nori, nutmeg, nut butter, oat, oatmeal, oil, olive, olive oil, oregano,
    pancake mix, paprika, pasta, paste, peanut butter, pepper, pesto, pickle, powder, powdered milk,
    preserve, quinoa, raisin, ramen, relish, rice, rice noodle, rub, salsa, salt, sauce,
    sauerkraut, seasoning, seaweed, sesame seed, shortening, soup, soy sauce, soybean, spaghetti, spice,
    split pea, sprinkle, sriracha, starch, stock, stuffing, sugar, sunflower butter, sunflower seed butter, sun butter, sunbutter,
    syrup, taco shell, tahini, tamari, tapioca, tuna, turmeric, vanilla, vinegar, yeast`,
  snacks: `almond, applesauce pouch, bar, beef jerky, brownie, candy, caramel, cashew, chip, chocolate,
    cookie, corn chip, corn nut, cracker, dip, fruit snack, fudge, goldfish, graham cracker, granola,
    granola bar, gum, gummy, jerky, marshmallow, mint candy, nut, peanut, peanut butter cup, pecan,
    pistachio, popcorn, pork rind, potato chip, pretzel, protein bar, pudding, rice cake, rice cracker, seaweed snack,
    snack, sunflower seed, sweet, tortilla chip, trail mix, turkey jerky, veggie straw, walnut`,
  drinks: `beer, beverage, boba, cider, club soda, coconut water, coffee, cola, drink, energy drink, espresso,
    ginger ale, hot chocolate, juice, kombucha, lemonade, matcha, orange juice, pop, root beer,
    seltzer, soda, sparkling water, sports drink, tea, tonic water, water, wine`,
  frozen: `corn dog, dumpling, french fry, fry, fudge bar, gelato, gyoza, hash brown, ice, ice cream, ice cream bar,
    ice cream sandwich, ice pop, mandu, pierogi, pizza, popsicle, potsticker, sherbet, sorbet, tater tot, waffle`,
  home: `air freshener, aluminum foil, baking sheet, battery, bleach, bulb, candle, cat food, cat litter,
    cleaner, cleaning wipe, coffee filter, cup, detergent, dish soap, dishwasher pod, dishwasher tablet, disinfectant, dog food,
    dog treat, cat treat, dryer sheet, fabric softener, foil, fork, freezer bag, furniture polish, garbage bag, glove, kitty litter, knife,
    laundry detergent, laundry pod, laundry soap, light bulb, litter, napkin, paper plate, paper towel, parchment,
    parchment paper, pet food, plastic bag, plastic wrap, plate, sandwich bag, saran wrap, scrubber, sponge, spoon,
    straw, tape, tin foil, tissue, toilet cleaner, toilet paper, toothpick, towel, trash bag, wax paper, wrapping paper, ziploc,
    ziploc bag, ziplock bag`,
  care: `advil, allergy medicine, antihistamine, aspirin, baby wipe, band aid, bandage, bandaid, benadryl, body wash,
    chapstick, claritin, conditioner, contact solution, cotton ball, cotton swab, cough drop, deodorant, diaper, face wash,
    first aid, floss, hair spray, hairspray, hand sanitizer, hand soap, ibuprofen, lip balm, lotion, makeup,
    medicine, medication, melatonin, moisturizer, mouthwash, multivitamin, pad, probiotic, q tip, razor, rubbing alcohol, sanitizer, shampoo,
    shaving cream, soap, sunscreen, supplement, tampon, toothbrush, toothpaste, tylenol, vitamin, wipe,
    zyrtec`,
};

// Turns a name into plain singular words, so that "Jalapeños" and "jalapeno" match.
// "Peppers" stays as it is: it usually means the vegetable, and "pepper" the spice.
function plainWords(text) {
  const words = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f'\u2019]/g, "")
    .toLowerCase()
    .match(/[\p{L}\p{N}%]+/gu);
  return (words || []).map((word) => {
    if (word === "peppers" || word.length < 4) return word;
    if (/(lea|loa|hal)ves$/.test(word)) return word.replace(/ves$/, "f");
    if (word === "knives") return "knife";
    if (/ies?$/.test(word)) return word.replace(/ies?$/, "y");
    if (/(oes|sses|shes|ches|xes)$/.test(word)) return word.slice(0, -2);
    return /[^sui]s$/.test(word) ? word.slice(0, -1) : word;
  });
}

const departmentByPhrase = new Map(
  Object.entries(DEPARTMENT_WORDS).flatMap(([id, phrases]) =>
    phrases.split(",").map((phrase) => [plainWords(phrase).join(" "), id])
  )
);

// The last match counts, because names usually end with what the thing is: "chicken
// broth" is a broth. Where two matches end together, the longer one counts.
function matchDepartment(words) {
  for (let end = words.length; end > 0; end--) {
    for (let start = Math.max(0, end - 4); start < end; start++) {
      const id = departmentByPhrase.get(words.slice(start, end).join(" "));
      if (id) return id;
    }
  }
  return null;
}

// Makes a first guess at an item's department from its name.
function guessDepartment(name) {
  // "Egg free" says what is not in it, so it is no help here.
  const text = name.replace(/[\p{L}]+[\s-]free\b/giu, " ");
  const words = plainWords(text);
  if (words.includes("frozen")) return "frozen";
  if (words.includes("canned") || words.includes("dried")) return "pantry";
  // What follows a comma, bracket, "with" or "for" is usually extra detail.
  const mainPart = text.split(/[,(]|\s(?:with|for)\s/i)[0];
  return matchDepartment(plainWords(mainPart)) || matchDepartment(words) || "other";
}
