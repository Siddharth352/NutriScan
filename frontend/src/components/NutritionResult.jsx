import { useState } from 'react';

const MACRO_COLORS = { protein: '#22c55e', carbs: '#3b82f6', fat: '#f59e0b' };
const HEADLINE = [
  ['calories', 'Calories'],
  ['protein', 'Protein'],
  ['carbohydrates', 'Carbs'],
  ['fat', 'Fat'],
  ['fiber', 'Fiber'],
];
const SOURCE_ICON = { USDA: '✅', AI: '🤖', Demo: '🧪' };

export default function NutritionResult({ result, photo, onReset }) {
  const [basis, setBasis] = useState('serving');

  if (!result.isFood) {
    return (
      <div className="card result center">
        {photo && <img className="thumb" src={photo} alt="Scanned item" />}
        <h2>🤔 Not food</h2>
        <button className="primary" onClick={onReset}>📸 Retry</button>
      </div>
    );
  }

  const nutrients = basis === 'serving' ? result.perServing : result.per100g;
  const byKey = Object.fromEntries(nutrients.map((n) => [n.key, n]));
  const { proteinPercent, carbsPercent, fatPercent } = result.macroSplit;
  const sourceIcon = SOURCE_ICON[result.nutritionSource?.split(' ')[0]] ?? '🤖';

  return (
    <div className="card result">
      <div className="result-header">
        {photo && <img className="thumb" src={photo} alt="Scanned item" />}
        <div>
          <h2>{result.foodName}</h2>
          <div className="badges">
            <span className="badge" title="Match confidence">🎯 {Math.round(result.confidence * 100)}%</span>
            <span className="badge" title={`Source: ${result.nutritionSource}`}>{sourceIcon}</span>
          </div>
        </div>
      </div>

      <div className="toggle" role="tablist">
        <button className={basis === 'serving' ? 'active' : ''} onClick={() => setBasis('serving')}>
          🍽️ {result.servingGrams} g
        </button>
        <button className={basis === '100g' ? 'active' : ''} onClick={() => setBasis('100g')}>
          ⚖️ 100 g
        </button>
      </div>

      <div className="headline">
        {HEADLINE.map(([key, label]) => (
          <div key={key} className={`stat stat-${key}`}>
            <div className="stat-value">
              {byKey[key].amount}
              <small>{byKey[key].unit}</small>
            </div>
            <div className="stat-label">{label}</div>
          </div>
        ))}
      </div>

      <div className="chips">
        {result.dominantMacro && <span className="chip">🏆 {result.dominantMacro}</span>}
        {result.richestIn.filter((n) => n.label !== result.dominantMacro).map((n) => (
          <span key={n.key} className="chip" title={`${n.amount} ${n.unit} · daily value`}>
            ⭐ {n.label} {Math.round(n.dailyValuePercent)}%
          </span>
        ))}
        {result.highlights.map((h) => <span key={h} className="chip">✨ {h}</span>)}
      </div>

      <div className="macro-bar" title="Calories from protein / carbs / fat">
        <div style={{ width: `${proteinPercent}%`, background: MACRO_COLORS.protein }} />
        <div style={{ width: `${carbsPercent}%`, background: MACRO_COLORS.carbs }} />
        <div style={{ width: `${fatPercent}%`, background: MACRO_COLORS.fat }} />
      </div>
      <div className="macro-legend">
        <span><i style={{ background: MACRO_COLORS.protein }} />Protein {Math.round(proteinPercent)}%</span>
        <span><i style={{ background: MACRO_COLORS.carbs }} />Carbs {Math.round(carbsPercent)}%</span>
        <span><i style={{ background: MACRO_COLORS.fat }} />Fat {Math.round(fatPercent)}%</span>
      </div>

      {result.healthTip && <div className="tip">💡 {result.healthTip}</div>}

      <details className="more">
        <summary>📊 All nutrients</summary>
        <ul className="nutrients">
          {nutrients.map((n) => (
            <li key={n.key}>
              <div className="nutrient-row">
                <span>{n.label}</span>
                <span>
                  {n.amount} {n.unit}
                  {n.key !== 'calories' && <span className="dv">{n.dailyValuePercent}%</span>}
                </span>
              </div>
              {n.key !== 'calories' && (
                <div className="dv-bar">
                  <div style={{ width: `${Math.min(100, n.dailyValuePercent)}%` }} />
                </div>
              )}
            </li>
          ))}
        </ul>
        <p className="footnote">% daily value · 2,000 kcal</p>
      </details>

      <button className="primary" onClick={onReset}>📸 Scan again</button>
    </div>
  );
}
