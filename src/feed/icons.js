const line = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const FEED_ICONS = {
  heart: line('<path d="M12 20.300S3.300 15 3.300 9a4.700 4.700 0 0 1 8.700-2.500A4.700 4.700 0 0 1 20.700 9c0 6-8.700 11.300-8.700 11.300z"/>'),
  comment: line('<path d="M12 4a8.200 8.200 0 1 1-3.800 15.500L4 20.500l1.100-4A8.200 8.200 0 0 1 12 4z"/>'),
  link: line('<path d="M10 14a4.200 4.200 0 0 0 6 0l3.200-3.200a4.240 4.240 0 0 0-6-6L11.800 6.200M14 10a4.200 4.200 0 0 0-6 0l-3.200 3.200a4.240 4.240 0 0 0 6 6l1.400-1.400"/>'),
  invite: line('<circle cx="10" cy="8.500" r="3.700"/><path d="M3 20c.6-3.800 3.300-6 7-6 1.500 0 2.800.4 3.900 1M18 14v6M15 17h6"/>'),
  eye: line('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>'),
  globe: line('<circle cx="12" cy="12" r="8.800"/><path d="M3.200 12h17.600M12 3.200c5 5.300 5 12.300 0 17.600M12 3.200c-5 5.300-5 12.300 0 17.600"/>'),
  mic: line('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>'),
  pad: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M7.500 7h9a5 5 0 0 1 4.900 6.100l-.7 2.900a2.400 2.400 0 0 1-4.200 1L15 15H9l-1.500 2a2.400 2.400 0 0 1-4.200-1l-.7-2.900A5 5 0 0 1 7.500 7zM7.300 9.300v1.400H5.900v1.600h1.400v1.400h1.600v-1.400h1.400v-1.600H8.900V9.300zM15 12.200a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm2.300-2.600a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"/></svg>',
  like: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 20.500S3 15.200 3 9a4.900 4.900 0 0 1 9-2.700A4.900 4.900 0 0 1 21 9c0 6.200-9 11.500-9 11.500z"/></svg>',
  send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3.200 20.300 21.300 12.700c.6-.3.600-1.100 0-1.400L3.200 3.700c-.6-.2-1.200.4-1 1L4.500 11l9 1-9 1-2.300 6.300c-.2.600.4 1.200 1 1z"/></svg>',
};
