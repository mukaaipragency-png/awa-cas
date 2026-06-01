import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date) {
  return new Intl.DateTimeFormat('en-TZ', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Dar_es_Salaam',
  }).format(new Date(date))
}

export function formatCurrency(amount: number, currency: 'USD' | 'TZS' = 'TZS') {
  return new Intl.NumberFormat('sw-TZ', { style: 'currency', currency }).format(amount)
}

export function truncate(str: string, n: number) {
  return str.length > n ? str.slice(0, n - 1) + '...' : str
}

export function getLanguageLabel(lang: string) {
  const map: Record<string, string> = {
    en: 'English',
    sw: 'Kiswahili',
    'sw-mix': 'Swanglish',
  }
  return map[lang] || lang
}
