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
        setCameraError('Camera not supported in this browser. Upload a photo instead.');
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
            ? 'Camera permission denied. Allow camera access or upload a photo.'
            : 'Could not start the camera. Upload a photo instead.'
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
            {!ready && <div className="camera-loading">Starting camera…</div>}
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
        <button className="secondary" onClick={() => fileRef.current.click()} disabled={disabled}>
          Upload photo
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
