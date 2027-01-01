const svg = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  stand: svg('<circle cx="12" cy="4.2" r="2"/><path d="M12 7v7M8 10l4-2.5L16 10M12 14l-2.5 7M12 14l2.5 7"/>'),
  kneel: svg('<circle cx="11" cy="5.2" r="2"/><path d="M11 8v6M7.5 11.5 11 8.5l4 3M11 14h5v6M11 14l-2.5 6H4.5"/>'),
  crouch: svg('<circle cx="14" cy="7.2" r="2"/><path d="M12.5 9.5 8 14l5 2-2 4M8 14l-3 2M12.5 11l4.5 2"/>'),
  jump: svg('<path d="M6 12.5 12 6.5l6 6M6 18l6-6 6 6"/>'),
  fire: svg('<path d="M9 20h6M9 17h6v-6c0-3.5-1.3-6-3-8-1.700 2-3 4.500-3 8z"/>'),
  aim: svg('<circle cx="12" cy="12" r="6.500"/><path d="M12 2.500v5M12 16.500v5M2.500 12h5M16.500 12h5"/>'),
  reload: svg('<path d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.500 3.500v4h-4"/>'),
  mode: svg('<path d="M7 19v-8c0-2 .8-3.500 1.500-4.500C9.200 7.500 10 9 10 11v8zM14 19v-8c0-2 .8-3.500 1.500-4.500.7 1 1.500 2.500 1.500 4.500v8z"/>'),
  grenade: svg('<circle cx="11" cy="15" r="6"/><path d="M9 9V6h4v3M13 6h3.500l2 4"/>'),
  swap: svg('<path d="M4 8.500h15M15.500 5 19 8.500 15.500 12M20 15.500H5M8.500 12 5 15.500 8.500 19"/>'),
  menu: svg('<path d="M9 5.500v13M15 5.500v13"/>'),
  eye: svg('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>'),
  checklist: svg('<path d="m4 6.500 1.500 1.500L8 5M4 13.500 5.500 15 8 12M12 7h8M12 14h8M12 20h8"/>'),
};
