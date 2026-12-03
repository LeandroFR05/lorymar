// Iconos SVG propios para no sumar una dependencia al panel.
export function PlusIcon() {
  return (
    <svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true">
      <path d="M24 6v36M6 24h36" stroke="currentColor" strokeWidth="3" />
    </svg>
  )
}

export function ChevronIcon() {
  return (
    <svg className="publication-form__chevron" viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
      <path d="m5 9 7 7 7-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
      <path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
