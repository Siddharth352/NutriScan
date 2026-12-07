import { useState } from 'react';
import CameraScanner from './components/CameraScanner.jsx';
import NutritionResult from './components/NutritionResult.jsx';
import { TodayBar, TodaySheet } from './components/TodayTracker.jsx';
import { useTodayLog } from './today.js';
import { loadImageFile, lookupFood, resizeImage, scanImage } from './api.js';

export default function App() {
  const [status, setStatus] = useState('idle'); // idle | scanning | done
  const [result, setResult] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState(null);
  const today = useTodayLog();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pending, setPending] = useState(null);
  const [addedResult, setAddedResult] = useState(null);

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
    setAddedResult(result);
    closeSheet();
  }

  async function analyze(source) {
    setError(null);
    setStatus('scanning');
    try {
      const blob = await resizeImage(source);
      setPhoto(URL.createObjectURL(blob));
      setResult(await scanImage(blob));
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

  function reset() {
    if (photo) URL.revokeObjectURL(photo);
    setPhoto(null);
    setResult(null);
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
        {status === 'done' && result ? (
          <NutritionResult
            result={result}
            photo={photo}
            onReset={reset}
            onCorrect={correct}
            onAddToday={openAdd}
            added={addedResult === result}
            onOpenToday={() => setSheetOpen(true)}
          />
        ) : (
          <div>
            <TodayBar items={today.items} onOpen={() => setSheetOpen(true)} />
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
          pending={pending}
          onConfirm={confirmAdd}
          onRemove={today.remove}
          onClose={closeSheet}
        />
      )}

      <footer>≈ estimates · not medical advice</footer>
    </div>
  );
}
