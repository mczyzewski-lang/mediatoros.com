import type { PracticeBrand } from './types';

export function isHexColour(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

function luminance(hex: string): number {
  const ch = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Text colour that stays readable on the practice's own colour. */
export function textOn(colour: string): string {
  if (!isHexColour(colour)) return '#FFFFFF';
  return contrast(colour, '#FFFFFF') >= contrast(colour, '#153E35') ? '#FFFFFF' : '#153E35';
}

export function initialsFrom(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0]![0]! + words[1]![0]! : (words[0] ?? '').slice(0, 2)).toUpperCase();
}

export function cleanDomain(value: string): string {
  return value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[^a-z0-9.-]/g, '').slice(0, 60);
}

export function normaliseBrand(patch: Partial<PracticeBrand>, current: PracticeBrand): PracticeBrand {
  const next = { ...current, ...patch };
  return {
    name: next.name.slice(0, 40),
    initials: next.initials.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 3),
    colour: isHexColour(next.colour) ? next.colour.toUpperCase() : current.colour,
    domain: cleanDomain(next.domain),
  };
}

export const DEFAULT_BRAND: PracticeBrand = {
  name: 'Harbour Family Mediation',
  initials: 'HF',
  colour: '#2F5D8A',
  domain: 'portal.harbour-mediation.example',
};
