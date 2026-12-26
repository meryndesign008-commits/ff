import { COUNTRIES } from '@/config/countries';
import type { Address } from '@/types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 86_400_000;

export function formatDate(iso: string | Date, withYear = true): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${withYear ? ` ${d.getFullYear()}` : ''}`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${formatDate(d, false)}, ${hh}:${mm}`;
}

export function timeAgo(iso: string, now: number = Date.now()): string {
  const diff = Math.max(now - new Date(iso).getTime(), 0);
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(iso);
}

export function addDays(from: Date, days: number): Date {
  return new Date(from.getTime() + days * DAY_MS);
}

/** "3 – 5 Jan" style arrival window. */
export function formatEtaRange(minDays: number, maxDays: number, from: Date = new Date()): string {
  const a = addDays(from, minDays);
  const b = addDays(from, maxDays);
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()} – ${b.getDate()} ${MONTHS[b.getMonth()]}`
    : `${formatDate(a, false)} – ${formatDate(b, false)}`;
}

export function formatIsoRange(fromIso: string, toIso: string): string {
  const a = new Date(fromIso);
  const b = new Date(toIso);
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()} – ${b.getDate()} ${MONTHS[b.getMonth()]}`
    : `${formatDate(a, false)} – ${formatDate(b, false)}`;
}

export function formatDaysRange(minDays: number, maxDays: number): string {
  return maxDays >= 14 ? `${Math.round(minDays / 7)}–${Math.round(maxDays / 7)} weeks` : `${minDays}–${maxDays} days`;
}

export function formatWeight(grams: number): string {
  return grams >= 1000 ? `${(grams / 1000).toFixed(grams % 1000 === 0 ? 0 : 1)} kg` : `${grams} g`;
}

export function formatCount(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n);
}

export function formatAddressLines(a: Address): string[] {
  if (a.country === 'GH') {
    return [`${a.area}, ${a.city}`, `${a.region} Region`, `Near ${a.landmark}`, `GhanaPost GPS: ${a.ghanaPostGps}`, COUNTRIES.GH.name];
  }
  return [a.line1, a.line2, a.town, a.county, a.postcode, COUNTRIES.UK.name].filter((v): v is string => Boolean(v));
}

export function formatAddressShort(a: Address): string {
  return a.country === 'GH' ? `${a.area}, ${a.city}` : `${a.town}, ${a.postcode}`;
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

let idCounter = 0;
export function uid(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}${idCounter.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}
