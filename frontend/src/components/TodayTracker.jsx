import { useEffect, useRef, useState } from 'react';
import { MICRO_LABELS, totals, withGrams } from '../today.js';
import { GOALS, MAX_WEIGHT, MIN_WEIGHT, clampWeight, goalByKey } from '../goals.js';

const pct = (value, max) => `${Math.min(100, (value / max) * 100)}%`;

export function useSheet(onClose) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);
}

// Native listeners so touchmove can preventDefault and stop the page from overscrolling mid-drag.
function useDragToClose(ref, onClose) {
  useEffect(() => {
    const sheet = ref.current;
    let startY = null;
    let startTime = 0;
    let dy = 0;

    const onStart = (e) => {
      startY = sheet.scrollTop <= 0 ? e.touches[0].clientY : null;
      startTime = Date.now();
      dy = 0;
    };
    const onMove = (e) => {
      if (startY === null) return;
      dy = e.touches[0].clientY - startY;
      if (dy <= 0) {
        sheet.style.transform = '';
        return;
      }
      e.preventDefault();
      sheet.style.transition = 'none';
      sheet.style.transform = `translateY(${dy}px)`;
    };
    const onEnd = () => {
      if (startY === null) return;
      startY = null;
      const fast = dy > 40 && dy / Math.max(1, Date.now() - startTime) > 0.5;
      sheet.style.transition = 'transform 0.2s ease-out';
      if (dy > sheet.offsetHeight * 0.25 || fast) {
        sheet.style.transform = 'translateY(100%)';
        setTimeout(onClose, 180);
      } else {
        sheet.style.transform = '';
      }
    };

    sheet.addEventListener('touchstart', onStart, { passive: true });
    sheet.addEventListener('touchmove', onMove, { passive: false });
    sheet.addEventListener('touchend', onEnd);
    sheet.addEventListener('touchcancel', onEnd);
    return () => {
      sheet.removeEventListener('touchstart', onStart);
      sheet.removeEventListener('touchmove', onMove);
      sheet.removeEventListener('touchend', onEnd);
      sheet.removeEventListener('touchcancel', onEnd);
    };
  }, [ref, onClose]);
}

function GoalChip({ goal, onClick }) {
  const g = goalByKey(goal.goal);
  return (
    <button className="goal-chip" onClick={onClick} aria-label={`Goal: ${g.label}, ${goal.weight} kg. Change`}>
      {g.emoji} {g.label} · {goal.weight} kg
    </button>
  );
}

function GoalPicker({ goal, onChange }) {
  const [draft, setDraft] = useState(goal.weight);
  const setWeight = (value) => {
    setDraft(value);
    if (value !== '' && value >= MIN_WEIGHT && value <= MAX_WEIGHT) onChange({ ...goal, weight: clampWeight(value) });
  };
  const step = (delta) => setWeight(clampWeight((Number(draft) || goal.weight) + delta));
  const invalid = draft === '' || draft < MIN_WEIGHT || draft > MAX_WEIGHT;

  return (
    <>
      <div className="sheet-weight goal-weight">
        <b>Your weight</b>
        <div className="stepper">
          <button onClick={() => step(-1)} aria-label="Decrease body weight by 1 kg">−</button>
          <label>
            <input
              type="number"
              inputMode="numeric"
              min={MIN_WEIGHT}
              max={MAX_WEIGHT}
              value={draft}
              onChange={(e) => setWeight(e.target.value === '' ? '' : Number(e.target.value))}
              onBlur={() => invalid && setDraft(goal.weight)}
              aria-label="Body weight in kilograms"
            />
            kg
          </label>
          <button onClick={() => step(1)} aria-label="Increase body weight by 1 kg">+</button>
        </div>
      </div>
      {invalid && <p className="goal-error">Enter a weight between {MIN_WEIGHT} and {MAX_WEIGHT} kg.</p>}
      <div className="goal-tabs" role="tablist" aria-label="Goal">
        {GOALS.map((option) => (
          <button
            key={option.key}
            role="tab"
            aria-selected={option.key === goal.goal}
            className={option.key === goal.goal ? 'on' : ''}
            onClick={() => onChange({ ...goal, goal: option.key })}
          >
            <span aria-hidden="true">{option.emoji}</span>
            {option.label}
          </button>
        ))}
      </div>
    </>
  );
}

export function TodayBar({ items, goal, targets, onOpen }) {
  const t = totals(items, targets);
  return (
    <div className="tbar">
      <div className="tbar-top">
        <button className="tbar-title" onClick={onOpen} aria-label="Open today's intake">
          Today · {t.calories.toLocaleString()} <small>/ {t.calorieTarget.toLocaleString()} kcal</small>
        </button>
        <GoalChip goal={goal} onClick={onOpen} />
      </div>
      <button className="tbar-body" onClick={onOpen} tabIndex={-1} aria-hidden="true">
        <div className="track"><i style={{ width: pct(t.calories, t.calorieTarget) }} /></div>
        <div className="tbar-grid">
          {t.macros.map((m) => (
            <div key={m.key}>
              <span><i className="dot" style={{ background: m.color }} />{m.label} <b>{m.amount}</b> / {m.max} g</span>
              <div className="track thin"><i style={{ width: pct(m.amount, m.max), background: m.color }} /></div>
            </div>
          ))}
        </div>
      </button>
    </div>
  );
}

// With a pending entry the sheet previews totals including it and asks for confirmation.
export function TodaySheet({ items, goal, targets, pending: estimate, onConfirm, onRemove, onClose, onGoalChange }) {
  const [grams, setGrams] = useState(estimate?.grams ?? 0);
  const valid = grams > 0 && grams <= 5000;
  const pending = estimate && withGrams(estimate, valid ? grams : estimate.grams);
  const step = (delta) => setGrams((g) => Math.min(5000, Math.max(5, Math.round((Number(g) || 0) + delta))));
  const shown = pending ? [...items, pending] : items;
  const t = totals(shown, targets);

  const sheetRef = useRef(null);
  useSheet(onClose);
  useDragToClose(sheetRef, onClose);

  return (
    <>
      <div className="sheet-dim" onClick={onClose} />
      <div ref={sheetRef} className="sheet" role="dialog" aria-modal="true" aria-label="Today's intake">
        <div className="sheet-grab" />
        <div className="sheet-head">
          <div>
            <h3>Today</h3>
            <div className="sub">{shown.length} {shown.length === 1 ? 'item' : 'items'}</div>
          </div>
        </div>
        <GoalPicker goal={goal} onChange={onGoalChange} />
        <div className="goal-kcal">
          <span><b>{t.calories.toLocaleString()}</b> / {t.calorieTarget.toLocaleString()} kcal</span>
          <span>
            {t.calories <= t.calorieTarget
              ? `${(t.calorieTarget - t.calories).toLocaleString()} kcal left`
              : `${(t.calories - t.calorieTarget).toLocaleString()} kcal over`}
          </span>
        </div>
        <div className="track"><i style={{ width: pct(t.calories, t.calorieTarget) }} /></div>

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
      </div>
    </>
  );
}
