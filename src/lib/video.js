/** Where a recipe's video is, and how the app may show it. No pictures or data are fetched from the platforms. */
import { checkLink, youtubeId } from '../importer.js';

/** { platform, url, embed, tall } or null. `embed` is set only for YouTube: TikTok and Instagram open in their own app. */
export function videoOf(link) {
  const found = checkLink(link ?? '');
  if (!found.ok || found.platform === 'website') return null;
  const id = found.platform === 'youtube' ? youtubeId(found.url) : null;
  return { platform: found.platform, url: found.url, tall: /\/shorts\//.test(found.url), embed: id && `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&playsinline=1&rel=0` };
}
/** YouTube's rules: at least 200 by 200 points. */
export const playerHeight = (width, tall) => Math.round(Math.max(200, tall ? Math.min((width * 16) / 9, 520) : (width * 9) / 16));
