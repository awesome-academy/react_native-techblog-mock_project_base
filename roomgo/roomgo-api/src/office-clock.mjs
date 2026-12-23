import { RULES } from './config.mjs';

const TZ_MS = RULES.utcOffsetMinutes * 60e3;
export const MINUTE = 60e3;
export const DAY = 24 * 3600e3;

let offsetMs = 0;

export const nowMs = () => Date.now() + offsetMs;
export const nowIso = () => new Date(nowMs()).toISOString();
export const setClock = (iso) => {
  offsetMs = iso ? Date.parse(iso) - Date.now() : 0;
};
export const clockOffsetMinutes = () => Math.round(offsetMs / MINUTE);

export const localDate = (ms) => new Date(ms + TZ_MS).toISOString().slice(0, 10);
export const localTime = (ms) => new Date(ms + TZ_MS).toISOString().slice(11, 16);
export const localMinutes = (ms) => {
  const d = new Date(ms + TZ_MS);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};
export const localToMs = (date, time) => Date.parse(`${date}T${time}:00.000Z`) - TZ_MS;
export const addDays = (date, days) => new Date(Date.parse(`${date}T00:00:00.000Z`) + days * DAY).toISOString().slice(0, 10);
export const toMinutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

export const isLocalDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s)) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

export function parseIso(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}
