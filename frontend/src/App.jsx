import { useMemo, useState } from 'react';
import CameraScanner from './components/CameraScanner.jsx';
import NutritionResult from './components/NutritionResult.jsx';
import { TodayBar, TodaySheet } from './components/TodayTracker.jsx';
import GoalSheet from './components/GoalSheet.jsx';
import { useTodayLog } from './today.js';
import { useGoal } from './goals.js';
import { combineMeal } from './meal.js';
import { loadImageFile, lookupFood, resizeImage, scanImage } from './api.js';

export default function App() {
  const [status, setStatus] = useState('idle'); // idle | scanning | done
  const [result, setResult] = useState(null);
  const [extras, setExtras] = useState([]);
  const meal = useMemo(() => (result?.isFood ? combineMeal(result, extras) : result), [result, extras]);
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState(null);
  const today = useTodayLog();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pending, setPending] = useState(null);
  const [addedResult, setAddedResult] = useState(null);
  const goal = useGoal();
  const [goalOpen, setGoalOpen] = useState(false);

  function editGoal() {
    closeSheet();
    setGoalOpen(true);
  }

  function saveGoal(value) {
    goal.save(value);
    setGoalOpen(false);
  }

  function openAdd(entry) {
    setPending(entry);
    setSheetOpen(true);
  }

  function closeSheet() {
    setSheetOpen(false);
    setPending(null);
  }

  function confirmAdd(entry) {
    today.add(entry);
    setAddedResult(meal);
    closeSheet();
  }

  async function analyze(source) {
    setError(null);
    setStatus('scanning');
    try {
      const blob = await resizeImage(source);
      setPhoto(URL.createObjectURL(blob));
      setResult(await scanImage(blob));
      setExtras([]);
      setStatus('done');
    } catch (e) {
      setError(e.message);
      setStatus('idle');
      setPhoto((url) => {
        if (url) URL.revokeObjectURL(url);
        return null;
      });
    }
  }

  async function analyzeFile(file) {
    try {
      await analyze(await loadImageFile(file));
    } catch (e) {
      setError(e.message);
    }
  }

  // Errors propagate so the correction form can show them in place.
  async function correct(foodName) {
    setResult(await lookupFood(foodName));
  }

  async function addExtra(foodName) {
    const item = await lookupFood(foodName);
    if (!item.isFood) throw new Error("That doesn't look like a food.");
    setExtras((list) => [...list, item]);
  }

  function removeExtra(index) {
    setExtras((list) => list.filter((_, i) => i !== index));
  }

  function reset() {
    if (photo) URL.revokeObjectURL(photo);
    setPhoto(null);
    setResult(null);
    setExtras([]);
    setStatus('idle');
  }

  return (
    <div className="app">
      <header>
        <svg className="logo-mark" viewBox="0 0 34 24" aria-hidden="true">
          <defs>
            <linearGradient id="leaf" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#38bdf8" />
              <stop offset="1" stopColor="#34d399" />
            </linearGradient>
          </defs>
          <path d="M6 22C6 10 14 3 30 2c0 14-8 20-20 20" fill="url(#leaf)" />
          <path d="M6 22 20 10" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        <h1 className="logo">NutriScan</h1>
      </header>

      <main>
        {status === 'done' && meal ? (
          <NutritionResult
            result={meal}
            parts={result.isFood ? [result, ...extras] : [result]}
            photo={photo}
            onReset={reset}
            onCorrect={correct}
            onAddExtra={addExtra}
            onRemoveExtra={removeExtra}
            onAddToday={openAdd}
            added={addedResult === meal}
            onOpenToday={() => setSheetOpen(true)}
          />
        ) : (
          <div>
            <TodayBar
              items={today.items}
              goal={goal.goal}
              targets={goal.targets}
              onOpen={() => setSheetOpen(true)}
              onEditGoal={editGoal}
            />
            <CameraScanner
              onCapture={analyze}
              onFile={analyzeFile}
              disabled={status === 'scanning'}
              snapshot={status === 'scanning' ? photo : null}
              scanning={status === 'scanning'}
            />
            {error && <div className="error">⚠️ {error}</div>}
          </div>
        )}
      </main>

      {sheetOpen && (
        <TodaySheet
          items={today.items}
          goal={goal.goal}
          targets={goal.targets}
          pending={pending}
          onConfirm={confirmAdd}
          onRemove={today.remove}
          onClose={closeSheet}
          onEditGoal={editGoal}
        />
      )}

      {goalOpen && <GoalSheet goal={goal.goal} onSave={saveGoal} onClose={() => setGoalOpen(false)} />}

      <footer>≈ estimates · not medical advice</footer>
    </div>
  );
}
