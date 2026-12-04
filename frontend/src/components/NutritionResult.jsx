import { useState } from 'react';

const MACRO_COLORS = { protein: '#22c55e', carbs: '#3b82f6', fat: '#f59e0b' };
const HEADLINE_KEYS = ['calories', 'protein', 'carbohydrates', 'fat', 'fiber'];

export default function NutritionResult({ result, photo, onReset }) {
  const [basis, setBasis] = useState('serving');

  if (!result.isFood) {
    return (
      <div className="card result">
        {photo && <img className="thumb" src={photo} alt="Scanned item" />}
        <h2>Hmm, that doesn't look like food 🤔</h2>
        <p className="muted">{result.description}</p>
        <button className="primary" onClick={onReset}>Scan again</button>
      </div>
    );
  }

  const nutrients = basis === 'serving' ? result.perServing : result.per100g;
  const byKey = Object.fromEntries(nutrients.map((n) => [n.key, n]));
  const { proteinPercent, carbsPercent, fatPercent } = result.macroSplit;

  return (
    <div className="card result">
      <div className="result-header">
        {photo && <img className="thumb" src={photo} alt="Scanned item" />}
        <div>
          <h2>{result.foodName}</h2>
          <p className="muted">{result.description}</p>
          <div className="badges">
            <span className="badge">{Math.round(result.confidence * 100)}% match</span>
            <span className="badge">Source: {result.nutritionSource}</span>
          </div>
        </div>
      </div>

      <div className="toggle" role="tablist">
        <button className={basis === 'serving' ? 'active' : ''} onClick={() => setBasis('serving')}>
          Per serving ({result.servingDescription}, {result.servingGrams} g)
        </button>
        <button className={basis === '100g' ? 'active' : ''} onClick={() => setBasis('100g')}>
          Per 100 g
        </button>
      </div>

      <div className="headline">
        {HEADLINE_KEYS.map((key) => (
          <div key={key} className={`stat stat-${key}`}>
            <div className="stat-value">
              {byKey[key].amount}
              <small>{byKey[key].unit}</small>
            </div>
            <div className="stat-label">{byKey[key].label}</div>
          </div>
        ))}
      </div>

      <section>
        <h3>What it's highest in</h3>
        <div className="insights">
          {result.dominantMacro && (
            <div className="insight">
              <span className="insight-icon">⚖️</span>
              <div>
                <strong>Mostly {result.dominantMacro.toLowerCase()}</strong>
                <div className="muted">Largest macronutrient by weight</div>
              </div>
            </div>
          )}
          {result.richestIn.map((n) => (
            <div key={n.key} className="insight">
              <span className="insight-icon">⭐</span>
              <div>
                <strong>{n.label}</strong>
                <div className="muted">
                  {n.amount} {n.unit} · {n.dailyValuePercent}% of daily value per serving
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3>Calories from macros</h3>
        <div className="macro-bar">
          <div style={{ width: `${proteinPercent}%`, background: MACRO_COLORS.protein }} />
          <div style={{ width: `${carbsPercent}%`, background: MACRO_COLORS.carbs }} />
          <div style={{ width: `${fatPercent}%`, background: MACRO_COLORS.fat }} />
        </div>
        <div className="macro-legend">
          <span><i style={{ background: MACRO_COLORS.protein }} />Protein {proteinPercent}%</span>
          <span><i style={{ background: MACRO_COLORS.carbs }} />Carbs {carbsPercent}%</span>
          <span><i style={{ background: MACRO_COLORS.fat }} />Fat {fatPercent}%</span>
        </div>
      </section>

      <section>
        <h3>Full breakdown</h3>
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
        <p className="footnote">% = share of daily value based on a 2,000 kcal diet.</p>
      </section>

      {result.highlights.length > 0 && (
        <section>
          <h3>Fitness highlights</h3>
          <ul className="highlights">
            {result.highlights.map((h) => <li key={h}>{h}</li>)}
          </ul>
        </section>
      )}

      {result.healthTip && <div className="tip">💡 {result.healthTip}</div>}

      <button className="primary" onClick={onReset}>Scan another item</button>
    </div>
  );
}
