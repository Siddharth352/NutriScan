import { useCallback, useState } from 'react';

const STORAGE_KEY = 'nutriscan-goal';
export const MIN_WEIGHT = 30;
export const MAX_WEIGHT = 250;
export const DEFAULT_WEIGHT = 70;

// Maintenance is a rough 30 kcal per kg; goals shift calories and protein from there.
export const GOALS = [
  { key: 'muscle', emoji: '💪', label: 'Build muscle', calorieFactor: 1.1, proteinPerKg: 1.8, carbsNote: 'fuel for training' },
  { key: 'lose', emoji: '🔥', label: 'Lose weight', calorieFactor: 0.8, proteinPerKg: 2.0, carbsNote: 'lower to stay in a deficit' },
  { key: 'maintain', emoji: '⚖️', label: 'Maintain', calorieFactor: 1, proteinPerKg: 1.2, carbsNote: 'steady energy' },
];

export const goalByKey = (key) => GOALS.find((g) => g.key === key) ?? GOALS[0];

export const clampWeight = (kg) => Math.min(MAX_WEIGHT, Math.max(MIN_WEIGHT, Math.round(kg)));

// Fat is 25% of calories, fibre 14 g per 1,000 kcal (at least 25 g), carbs fill the remaining calories.
export function computeTargets(weight, goalKey) {
  const goal = goalByKey(goalKey);
  const calories = Math.round((weight * 30 * goal.calorieFactor) / 50) * 50;
  const protein = Math.round(weight * goal.proteinPerKg);
  const fat = Math.round((calories * 0.25) / 9);
  const fiber = Math.max(25, Math.round((calories * 14) / 1000));
  const carbohydrates = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
  return { calories, protein, carbohydrates, fat, fiber };
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && GOALS.some((g) => g.key === saved.goal) && Number.isFinite(saved.weight)) {
      return { goal: saved.goal, weight: clampWeight(saved.weight) };
    }
  } catch {
    // Corrupt or unavailable storage falls back to the default goal.
  }
  return { goal: GOALS[0].key, weight: DEFAULT_WEIGHT };
}

export function useGoal() {
  const [goal, setGoal] = useState(load);

  const save = useCallback((next) => {
    const value = { goal: next.goal, weight: clampWeight(next.weight) };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch {
      // Private mode or full storage: the goal still applies for this page view.
    }
    setGoal(value);
  }, []);

  return { goal, targets: computeTargets(goal.weight, goal.goal), save };
}

// Suggests everyday foods that would cover the remaining protein.
export function proteinTip(remaining) {
  if (remaining <= 0) return '✅ Protein target reached for today.';
  const scoops = Math.max(1, Math.round(remaining / 24));
  const paneer = Math.max(50, Math.round(((remaining / 18) * 100) / 50) * 50);
  return `💡 ${remaining} g protein to go — about ${scoops} ${scoops === 1 ? 'scoop' : 'scoops'} of whey or ${paneer} g paneer.`;
}
