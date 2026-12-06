import { useState } from 'react';

const MACROS = [
  ['protein', 'Protein', 'm-protein'],
  ['carbohydrates', 'Carbs', 'm-carbs'],
  ['fat', 'Fat', 'm-fat'],
  ['fiber', 'Fibre', 'm-fiber'],
];
// Square-root scale keeps small amounts visible while preserving the order between macros.
function barWidth(amount, max) {
  if (!(amount > 0) || !(max > 0)) return 0;
  return Math.max(8, Math.sqrt(amount / max) * 100);
}

const RING_COLORS = ['#3b82f6', '#7c3aed', '#f97316'];
const RADIUS = 70;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function CalorieRing({ calories, split }) {
  const parts = [split.proteinPercent, split.carbsPercent, split.fatPercent];
  const gap = parts.filter((p) => p > 0).length > 1 ? 6 : 0;
  let offset = 0;
  return (
    <div className="ring" title="Calories from protein / carbs / fat">
      <svg viewBox="0 0 170 170">
        <circle className="ring-track" cx="85" cy="85" r={RADIUS} />
        {parts.map((pct, i) => {
          const len = Math.max(0, (pct / 100) * CIRCUMFERENCE - gap);
          const arc = (
            <circle
              key={i}
              cx="85"
              cy="85"
              r={RADIUS}
              stroke={RING_COLORS[i]}
              strokeLinecap={len > 14 ? 'round' : 'butt'}
              strokeDasharray={`${len} ${CIRCUMFERENCE}`}
              strokeDashoffset={-offset}
            />
          );
          offset += (pct / 100) * CIRCUMFERENCE;
          return pct > 0 ? arc : null;
        })}
      </svg>
      <div className="ring-label">
        <strong>{Math.round(calories.amount)}</strong>
        <span>kcal</span>
      </div>
    </div>
  );
}

export default function NutritionResult({ result, photo, onReset }) {
  const [basis, setBasis] = useState('serving');

  if (!result.isFood) {
    return (
      <div className="card result center">
        {photo && <img className="thumb" src={photo} alt="Scanned item" />}
        <h2>That doesn't look like food</h2>
        <p className="tip">Try again with the item centred in the frame.</p>
        <button className="primary" onClick={onReset}>Scan again</button>
      </div>
    );
  }

  const nutrients = basis === 'serving' ? result.perServing : result.per100g;
  const byKey = Object.fromEntries(nutrients.map((n) => [n.key, n]));
  const highest = nutrients.find((n) => n.label === result.dominantMacro);
  const maxMacro = Math.max(...MACROS.map(([key]) => byKey[key]?.amount ?? 0));
  const alsoRich = result.richestIn.filter((n) => n.label !== result.dominantMacro).map((n) => n.label);

  return (
    <div className="card result">
      <div className="result-header">
        {photo && <img className="thumb" src={photo} alt="Scanned item" />}
        <div>
          <h2>{result.foodName}</h2>
          <div className="basis" role="tablist">
            <button className={basis === 'serving' ? 'active' : ''} onClick={() => setBasis('serving')}>
              Serving · {result.servingGrams} g
            </button>
            <button className={basis === '100g' ? 'active' : ''} onClick={() => setBasis('100g')}>
              per 100 g
            </button>
          </div>
        </div>
      </div>

      <div className="summary">
        <CalorieRing calories={byKey.calories} split={result.macroSplit} />

        <ul className="macros">
          {MACROS.map(([key, label, cls]) => {
            const n = byKey[key];
            return (
              <li key={key} className={cls}>
                <div className="macro-row">
                  <span><i />{label}</span>
                  <span>{n.amount} {n.unit}</span>
                </div>
                <div className="bar" title={`${Math.round(n.dailyValuePercent)}% of daily value`}>
                  <div style={{ width: `${barWidth(n.amount, maxMacro)}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {highest && (
        <div className="highest">
          <span className="drop" aria-hidden="true">💧</span>
          <div>
            <small>Highest in</small>
            <strong>{highest.label}</strong>
            {alsoRich.length > 0 && <small className="also">Also rich in {alsoRich.join(', ')}</small>}
          </div>
          <span className="amount">{highest.amount} {highest.unit}</span>
        </div>
      )}

      {result.dailyIntake && (
        <div className="daily">
          <span className="target" aria-hidden="true">🎯</span>
          <div>
            <small>Ideal per day</small>
            <strong>{result.dailyIntake}</strong>
            {result.dailyIntakeNote && <small className="note">{result.dailyIntakeNote}</small>}
          </div>
        </div>
      )}

      {result.healthTip && <p className="tip">{result.healthTip}</p>}

      <details className="more">
        <summary>All nutrients</summary>
        <ul className="nutrients">
          {nutrients.map((n) => (
            <li key={n.key}>
              <span>{n.label}</span>
              <span>
                {n.amount} {n.unit}
                {n.key !== 'calories' && <span className="dv">{Math.round(n.dailyValuePercent)}%</span>}
              </span>
            </li>
          ))}
        </ul>
        <p className="tip">% daily value · 2,000 kcal diet · {Math.round(result.confidence * 100)}% match · {result.nutritionSource}</p>
      </details>

      <button className="primary" onClick={onReset}>Scan again</button>
    </div>
  );
}
