/**
 * Date-range utilities for filtering invoices, transactions, and analytics reports.
 */

/**
 * Get start and end Date boundaries for named presets or custom range.
 * @param {'today'|'week'|'month'|'year'|'custom'|'all'} rangeKey
 * @param {string} [customStart] YYYY-MM-DD
 * @param {string} [customEnd] YYYY-MM-DD
 * @returns {{ start: Date | null, end: Date | null }}
 */
export function getDateRangeBounds(rangeKey, customStart = '', customEnd = '') {
  const now = new Date();

  if (rangeKey === 'all') {
    return { start: null, end: null };
  }

  if (rangeKey === 'today') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return { start, end };
  }

  if (rangeKey === 'last7') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return { start, end };
  }

  if (rangeKey === 'last30') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return { start, end };
  }

  if (rangeKey === 'week') {
    const day = now.getDay(); // 0 = Sun
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return { start, end };
  }

  if (rangeKey === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return { start, end };
  }

  if (rangeKey === 'year') {
    const start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return { start, end };
  }

  if (rangeKey === 'custom') {
    const start = customStart ? new Date(`${customStart}T00:00:00`) : null;
    const end = customEnd ? new Date(`${customEnd}T23:59:59.999`) : null;
    return {
      start: start && !Number.isNaN(start.getTime()) ? start : null,
      end: end && !Number.isNaN(end.getTime()) ? end : null,
    };
  }

  return { start: null, end: null };
}

/**
 * Check if an ISO date/timestamp falls inside start/end bounds (inclusive).
 * @param {string} dateStr
 * @param {Date|null} start
 * @param {Date|null} end
 * @returns {boolean}
 */
export function isWithinDateBounds(dateStr, start, end) {
  if (!dateStr) return false;
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return false;
  if (start && target < start) return false;
  if (end && target > end) return false;
  return true;
}
