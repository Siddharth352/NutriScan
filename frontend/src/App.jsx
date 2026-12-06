import { useState } from 'react';
import CameraScanner from './components/CameraScanner.jsx';
import NutritionResult from './components/NutritionResult.jsx';
import { loadImageFile, resizeImage, scanImage } from './api.js';

export default function App() {
  const [status, setStatus] = useState('idle'); // idle | scanning | done
  const [result, setResult] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState(null);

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

  function reset() {
    if (photo) URL.revokeObjectURL(photo);
    setPhoto(null);
    setResult(null);
    setStatus('idle');
  }

  return (
    <div className="app">
      <header>
        <h1>🥗 NutriScan</h1>
        <p>📸 → 🍎 → 💪</p>
      </header>

      <main>
        {status === 'done' && result ? (
          <NutritionResult result={result} photo={photo} onReset={reset} />
        ) : (
          <div className="card">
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

      <footer>≈ estimates · not medical advice</footer>
    </div>
  );
}
