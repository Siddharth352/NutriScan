import { useEffect, useRef, useState } from 'react';

export default function CameraScanner({ onCapture, onFile, disabled, snapshot, scanning }) {
  const videoRef = useRef(null);
  const fileRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraError, setCameraError] = useState(null);
  const [ready, setReady] = useState(false);
  const [flash, setFlash] = useState(false);

  // Resume the live feed once the snapshot is cleared (e.g. the scan failed).
  useEffect(() => {
    if (!snapshot && ready && videoRef.current?.paused) {
      videoRef.current.play().catch(() => {});
    }
  }, [snapshot, ready]);

  function capture() {
    const video = videoRef.current;
    video.pause();
    setFlash(true);
    setTimeout(() => setFlash(false), 250);
    onCapture(video);
  }

  useEffect(() => {
    let cancelled = false;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('No camera found · upload a photo');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setReady(true);
      } catch (e) {
        setCameraError(
          e.name === 'NotAllowedError'
            ? 'Camera blocked · allow it or upload a photo'
            : 'Camera unavailable · upload a photo'
        );
      }
    }

    start();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="scanner">
      <div className="frame-wrap">
        <div className="viewfinder">
          {cameraError ? (
            <div className="camera-error">{cameraError}</div>
          ) : (
            <>
              <video ref={videoRef} playsInline muted />
              {!ready && <div className="camera-loading">Starting camera…</div>}
            </>
          )}
          {snapshot && <img className="snapshot" src={snapshot} alt="Captured item" />}
          <div className="corners" aria-hidden="true"><i /><i /><i /><i /></div>
          {scanning && <div className="scan-line" aria-hidden="true" />}
          {flash && <div className="flash" aria-hidden="true" />}
        </div>
      </div>

      <div className="pill" aria-live="polite">
        {scanning ? (
          <>
            <svg className="spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
              <path d="M12 3a9 9 0 1 0 9 9" />
            </svg>
            Analyzing…
          </>
        ) : (
          <>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            Point at any food
          </>
        )}
      </div>

      <div className="actions">
        {!cameraError && (
          <button className="shutter" onClick={capture} disabled={disabled || !ready} aria-label="Scan item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
          </button>
        )}
        <button
          className={cameraError ? 'shutter' : 'icon-btn'}
          onClick={() => fileRef.current.click()}
          disabled={disabled}
          aria-label="Upload photo"
          title="Upload photo"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="3" />
            <circle cx="9" cy="9" r="2" />
            <path d="m21 15-4.5-4.5L5 21" />
          </svg>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) onFile(file);
          }}
        />
      </div>
    </div>
  );
}
