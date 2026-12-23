/**
 * Parses currency strings from iOS Shortcuts, Apple Pay, ES/CO (`$ 35.000,00`),
 * or EN/US (`$35,000.00`) locales into clean floating/integer numbers.
 */
export function parseFlexibleAmount(raw: number | string | undefined): number {
  if (typeof raw === 'number') return raw;
  if (typeof raw !== 'string') return NaN;

  const stripped = raw.replace(/[^0-9.,-]/g, '').trim();
  if (!stripped) return NaN;

  const lastComma = stripped.lastIndexOf(',');
  const lastDot = stripped.lastIndexOf('.');

  let normalized = stripped;

  if (lastComma !== -1 && lastDot !== -1) {
    // Whichever separator appears last is the decimal separator
    if (lastComma > lastDot) {
      // Spanish/CO format: 35.000,00
      normalized = stripped.replace(/\./g, '').replace(',', '.');
    } else {
      // US format: 35,000.00
      normalized = stripped.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    // Only commas: 35,00 (decimal) vs 35,000 (thousands)
    if (/,\d{1,2}$/.test(stripped) && !/,\d{3}$/.test(stripped)) {
      normalized = stripped.replace(',', '.');
    } else {
      normalized = stripped.replace(/,/g, '');
    }
  } else if (lastDot !== -1) {
    // Only dots: 35.00 (decimal) vs 35.000 / 1.250.000 (thousands)
    if (/^\-?\d+\.\d{1,2}$/.test(stripped)) {
      normalized = stripped;
    } else {
      normalized = stripped.replace(/\./g, '');
    }
  }

  return parseFloat(normalized);
}
