const line = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const FEED_ICONS = {
  like: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 20.500S3 15.200 3 9a4.900 4.900 0 0 1 9-2.700A4.900 4.900 0 0 1 21 9c0 6.200-9 11.500-9 11.500z"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.500 4.200c0-.9 1-1.300 1.600-.7l6.700 7c.4.400.4 1 0 1.400l-6.700 7c-.6.600-1.600.2-1.600-.7v-3.400c-5 0-8.300 1.400-10.600 4.400-.4.500-1.100.2-1-.4.700-5.600 4-10 11.600-10.700z"/></svg>',
  join: line('<path d="M7.500 8h6.300M4 16.800a2.300 2.300 0 0 1-1.400-2.700l.6-2.300A5 5 0 0 1 7.500 8M12.500 15H9l-1.700 1.700A2.300 2.300 0 0 1 4 16.800M7.500 10.300v2.800M6.100 11.700h2.800M18 7v10M13.800 12h8.400"/>'),
  chat: line('<path d="M4 5.500h16v10.500h-8L7.500 20v-4H4z"/>'),
  eye: line('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>'),
  send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3.200 20.300 21.300 12.700c.6-.3.600-1.100 0-1.400L3.200 3.700c-.6-.2-1.200.4-1 1L4.500 11l9 1-9 1-2.300 6.300c-.2.600.4 1.200 1 1z"/></svg>',
};
