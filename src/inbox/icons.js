const line = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const solid = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${path}"/></svg>`;

export const INBOX_ICONS = {
  back: line('<path d="M14.500 5 7.500 12l7 7" stroke-width="2.400"/>'),
  more: solid('M5 10.200a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600zm7 0a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600zm7 0a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600z'),
  followers: line('<circle cx="10" cy="8.500" r="3.700"/><path d="M3 20c.6-3.800 3.300-6 7-6 1.500 0 2.800.4 3.900 1M18 14v6M15 17h6"/>'),
  likes: solid('M12 20.500S3 15.200 3 9a4.900 4.900 0 0 1 9-2.700A4.900 4.900 0 0 1 21 9c0 6.200-9 11.500-9 11.500z'),
  requests: line('<path d="M7.500 7.500h9a5 5 0 0 1 4.800 6.200l-.6 2.400a2.300 2.300 0 0 1-4 .9L15 15H9l-1.700 2a2.300 2.300 0 0 1-4-.9l-.6-2.400a5 5 0 0 1 4.800-6.200zM8 9.800v3M6.500 11.300h3M15.800 11.300h.01"/>'),
  invites: line('<path d="M3.500 6.500h17v11h-17zM4 7l8 6 8-6"/>'),
  news: line('<path d="M4 10v4h3l7 4.500v-13L7 10zM18 9.500a4 4 0 0 1 0 5"/>'),
};
