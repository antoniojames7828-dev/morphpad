/** 940, 1.4K, 2.1M: short enough for a badge. */
export function formatCount(value) {
  if (value < 1000) return String(value);
  const [size, unit] = value < 999_950 ? [1000, 'K'] : [1_000_000, 'M'];
  return `${(value / size).toFixed(1).replace(/\.0$/, '')}${unit}`;
}
