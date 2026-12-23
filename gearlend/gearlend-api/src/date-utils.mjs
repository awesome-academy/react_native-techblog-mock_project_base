import { TZ_OFFSET_MIN } from './config.mjs';

const DAY_MS = 86400e3;
const toMs = (date) => Date.parse(`${date}T00:00:00Z`);

export const todayStr = () => new Date(Date.now() + TZ_OFFSET_MIN * 60e3).toISOString().slice(0, 10);
export const addDays = (date, n) => new Date(toMs(date) + n * DAY_MS).toISOString().slice(0, 10);
export const daysBetween = (from, to) => Math.round((toMs(to) - toMs(from)) / DAY_MS);
export const isDateStr = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toMs(s)) && new Date(toMs(s)).toISOString().startsWith(s);
export const rangesOverlap = (a, b) => a.startDate <= b.endDate && b.startDate <= a.endDate;
export const localTimeIso = (date, hhmm) => new Date(Date.parse(`${date}T${hhmm}:00Z`) - TZ_OFFSET_MIN * 60e3).toISOString();
