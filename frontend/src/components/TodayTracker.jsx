import { useEffect, useState } from 'react';
import { CALORIE_TARGET, MICRO_LABELS, totals, withGrams } from '../today.js';

const pct = (value, max) => `${Math.min(100, (value / max) * 100)}%`;

export function TodayBar({ items, onOpen }) {
  const t = totals(items);
  return (
    <button className="tbar" onClick={onOpen} aria-label="Open today's intake">
      <div className="tbar-top">
        <span>Today · {t.calories.toLocaleString()} kcal</span>
        <small>{items.length ? `of ${CALORIE_TARGET.toLocaleString()}` : 'nothing logged yet'}</small>
      </div>
      <div className="track"><i style={{ width: pct(t.calories, CALORIE_TARGET) }} /></div>
      <div className="tbar-macros">
        {t.macros.slice(0, 3).map((m) => (
          <span key={m.key}>
            <i className="dot" style={{ background: m.color }} />
            {m.label} <b>{m.amount}g</b>
          </span>
        ))}
      </div>
    </button>
  );
}

// With a pending entry the sheet previews totals including it and asks for confirmation.
export function TodaySheet({ items, pending: estimate, onConfirm, onRemove, onClose }) {
  const [grams, setGrams] = useState(estimate?.grams ?? 0);
  const valid = grams > 0 && grams <= 5000;
  const pending = estimate && withGrams(estimate, valid ? grams : estimate.grams);
  const step = (delta) => setGrams((g) => Math.min(5000, Math.max(5, Math.round((Number(g) || 0) + delta))));
  const shown = pending ? [...items, pending] : items;
  const t = totals(shown);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <>
      <div className="sheet-dim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Today's intake">
        <div className="sheet-grab" />
        <div className="sheet-head">
          <div>
            <h3>Today</h3>
            <div className="sub">{shown.length} {shown.length === 1 ? 'item' : 'items'}</div>
          </div>
          <div className="sheet-kcal">
            <b>{t.calories.toLocaleString()}</b>
            <span className="sub"> / {CALORIE_TARGET.toLocaleString()} kcal</span>
          </div>
        </div>
        <div className="track"><i style={{ width: pct(t.calories, CALORIE_TARGET) }} /></div>

        {t.macros.map((m) => (
          <div key={m.key} className="sheet-row">
            <span><i className="dot" style={{ background: m.color }} />{m.label}</span>
            <div className="track"><i style={{ width: pct(m.amount, m.max), background: m.color }} /></div>
            <span>{m.amount} / {m.max} g</span>
          </div>
        ))}

        {t.micros.length > 0 && (
          <div className="sheet-micros">
            {t.micros.slice(0, 4).map((m) => (
              <span key={m.key}>{MICRO_LABELS[m.key]} {m.pct}%</span>
            ))}
          </div>
        )}

        {shown.length > 0 ? (
          <ul className="sheet-items">
            {shown.map((item) => (
              <li key={item.id} className={item === pending ? 'new' : ''}>
                <span className="name">
                  {item.name}
                  <small>{item === pending ? 'new · ' : ''}{item.grams} g</small>
                </span>
                <span>
                  {Math.round(item.amounts.calories ?? 0)} kcal
                  {item !== pending && (
                    <button className="sheet-remove" onClick={() => onRemove(item.id)} aria-label={`Remove ${item.name}`}>✕</button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="sub sheet-empty">Scan a food and tap “Add to today” to start your log.</p>
        )}

        {pending && (
          <div className="sheet-weight">
            <div>
              <b>How much did you eat?</b>
              <small>
                {Number(grams) === estimate.grams
                  ? 'AI estimate'
                  : <>AI estimated {estimate.grams} g · <button onClick={() => setGrams(estimate.grams)}>reset</button></>}
              </small>
            </div>
            <div className="stepper">
              <button onClick={() => step(-10)} aria-label="Decrease weight by 10 grams">−</button>
              <label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="5000"
                  value={grams}
                  onChange={(e) => setGrams(e.target.value === '' ? '' : Number(e.target.value))}
                  aria-label="Weight in grams"
                />
                g
              </label>
              <button onClick={() => step(10)} aria-label="Increase weight by 10 grams">+</button>
            </div>
          </div>
        )}

        {pending ? (
          <div className="sheet-actions">
            <button className="ghost" onClick={onClose}>Cancel</button>
            <button className="primary" disabled={!valid} onClick={() => onConfirm(pending)}>Add to today</button>
          </div>
        ) : (
          <button className="primary" onClick={onClose}>Done</button>
        )}
        <p className="sheet-note">Saved on this device only · resets at midnight</p>
      </div>
    </>
  );
}
