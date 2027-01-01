const HAIR = [
  '<path d="M17 27c-1-13 6-18 15-18s16 5 15 18c-2-6-4-9-7-10-5 2-13 2-17 0-3 2-5 5-6 10z"/>',
  '<path d="M16 42c-4-24 3-33 16-33s20 9 16 33c-2 2-5 2-6 0 2-9 1-17-3-22-5 3-10 4-15 3-3 5-4 11-2 19-1 2-4 2-6 0z"/>',
  '<circle cx="32" cy="9" r="6"/><path d="M17 28c-1-12 6-17 15-17s16 5 15 17c-3-7-8-10-15-10s-12 3-15 10z"/>',
  '<path d="M17 26c-1-12 6-16 15-16s16 4 15 16l-3-6H20z"/><path d="M19 33c0 12 6 17 13 17s13-5 13-17c-2 4-5 5-8 5H27c-3 0-6-1-8-5z"/>',
];

/** A small drawn portrait, so the preview needs no photos of real people. */
export function portrait(background, skin, hair, style) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${background}"/>
    <path d="M8 66c0-13 10-19 24-19s24 6 24 19z" fill="#1d2740"/><path d="M26 40h12v10c-3 4-9 4-12 0z" fill="${skin}"/>
    <ellipse cx="32" cy="30" rx="13.500" ry="16" fill="${skin}"/><g fill="${hair}">${HAIR[style]}</g>
    <circle cx="26.500" cy="30" r="1.600" fill="#1b1512"/><circle cx="37.500" cy="30" r="1.600" fill="#1b1512"/>
    <path d="M28 ${style === 3 ? 41 : 38}c2.500 2 5.500 2 8 0" fill="none" stroke="#8b3f33" stroke-width="1.800" stroke-linecap="round"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
