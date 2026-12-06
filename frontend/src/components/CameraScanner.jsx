import { useEffect, useRef, useState } from 'react';

export default function CameraScanner({ onCapture, onFile, disabled }) {
  const videoRef = useRef(null);
  const fileRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraError, setCameraError] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('No camera · upload 🖼️');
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
            ? 'Camera blocked · allow it or upload 🖼️'
            : 'Camera unavailable · upload 🖼️'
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
      <div className="viewfinder">
        {cameraError ? (
          <div className="camera-error">📷 {cameraError}</div>
        ) : (
          <>
            <video ref={videoRef} playsInline muted />
            <div className="frame" aria-hidden="true" />
            {!ready && <div className="camera-loading">📷…</div>}
          </>
        )}
      </div>

      <div className="actions">
        {!cameraError && (
          <button
            className="shutter"
            onClick={() => onCapture(videoRef.current)}
            disabled={disabled || !ready}
            aria-label="Scan item"
          >
            <span />
          </button>
        )}
        <button
          className="secondary icon"
          onClick={() => fileRef.current.click()}
          disabled={disabled}
          aria-label="Upload photo"
          title="Upload photo"
        >
          🖼️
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
