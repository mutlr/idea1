/** Screens wrap long lines. Join a line to the one before when that one ran to the edge. */
export function joinWrapped(text) {
  const lines = text.split('\n').map((l) => l.replace(/\s+/g, ' ').trim());
  const width = Math.max(0, ...lines.map((l) => l.length));
  const out = [];
  let previous = '';
  for (const l of lines) {
    const starts = /^(?:[-–•*·]|\d|[¼½¾⅓⅔]|step\b|ingredients|method|instructions|ainekset|ohje)/i.test(l);
    if (out.length && l && previous && !starts && previous.length > Math.max(24, width * 0.7) && !/[.:!?]$/.test(previous)) out[out.length - 1] += ` ${l}`;
    else out.push(l);
    previous = l;
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
