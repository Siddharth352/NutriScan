import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'nutriscan-today';

export const TARGETS = [
  { key: 'protein', label: 'Protein', max: 50, color: '#6366f1' },
  { key: 'carbohydrates', label: 'Carbs', max: 275, color: '#f59e0b' },
  { key: 'fat', label: 'Fat', max: 78, color: '#ec4899' },
  { key: 'fiber', label: 'Fibre', max: 28, color: '#10b981' },
];
export const CALORIE_TARGET = 2000;
const MICROS = ['vitaminC', 'vitaminA', 'calcium', 'iron', 'potassium', 'magnesium'];

function localDate() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Anything stored on an earlier day is discarded so the log starts fresh each morning.
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.date === localDate() && Array.isArray(saved.items)) return saved.items;
  } catch {
    // Corrupt or unavailable storage falls back to an empty day.
  }
  return [];
}

function save(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ date: localDate(), items }));
  } catch {
    // Private mode or full storage: the log still works for this page view.
  }
}

export function toEntry(result, nutrients, basis) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: result.foodName,
    grams: basis === 'serving' ? result.servingGrams : 100,
    amounts: Object.fromEntries(nutrients.map((n) => [n.key, n.amount ?? 0])),
    dv: Object.fromEntries(nutrients.map((n) => [n.key, n.dailyValuePercent ?? 0])),
  };
}

// Nutrient values scale linearly with weight, so a new weight rescales every amount.
export function withGrams(entry, grams) {
  const factor = grams / entry.grams;
  const scale = (values) => Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v * factor]));
  return { ...entry, grams, amounts: scale(entry.amounts), dv: scale(entry.dv) };
}

// Goal targets, when set, replace the generic daily maxima.
export function totals(items, targets) {
  const sum = (field, key) => items.reduce((acc, item) => acc + (item[field][key] ?? 0), 0);
  return {
    calories: Math.round(sum('amounts', 'calories')),
    calorieTarget: targets?.calories ?? CALORIE_TARGET,
    macros: TARGETS.map((t) => ({ ...t, max: targets?.[t.key] ?? t.max, amount: Math.round(sum('amounts', t.key)) })),
    micros: MICROS
      .map((key) => ({ key, pct: Math.round(sum('dv', key)) }))
      .filter((m) => m.pct > 0)
      .sort((a, b) => b.pct - a.pct),
  };
}

export const MICRO_LABELS = {
  vitaminC: 'Vitamin C',
  vitaminA: 'Vitamin A',
  calcium: 'Calcium',
  iron: 'Iron',
  potassium: 'Potassium',
  magnesium: 'Magnesium',
};

export function useTodayLog() {
  const [log, setLog] = useState(() => ({ date: localDate(), items: load() }));

  // Picks up a new day (or another tab's changes) when the tab becomes visible again.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') setLog({ date: localDate(), items: load() });
    };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  const update = useCallback((change) => {
    setLog((current) => {
      const today = localDate();
      const items = change(current.date === today ? current.items : []);
      save(items);
      return { date: today, items };
    });
  }, []);

  const add = useCallback((entry) => update((list) => [...list, entry]), [update]);
  const remove = useCallback((id) => update((list) => list.filter((item) => item.id !== id)), [update]);

  return { items: log.items, add, remove };
}
