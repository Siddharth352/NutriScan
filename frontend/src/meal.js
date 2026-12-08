// Mirrors the backend's NutritionCalculator so an added item updates every insight without another request.
const LIMIT_NUTRIENTS = new Set(['calories', 'sugars', 'saturatedFat', 'cholesterol', 'sodium']);
const RICHEST_IN_COUNT = 3;

const round = (value) => Math.round(value * 10) / 10;

function macroSplit(protein, carbs, fat) {
  const p = protein * 4;
  const c = carbs * 4;
  const f = fat * 9;
  const total = p + c + f;
  if (total <= 0) return { proteinPercent: 0, carbsPercent: 0, fatPercent: 0 };
  return { proteinPercent: round((p / total) * 100), carbsPercent: round((c / total) * 100), fatPercent: round((f / total) * 100) };
}

function dominantMacro(protein, carbs, fat, labels) {
  if (protein <= 0 && carbs <= 0 && fat <= 0) return null;
  if (protein >= carbs && protein >= fat) return labels.protein;
  return carbs >= fat ? labels.carbohydrates : labels.fat;
}

// "Apples" and "apple" are the same food.
const foodKey = (name) => name.trim().toLowerCase().replace(/s$/, '');

export const countLabel = (name, count) => (count > 1 ? `${name} ×${count}` : name);

/** How many pieces one result covers, e.g. 3 for a photo of three apples. */
export const pieceCount = (item) => (item.components?.length === 1 ? item.components[0].count ?? 1 : 1);

/**
 * Folds repeated foods into one row each: [{ name, grams, count, indices }].
 * `indices` keeps each entry's `index` (null for scanned items) so one piece can be removed later.
 */
export function groupItems(entries) {
  const groups = new Map();
  for (const { name, grams, count = 1, index = null } of entries) {
    const key = foodKey(name);
    const group = groups.get(key) ?? { name, grams: 0, count: 0, indices: [] };
    group.grams += grams;
    group.count += count;
    group.indices.push(index);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/**
 * Combines a scanned food with items the user added (e.g. a scoop of protein stirred into oats).
 * Amounts and % daily values scale linearly with weight, so the meal is the sum of its servings.
 */
export function combineMeal(main, extras) {
  if (!extras.length) return main;
  const items = [main, ...extras];
  const grams = items.reduce((sum, item) => sum + item.servingGrams, 0);

  const perServing = main.perServing.map((n) => {
    const matches = items.map((item) => item.perServing.find((m) => m.key === n.key));
    return {
      ...n,
      amount: round(matches.reduce((sum, m) => sum + (m?.amount ?? 0), 0)),
      dailyValuePercent: round(matches.reduce((sum, m) => sum + (m?.dailyValuePercent ?? 0), 0)),
    };
  });
  const factor = grams > 0 ? 100 / grams : 0;
  const per100g = perServing.map((n) => ({
    ...n,
    amount: round(n.amount * factor),
    dailyValuePercent: round(n.dailyValuePercent * factor),
  }));

  const byKey = Object.fromEntries(perServing.map((n) => [n.key, n]));
  const labels = Object.fromEntries(perServing.map((n) => [n.key, n.label]));
  const protein = byKey.protein?.amount ?? 0;
  const carbs = byKey.carbohydrates?.amount ?? 0;
  const fat = byKey.fat?.amount ?? 0;

  return {
    ...main,
    foodName: groupItems(items.map((item) => ({ name: item.foodName, grams: item.servingGrams, count: pieceCount(item) })))
      .map((g) => countLabel(g.name, g.count))
      .join(' + '),
    servingGrams: round(grams),
    perServing,
    per100g,
    macroSplit: macroSplit(protein, carbs, fat),
    dominantMacro: dominantMacro(protein, carbs, fat, labels),
    richestIn: perServing
      .filter((n) => !LIMIT_NUTRIENTS.has(n.key) && n.dailyValuePercent >= 1)
      .sort((a, b) => b.dailyValuePercent - a.dailyValuePercent)
      .slice(0, RICHEST_IN_COUNT),
    nutritionSource: [...new Set(items.map((item) => item.nutritionSource))].join(' + '),
  };
}
