const line = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const solid = (body, box = '0 0 48 48') => `<svg viewBox="${box}" fill="currentColor" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="0" aria-hidden="true">${body}</svg>`;

/** A limb or weapon: a thick rounded line. */
const limb = (d, width) => `<path d="${d}" fill="none" stroke-width="${width}"/>`;
const rifle = (x, y) => `<g transform="translate(${x} ${y})"><path d="M0 1.500h5l1-1.500h9v1h9v1.800H15l-1 1.200h-2.500l1 4.500H9.500L8.500 4H6L0 5z"/></g>`;

export const ICONS = {
  stand: solid(`<circle cx="23" cy="8" r="4.200"/>${limb('M23 16v10', 8)}${limb('M21 27l-3 8-1 9', 4.800)}${limb('M25 27l4 8 2 9', 4.800)}${limb('M22 15l5 6 6-3', 3.800)}${rifle(18, 12.500)}`),
  crouch: solid(`<circle cx="22" cy="11" r="4.200"/>${limb('M21 19l-2 9', 8)}${limb('M19 30l10 1-1 12', 4.800)}${limb('M18 31l-3 8-8 3', 4.800)}${limb('M21 18l6 6 6-4', 3.800)}${rifle(17, 15.500)}`),
  kneel: solid(`<circle cx="21" cy="11" r="4.200"/>${limb('M20 19l-1 11', 8)}${limb('M20 32l11 0 0 11', 4.800)}${limb('M18 32l-1 10-10 1', 4.800)}${limb('M21 18l6 6 6-4', 3.800)}${rifle(17, 15.500)}`),
  jump: solid(`<circle cx="24" cy="10" r="4.200"/>${limb('M24 18v9', 8)}${limb('M21 18l-6-5-1-8', 3.800)}${limb('M27 18l6-5 1-8', 3.800)}${limb('M22 28l-7 5 3 9', 4.600)}${limb('M26 28l6 6-4 8', 4.600)}`),
  aim: line('<circle cx="12" cy="12" r="7.500"/><path d="M12 2v6.500M12 15.500V22M2 12h6.500M15.500 12H22"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>'),
  mode: solid('<g transform="rotate(-42 24 24)"><path d="M20 24c0-7 1.500-12 4-15 2.500 3 4 8 4 15zM20 26h8v13h-8z"/></g><path d="M30 6l1 6 5-3-2 6 7 0-5.500 4L42 22l-7 1 3 5-6-3M11 10l4 5M6 19l6 2" fill="none" stroke-width="2"/>'),
  reload: solid(`<path d="M42 21A18.500 18.500 0 0 0 9 14M6 27a18.500 18.500 0 0 0 33 7M9 6v8.500h8.500M39 42v-8.500h-8.500" fill="none" stroke-width="3"/>
    <g transform="rotate(-42 24 24)"><path d="M15.500 22c0-3 .8-5 2-6.500 1.200 1.500 2 3.500 2 6.500v10h-4zM22 22c0-3 .8-5 2-6.500 1.200 1.500 2 3.500 2 6.500v10h-4zM28.500 22c0-3 .8-5 2-6.500 1.200 1.500 2 3.500 2 6.500v10h-4z"/></g>`),
  fire: solid(`<path d="M24 2v5M24 41v5M2 24h5M41 24h5M8.500 8.500l3 3M36.500 36.500l3 3M39.500 8.500l-3 3M8.500 39.500l3-3" fill="none" stroke-width="1.700" opacity=".65"/>
    <g transform="rotate(-45 24 24)"><path d="M19.800 21c0-7 1.600-11.500 4.200-15 2.600 3.500 4.200 8 4.200 15zM19.800 22.300h8.400L29 38H19zM18.700 39.300h10.600v2.500H18.700z"/></g>`),
  grenade: solid('<path d="M23 17c8 0 12 5.500 12 13s-5 13.500-12 13.500S11 37.500 11 30s4-13 12-13z"/><path d="M19 10h9v5.500h-9z"/><path d="M28 10.500h5l5 14" fill="none" stroke-width="2.800"/><circle cx="14" cy="10.500" r="4" fill="none" stroke-width="2.200"/><path d="M12 27h22M12 34h22M19 18v24M27 18v24" fill="none" stroke="#1b1e21" stroke-width="1.300" opacity=".75"/>'),
  swap: solid('<path d="M18 6v6h24v8H18v6L5 16zM30 22v6H6v8h24v6l13-10z"/>'),
  left: line('<path d="M15.500 4.500 7.500 12l8 7.500" stroke-width="3"/>'),
  right: line('<path d="M8.500 4.500l8 7.500-8 7.500" stroke-width="3"/>'),
  gas: line('<path d="M6 15.500 12 9.500l6 6M6 9.500l6-6 6 6M12 20.500v-6" stroke-width="2.200"/>'),
  brake: line('<rect x="5" y="5" width="14" height="14" rx="3" stroke-width="2.200"/><path d="M9 9v6M12 9v6M15 9v6"/>'),
  drift: line('<path d="M7 3.500 9.500 7 7.500 11 11 15 9 20.500M15 3.500 17.500 7l-2 4 3.500 4-2 5.500" stroke-width="2.200"/>'),
  boost: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.800 1.800 5 13.300h5.700L9.300 22.200 19 9.700h-6.200z"/></svg>',
  camera: line('<path d="M3.500 8h4l1.500-2.500h6L16.500 8h4v11h-17z"/><circle cx="12" cy="13" r="3.300"/>'),
  horn: line('<path d="M4 9.500v5h3.500L16 19V5L7.500 9.500zM19 9.500a4 4 0 0 1 0 5" />'),
  gear: line('<circle cx="12" cy="12" r="3.200"/><path d="M12 2.800v3M12 18.200v3M2.800 12h3M18.200 12h3M5.500 5.500l2.100 2.100M16.400 16.400l2.100 2.100M18.500 5.500l-2.100 2.100M7.600 16.400l-2.100 2.100"/>'),
  invite: line('<circle cx="10" cy="8.500" r="3.700"/><path d="M3 20c.6-3.800 3.300-6 7-6 1.500 0 2.800.4 3.900 1M18 14v6M15 17h6"/>'),
  pad: line('<path d="M7.500 7h9a5 5 0 0 1 4.900 6.100l-.7 2.900a2.400 2.400 0 0 1-4.200 1L15 15H9l-1.500 2a2.400 2.400 0 0 1-4.200-1l-.7-2.900A5 5 0 0 1 7.500 7zM8 9.500v3M6.500 11h3M15.800 11h.01"/>'),
  menu: line('<path d="M9 5.500v13M15 5.500v13" stroke-width="2.600"/>'),
  people: solid('<circle cx="15" cy="15" r="6.500"/><path d="M3 38c0-9 5-14 12-14s12 5 12 14z"/><circle cx="34" cy="15" r="6.500"/><path d="M30 38c0-6-1-9-3-11.500 2-1.700 4-2.500 7-2.500 7 0 12 5 12 14z"/>'),
  person: solid('<circle cx="24" cy="18" r="9"/><path d="M7 46c0-11 7-17 17-17s17 6 17 17z"/>'),
  mic: line('<rect x="9" y="2.500" width="6" height="11.500" rx="3" fill="currentColor"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3.500"/>'),
  bullets: solid('<path d="M5 20c0-6 2-11 4.500-14 2.500 3 4.500 8 4.500 14v22H5zM19.500 20c0-6 2-11 4.500-14 2.500 3 4.500 8 4.500 14v22h-9zM34 20c0-6 2-11 4.500-14 2.500 3 4.500 8 4.500 14v22h-9z"/>'),
  health: solid('<path d="M24 3l17 6v14c0 11-7 18-17 22C14 41 7 34 7 23V9z"/><path d="M24 14v18M15 23h18" fill="none" stroke="#1b1e21" stroke-width="5"/>'),
  checklist: line('<path d="m4 6.500 1.500 1.500L8 5M4 13.500 5.500 15 8 12M12 7h8M12 14h8M12 20h8"/>'),
};
