export async function scanImage(blob) {
  const form = new FormData();
  form.append('image', blob, 'scan.jpg');

  const res = await fetch('/api/scan', { method: 'POST', body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Scan failed (${res.status})`);
  }
  return data;
}

/**
 * Downscales an image so uploads stay small and fast; returns a JPEG blob.
 * Camera frames are centre-cropped to a square to match the square viewfinder.
 */
export function resizeImage(source, maxSize = 1024) {
  const fullWidth = source.videoWidth || source.naturalWidth || source.width;
  const fullHeight = source.videoHeight || source.naturalHeight || source.height;
  const square = Boolean(source.videoWidth);
  const width = square ? Math.min(fullWidth, fullHeight) : fullWidth;
  const height = square ? width : fullHeight;
  const sx = (fullWidth - width) / 2;
  const sy = (fullHeight - height) / 2;
  const scale = Math.min(1, maxSize / Math.max(width, height));

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext('2d').drawImage(source, sx, sy, width, height, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
}

export function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read that image file.'));
    };
    img.src = url;
  });
}
