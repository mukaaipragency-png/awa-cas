export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

export const tzs = (n: number | null | undefined) =>
  n === null || n === undefined ? 'Price not set' : 'TZS ' + Number(n).toLocaleString('en-US')

export const day = (t: number | string | undefined) =>
  t
    ? new Date(t).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Africa/Dar_es_Salaam',
      })
    : ''

/** Only https links are shown as clickable. */
export const safeLink = (u: string | undefined) => (/^https:\/\//i.test(u || '') ? u! : '')

export const byNew = <T extends { created: number }>(a: T[]) => [...a].sort((x, y) => y.created - x.created)

/** Whole shillings from a form field, or null when empty or not a number. */
export const toAmount = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? '').replace(/[^0-9]/g, ''))
  return String(v ?? '').trim() === '' || !Number.isFinite(n) ? null : n
}
