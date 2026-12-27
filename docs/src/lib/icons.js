import { trusted } from './html.js';
const P = {
  discover: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  import: '<path d="M12 3.5v11m0 0 4.2-4.2M12 14.5 7.8 10.3M4 15.5V18a2.5 2.5 0 0 0 2.5 2.5h11A2.5 2.5 0 0 0 20 18v-2.5"/>',
  mine: '<path d="M6 3.5h12v17l-6-4.3-6 4.3z"/>', saved: '<path fill="currentColor" d="M6 3.5h12v17l-6-4.3-6 4.3z"/>',
  list: '<path d="m3.5 6.5 1.5 1.5 2.8-3M3.5 16.5 5 18l2.8-3M12 6.5h8.5M12 16.5h8.5"/>',
  back: '<path d="M19.5 12h-15m0 0 6-6m-6 6 6 6"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  filter: '<path d="M4 7h9m5 0h2M4 17h2m5 0h9"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/>',
  open: '<path d="M13.5 4.5h6v6m0-6-9 9M17.5 14v4a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V8A1.5 1.5 0 0 1 6 6.5h4"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-4 3 2.5 3.5-3.5 5 4.5"/>',
  user: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20c.8-3.8 3.7-6 7.5-6s6.7 2.2 7.5 6"/>',
  spark: '<path d="M10.5 4.5c.7 4.3 2.2 5.8 6.5 6.5-4.3.7-5.8 2.2-6.5 6.5-.7-4.3-2.2-5.8-6.5-6.5 4.3-.7 5.8-2.2 6.5-6.5zM18 15.5v5M15.5 18h5"/>',
  edit: '<path d="m4.5 19.5.8-4L16 4.8a1.7 1.7 0 0 1 2.4 0l.8.8a1.7 1.7 0 0 1 0 2.4L8.5 18.7z"/>',
  trash: '<path d="M4.5 6.5h15M9 6.5v-2h6v2M6.5 6.5l.8 13h9.4l.8-13"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
};
export const icon = (n) => trusted(`<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`);
/** The logo: a ladle, "kauha" in Finnish. */
export const logo = trusted('<svg class="logo" viewBox="0 0 48 48" aria-hidden="true"><path d="M30 5.5c5-2 9.5 1 8.5 5.5" fill="none" stroke="currentColor" stroke-width="4.6" stroke-linecap="round"/><path d="M30 5.5 25.5 26" stroke="currentColor" stroke-width="4.6" stroke-linecap="round"/><path d="M7 25h28a14 14 0 0 1-28 0z" fill="currentColor"/></svg>');
