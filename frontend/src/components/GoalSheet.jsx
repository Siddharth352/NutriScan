import { useState } from 'react';
import { DEFAULT_WEIGHT, GOALS, MAX_WEIGHT, MIN_WEIGHT, clampWeight, computeTargets, goalByKey } from '../goals.js';
import { TARGETS } from '../today.js';
import { useSheet } from './TodayTracker.jsx';

const color = (key) => TARGETS.find((t) => t.key === key).color;

export default function GoalSheet({ goal, onSave, onClose }) {
  const [weight, setWeight] = useState(goal?.weight ?? DEFAULT_WEIGHT);
  const [goalKey, setGoalKey] = useState(goal?.goal ?? GOALS[0].key);
  const valid = weight >= MIN_WEIGHT && weight <= MAX_WEIGHT;
  const targets = computeTargets(valid ? weight : clampWeight(Number(weight) || DEFAULT_WEIGHT), goalKey);
  const g = goalByKey(goalKey);
  const step = (delta) => setWeight((w) => clampWeight((Number(w) || DEFAULT_WEIGHT) + delta));

  useSheet(onClose);

  const cards = [
    { key: 'protein', label: 'Protein', note: `${g.proteinPerKg} g per kg` },
    { key: 'carbohydrates', label: 'Carbs', note: g.carbsNote },
    { key: 'fiber', label: 'Fibre', note: '14 g per 1,000 kcal' },
    { key: 'fat', label: 'Fat', note: '25% of calories' },
  ];

  return (
    <>
      <div className="sheet-dim" onClick={onClose} />
      <div className="sheet goal-sheet" role="dialog" aria-modal="true" aria-label="Your daily targets">
        <div className="sheet-grab" />
        <h3>Your daily targets</h3>
        <div className="sub">Based on your body weight</div>

        <div className="sheet-weight goal-weight">
          <b>Weight</b>
          <div className="stepper">
            <button onClick={() => step(-1)} aria-label="Decrease weight by 1 kilogram">−</button>
            <label>
              <input
                type="number"
                inputMode="numeric"
                min={MIN_WEIGHT}
                max={MAX_WEIGHT}
                value={weight}
                onChange={(e) => setWeight(e.target.value === '' ? '' : Number(e.target.value))}
                aria-label="Body weight in kilograms"
              />
              kg
            </label>
            <button onClick={() => step(1)} aria-label="Increase weight by 1 kilogram">+</button>
          </div>
        </div>

        <div className="goal-tabs" role="tablist">
          {GOALS.map((option) => (
            <button
              key={option.key}
              role="tab"
              aria-selected={option.key === goalKey}
              className={option.key === goalKey ? 'on' : ''}
              onClick={() => setGoalKey(option.key)}
            >
              <span aria-hidden="true">{option.emoji}</span>
              {option.label}
            </button>
          ))}
        </div>

        <div className="goal-kcal"><b>{targets.calories.toLocaleString()}</b> kcal / day</div>
        <div className="goal-cards">
          {cards.map((c) => (
            <div key={c.key} className="goal-card">
              <span><i className="dot" style={{ background: color(c.key) }} />{c.label}</span>
              <b>{targets[c.key]}<small> g</small></b>
              <small>{c.note}</small>
            </div>
          ))}
        </div>

        {!valid && <p className="goal-error">Enter a weight between {MIN_WEIGHT} and {MAX_WEIGHT} kg.</p>}
        <button className="primary" disabled={!valid} onClick={() => onSave({ goal: goalKey, weight })}>
          Use these targets
        </button>
        <p className="sheet-note">Saved on this device · rough guide from weight only, not medical advice</p>
      </div>
    </>
  );
}
