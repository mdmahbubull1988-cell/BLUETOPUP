export const MAX_PRODUCT_IMAGES = 5;
export const MAX_IMAGE_CHAR_LENGTH = 84000;
export const MAX_AVATAR_CHAR_LENGTH = 45000;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ছবি পড়া যায়নি।'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('সঠিক ছবির ফাইল নয়।'));
    img.src = src;
  });
}

export async function compressAvatarImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('শুধুমাত্র JPG, PNG বা WEBP ছবি আপলোড করা যাবে।');
  }
  const rawUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawUrl);

  const srcW = img.width || 1;
  const srcH = img.height || 1;
  const cropSize = Math.min(srcW, srcH);
  const sx = Math.max(0, Math.round((srcW - cropSize) / 2));
  const sy = Math.max(0, Math.round((srcH - cropSize) / 2));

  const tryEncodeSquare = (dim: number, quality: number, mime: string): string => {
    const canvas = document.createElement('canvas');
    canvas.width = dim;
    canvas.height = dim;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawUrl;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, dim, dim);
    ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, dim, dim);
    return canvas.toDataURL(mime, quality);
  };

  const attempts: Array<[number, number, string]> = [
    [220, 0.82, 'image/webp'],
    [200, 0.76, 'image/jpeg'],
    [160, 0.68, 'image/jpeg'],
    [128, 0.6, 'image/jpeg'],
  ];

  for (const [dim, q, mime] of attempts) {
    const result = tryEncodeSquare(dim, q, mime);
    if (result.length <= MAX_AVATAR_CHAR_LENGTH) {
      return result;
    }
  }

  throw new Error('ছবির সাইজ অনেক বড়, অনুগ্রহ করে অন্য একটি ছবি বেছে নিন।');
}

export async function compressGalleryImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('শুধুমাত্র JPG, PNG বা WEBP ছবি আপলোড করা যাবে।');
  }
  const rawUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawUrl);

  const tryEncode = (maxDim: number, quality: number, mime: string): string => {
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round((img.width || maxDim) * scale));
    const height = Math.max(1, Math.round((img.height || maxDim) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawUrl;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL(mime, quality);
  };

  const attempts: Array<[number, number, string]> = [
    [520, 0.8, 'image/webp'],
    [480, 0.72, 'image/jpeg'],
    [400, 0.62, 'image/jpeg'],
    [320, 0.55, 'image/jpeg'],
  ];

  for (const [dim, q, mime] of attempts) {
    const result = tryEncode(dim, q, mime);
    if (result.length <= MAX_IMAGE_CHAR_LENGTH) {
      return result;
    }
  }

  throw new Error('ছবির সাইজ অনেক বড়, অনুগ্রহ করে তুলনামূলক ছোট ছবি দিন।');
}

export function isValidImageSrc(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_IMAGE_CHAR_LENGTH) return false;
  return (
    /^https?:\/\//i.test(trimmed) ||
    /^\/[a-zA-Z0-9_\-./]+$/.test(trimmed) ||
    /^data:image\/(png|jpeg|jpg|webp|svg\+xml);/i.test(trimmed)
  );
}

function makePresetSvgDataUri(
  from: string,
  to: string,
  badge: string,
  title: string
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${from}"/><stop offset="100%" stop-color="${to}"/></linearGradient></defs><rect width="320" height="240" fill="url(#g)"/><circle cx="265" cy="45" r="54" fill="#FFFFFF" opacity="0.10"/><circle cx="50" cy="205" r="64" fill="#FFFFFF" opacity="0.08"/><polygon points="160,44 196,82 160,120 124,82" fill="#FFFFFF" opacity="0.28"/><polygon points="160,54 186,82 160,110 134,82" fill="#FFFFFF" opacity="0.72"/><text x="160" y="156" font-family="sans-serif" font-size="18" font-weight="800" text-anchor="middle" fill="#CBE4FF">${badge}</text><text x="160" y="186" font-family="sans-serif" font-size="22" font-weight="800" text-anchor="middle" fill="#FFFFFF">${title}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const PRESET_PRODUCT_IMAGES: Array<{ label: string; url: string }> = [
  {
    label: 'Diamond Pack',
    url: makePresetSvgDataUri('#1E88E5', '#0B4A93', 'FREE FIRE BD', 'Diamond Top-Up'),
  },
  {
    label: 'Weekly Pass',
    url: makePresetSvgDataUri('#F59E0B', '#B45309', 'MEMBERSHIP', 'Weekly Pass'),
  },
  {
    label: 'Monthly Pass',
    url: makePresetSvgDataUri('#F97316', '#C2410C', 'VIP PASS', 'Monthly Pass'),
  },
  {
    label: 'Level Up / Evo',
    url: makePresetSvgDataUri('#6366F1', '#4338CA', 'SPECIAL PASS', 'Evo & Level Up'),
  },
  {
    label: 'Gift Voucher',
    url: makePresetSvgDataUri('#0EA5E9', '#0369A1', 'DIGITAL CODE', 'Game Voucher'),
  },
  {
    label: 'E-Commerce Item',
    url: makePresetSvgDataUri('#14B8A6', '#0F766E', 'OFFICIAL STORE', 'Featured Product'),
  },
];
