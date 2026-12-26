export type ParsedVideoSource =
  | { kind: 'youtube'; embedUrl: string; thumbUrl: string }
  | { kind: 'facebook'; embedUrl: string }
  | { kind: 'direct'; srcUrl: string };

export function parseTutorialVideoUrl(rawUrl: string): ParsedVideoSource | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');

  // YouTube (watch, youtu.be, shorts, embed)
  if (host === 'youtu.be') {
    const id = parsed.pathname.split('/').filter(Boolean)[0] || '';
    if (/^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
      return {
        kind: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
        thumbUrl: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
      };
    }
  }

  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    let id = '';
    if (parsed.pathname === '/watch') {
      id = parsed.searchParams.get('v') || '';
    } else if (parsed.pathname.startsWith('/shorts/')) {
      id = parsed.pathname.split('/')[2] || '';
    } else if (parsed.pathname.startsWith('/embed/')) {
      id = parsed.pathname.split('/')[2] || '';
    }
    if (/^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
      return {
        kind: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
        thumbUrl: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
      };
    }
  }

  // Facebook video / watch / reel / fb.watch
  if (
    host === 'facebook.com' ||
    host === 'm.facebook.com' ||
    host === 'web.facebook.com' ||
    host === 'fb.watch'
  ) {
    return {
      kind: 'facebook',
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
        parsed.toString()
      )}&show_text=false&width=560`,
    };
  }

  // Direct MP4 / WebM / OGG / MOV video URL (including /api/video/* uploads)
  if (
    (parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.pathname.startsWith('/api/video/')) &&
    /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(parsed.pathname)
  ) {
    return {
      kind: 'direct',
      srcUrl: parsed.toString(),
    };
  }

  return null;
}

export function isValidTutorialVideoUrl(rawUrl: string): boolean {
  return parseTutorialVideoUrl(rawUrl) !== null;
}
