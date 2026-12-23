import { ORDER_CUTOFF, REMINDER_MINUTES, UTC_OFFSET } from './config.mjs';

const sign = UTC_OFFSET.startsWith('-') ? -1 : 1;
const [offH, offM] = UTC_OFFSET.slice(1).split(':').map(Number);
const OFFSET_MS = sign * (offH * 60 + offM) * 60e3;
const [cutH, cutM] = ORDER_CUTOFF.split(':').map(Number);

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isValidDate(s) {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false;
  const ms = Date.parse(`${s}T00:00:00Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().startsWith(s);
}
export const localDate = (ms = Date.now()) => new Date(ms + OFFSET_MS).toISOString().slice(0, 10);
export const today = () => localDate();
export const currentMonth = () => today().slice(0, 7);

export function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function cutoffMs(date) {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d, cutH, cutM) - OFFSET_MS;
}

export const cutoffIso = (date) => new Date(cutoffMs(date)).toISOString();
export const isBeforeCutoff = (date) => Date.now() < cutoffMs(date);
export const isInReminderWindow = (date) => {
  const left = cutoffMs(date) - Date.now();
  return left > 0 && left <= REMINDER_MINUTES * 60e3;
};

export const shortDate = (date) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
