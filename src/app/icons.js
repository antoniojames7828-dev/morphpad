const svg = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const TAB_ICONS = {
  home: svg('<path d="M4 11 12 4l8 7v8.500h-5.500V14h-5v5.500H4z"/>'),
  games: svg('<path d="M7.500 7.500h9a5 5 0 0 1 4.800 6.200l-.6 2.400a2.300 2.300 0 0 1-4 .9L15 15H9l-1.700 2a2.300 2.300 0 0 1-4-.9l-.6-2.400a5 5 0 0 1 4.800-6.200zM8 9.800v3M6.500 11.300h3M15.800 11.300h.01"/>'),
  live: svg('<circle cx="12" cy="12" r="2.200"/><path d="M7.800 16.200a6 6 0 0 1 0-8.400M16.200 7.800a6 6 0 0 1 0 8.400M5 19a10 10 0 0 1 0-14M19 5a10 10 0 0 1 0 14"/>'),
  following: svg('<circle cx="9" cy="8.500" r="3.500"/><path d="M2.800 19.500c.6-3.400 3-5.300 6.200-5.300s5.600 1.900 6.200 5.300M16 5.400a3.500 3.500 0 0 1 0 6.200M18 14.800c1.800.8 2.900 2.400 3.200 4.700"/>'),
  profile: svg('<circle cx="12" cy="8" r="4"/><path d="M4.500 20c.7-3.900 3.600-6 7.500-6s6.800 2.100 7.500 6"/>'),
};

export const LOGO = `<svg viewBox="0 0 48 48" fill="none" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M9 37V17l15 14" stroke="#06B6D4"/><path d="M24 31l15-14v20" stroke="#10B981"/></svg>`;
