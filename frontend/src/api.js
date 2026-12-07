const CLIENT_ID_KEY = 'nutriscan-client-id';

function randomId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Random per-browser ID used only to count unique visitors; it carries no personal data. */
function clientId() {
  try {
    let id = localStorage.getItem(CLIENT_ID_KEY);
    if (!id) {
      id = randomId();
      localStorage.setItem(CLIENT_ID_KEY, id);
    }
    return id;
  } catch {
    return randomId();
  }
}

export function scanImage(blob) {
  const form = new FormData();
  form.append('image', blob, 'scan.jpg');
  return post('/api/scan', form);
}

export function lookupFood(foodName) {
  return post('/api/lookup', JSON.stringify({ foodName }), { 'Content-Type': 'application/json' });
}

async function post(url, body, headers = {}) {
  const res = await fetch(url, { method: 'POST', body, headers: { ...headers, 'X-Client-Id': clientId() } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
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
