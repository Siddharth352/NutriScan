import { useState } from 'react';
import { toEntry } from '../today.js';
import { countLabel, groupItems, pieceCount } from '../meal.js';

// Fibre is part of total carbs, so carbs are shown net of fibre to keep the four shares adding up to 100%.
function macroBreakdown(byKey) {
  const grams = (key) => Math.max(0, byKey[key]?.amount ?? 0);
  const fiber = grams('fiber');
  const rows = [
    { key: 'protein', label: 'Protein', cls: 'm-protein', amount: grams('protein') },
    { key: 'carbs', label: 'Net carbs', cls: 'm-carbs', amount: Math.max(0, grams('carbohydrates') - fiber) },
    { key: 'fat', label: 'Fat', cls: 'm-fat', amount: grams('fat') },
    { key: 'fiber', label: 'Fibre', cls: 'm-fiber', amount: fiber },
  ];
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  rows.forEach((row) => {
    row.amount = Math.round(row.amount * 10) / 10;
    row.exact = total > 0 ? (row.amount / total) * 100 : 0;
    row.pct = Math.floor(row.exact);
  });
  // Largest-remainder rounding so the displayed whole percentages sum to exactly 100.
  if (total > 0) {
    let left = 100 - rows.reduce((sum, row) => sum + row.pct, 0);
    [...rows].sort((a, b) => (b.exact - b.pct) - (a.exact - a.pct)).forEach((row) => {
      if (left > 0 && row.exact > row.pct) {
        row.pct += 1;
        left -= 1;
      }
    });
  }
  return rows;
}

function formatPercent(row) {
  return row.pct === 0 && row.amount > 0 ? '<1%' : `${row.pct}%`;
}

function FoodPrompt({
  onSubmit, prompt, placeholder, action, busyLabel = 'Searching…', triggerClass = 'link', picks,
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (!open) {
    return <button className={triggerClass} onClick={() => setOpen(true)}>{prompt}</button>;
  }

  async function send(value) {
    if (!value.trim() || busy) return;
    setName(value);
    setBusy(true);
    setError(null);
    try {
      await onSubmit(value.trim());
      setOpen(false);
      setName('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function submit(e) {
    e.preventDefault();
    send(name);
  }

  return (
    <form className="fix-food" onSubmit={submit}>
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={placeholder}
        maxLength={60}
        aria-label="Food name"
        disabled={busy}
      />
      <button className="primary" type="submit" disabled={busy || !name.trim()}>
        {busy ? busyLabel : action}
      </button>
      {picks && (
        <div className="quick-picks">
          {picks.map((p) => (
            <button key={p.label} type="button" disabled={busy} onClick={() => send(p.query)}>
              <span aria-hidden="true">{p.icon}</span> {p.label}
            </button>
          ))}
        </div>
      )}
      {error && <div className="error">⚠️ {error}</div>}
    </form>
  );
}

const QUICK_PICKS = [
  { icon: '💪', label: 'Whey', query: '1 scoop whey protein' },
  { icon: '🥛', label: 'Milk', query: '1 cup milk' },
  { icon: '🍯', label: 'Honey', query: '1 tbsp honey' },
  { icon: '🥜', label: 'Peanut butter', query: '1 tbsp peanut butter' },
  { icon: '🍌', label: 'Banana', query: '1 medium banana' },
];

const SWAP_GOALS = [
  { key: 'protein', goal: 'More protein', icon: '💪' },
  { key: 'fiber', goal: 'More fibre', icon: '🌾' },
  { key: 'vitamins', goal: 'More vitamins', icon: '🍊' },
];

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

// Fixed averages for a ~70 kg adult; no AI or network call needed.
const STEPS_PER_KCAL = 25;
const BURN_ACTIVITIES = [
  { label: 'walking', kcalPerMin: 4 },
  { label: 'jogging', kcalPerMin: 9 },
  { label: 'cycling', kcalPerMin: 10 },
];

function formatMinutes(min) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

function BurnCard({ calories }) {
  const kcal = Math.round(calories?.amount ?? 0);
  if (kcal <= 0) return null;
  const steps = Math.max(100, Math.round((kcal * STEPS_PER_KCAL) / 100) * 100);
  return (
    <div className="burn">
      <div className="burn-top">
        <span className="burn-icon" aria-hidden="true">👟</span>
        <div>
          <small>To burn {kcal} kcal</small>
          <strong>≈ {steps.toLocaleString()} steps</strong>
        </div>
      </div>
      <div className="burn-row">
        {BURN_ACTIVITIES.map((a) => (
          <span key={a.label}>
            <b>{formatMinutes(Math.max(1, Math.round(kcal / a.kcalPerMin)))}</b>
            {a.label}
          </span>
        ))}
      </div>
      <small className="burn-note">Estimate for an average adult</small>
    </div>
  );
}

const FIX_PLACEHOLDER = 'What is it? e.g. grated coconut';

function MealItems({ parts, onRemove }) {
  const [main, ...extras] = parts;
  // A scanned plate arrives with its own components; only items the user added can be removed.
  const scanned = main.components?.length > 1
    ? main.components.map((c) => ({ name: c.name, grams: c.grams, count: c.count ?? 1 }))
    : [{ name: main.foodName, grams: main.servingGrams, count: pieceCount(main) }];
  const rows = groupItems([
    ...scanned,
    ...extras.map((e, i) => ({ name: e.foodName, grams: e.servingGrams, index: i })),
  ]);
  if (rows.length < 2 && rows[0]?.count < 2) return null;
  return (
    <ul className="meal-items" aria-label="In this meal">
      {rows.map((row) => {
        const added = row.indices.filter((i) => i !== null);
        const label = countLabel(row.name, row.count);
        return (
          <li key={row.name} className={added.length ? undefined : 'fixed'}>
            <span>{label}</span>
            <b>{Math.round(row.grams)} g</b>
            {added.length > 0 && (
              <button onClick={() => onRemove(added[added.length - 1])} aria-label={`Remove one ${row.name}`}>×</button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function NutritionResult({
  result, parts = [result], photo, onReset, onCorrect, onAddExtra, onRemoveExtra, onAddToday, added, onOpenToday,
}) {
  const [basis, setBasis] = useState('serving');

  if (!result.isFood) {
    return (
      <div className="card result center">
        {photo && <img className="thumb" src={photo} alt="Scanned item" />}
        <h2>That doesn't look like food</h2>
        <p className="tip">Try again with the item centred in the frame.</p>
        <FoodPrompt onSubmit={onCorrect} prompt="Or type what it is" placeholder={FIX_PLACEHOLDER} action="Search" />
        <button className="primary" onClick={onReset}>Scan again</button>
      </div>
    );
  }

  const nutrients = basis === 'serving' ? result.perServing : result.per100g;
  const byKey = Object.fromEntries(nutrients.map((n) => [n.key, n]));
  const highest = nutrients.find((n) => n.label === result.dominantMacro);
  const macros = macroBreakdown(byKey);
  const swaps = SWAP_GOALS
    .map((g) => ({ ...g, text: result.healthierSwaps?.[g.key]?.trim() }))
    .filter((g) => g.text);
  const alsoRich = result.richestIn.filter((n) => n.label !== result.dominantMacro).map((n) => n.label);

  return (
    <div className="card result">
      <div className="result-header">
        {photo && <img className="thumb" src={photo} alt="Scanned item" />}
        <div>
          <h2>{result.foodName}</h2>
          <div className="basis" role="tablist">
            <button className={basis === 'serving' ? 'active' : ''} onClick={() => setBasis('serving')}>
              {parts.length > 1 || parts[0].components?.length > 1 ? 'Meal' : 'Serving'} · {result.servingGrams} g
            </button>
            <button className={basis === '100g' ? 'active' : ''} onClick={() => setBasis('100g')}>
              per 100 g
            </button>
          </div>
        </div>
      </div>
      <MealItems parts={parts} onRemove={onRemoveExtra} />
      <div className="meal-actions">
        <FoodPrompt
          key={`add-${parts.length}`}
          onSubmit={onAddExtra}
          prompt={<><i aria-hidden="true">＋</i>Add to this meal</>}
          triggerClass="add-meal"
          placeholder="e.g. 1 scoop whey protein"
          action="Add"
          busyLabel="Adding…"
          picks={QUICK_PICKS}
        />
        <FoodPrompt
          key={`fix-${parts[0].foodName}`}
          onSubmit={onCorrect}
          prompt="Wrong food?"
          triggerClass="link subtle"
          placeholder={FIX_PLACEHOLDER}
          action="Search"
        />
      </div>

      <div className="summary">
        <CalorieRing calories={byKey.calories} split={result.macroSplit} />

        <ul className="macros">
          {macros.map((row) => {
            return (
              <li key={row.key} className={row.cls}>
                <div className="macro-row">
                  <span><i />{row.label}</span>
                  <span className="grams">{row.amount} g</span>
                </div>
                <div className="bar-row">
                  <div className="bar" title={`${formatPercent(row)} of protein, carbs, fat and fibre by weight`}>
                    <div style={{ width: `${row.exact}%` }} />
                  </div>
                  <b className="pct">{formatPercent(row)}</b>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {added ? (
        <button className="add-today added" onClick={onOpenToday}>✓ Added to today · view</button>
      ) : (
        <button className="add-today" onClick={() => onAddToday(toEntry(result, nutrients, basis))}>
          ＋ Add to today
        </button>
      )}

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

      <BurnCard calories={byKey.calories} />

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

      {swaps.length > 0 && (
        <div className="swap">
          <small>Healthier swaps</small>
          <ul>
            {swaps.map((s) => (
              <li key={s.key}>
                <span className="swap-icon" aria-hidden="true">{s.icon}</span>
                <div>
                  <span className="goal">{s.goal}</span>
                  <strong>{s.text}</strong>
                </div>
              </li>
            ))}
          </ul>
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
