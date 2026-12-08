import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/utils/cn'

export const inputCls =
  'w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20'

const tones = {
  gray: 'bg-slate-100 text-slate-700',
  brand: 'bg-brand-soft text-brand-2',
  green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-800',
  red: 'bg-red-50 text-red-700',
}

export function Badge({ tone = 'gray', children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium', tones[tone])}>{children}</span>
}

export function Button({
  variant = 'primary',
  className,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'outline' | 'ghost' | 'danger' }) {
  const look = {
    primary: 'bg-brand text-white hover:bg-brand-2',
    outline: 'border border-line bg-white text-ink hover:bg-brand-soft',
    ghost: 'text-ink hover:bg-brand-soft',
    danger: 'bg-red-600 text-white hover:bg-red-700',
  }[variant]
  return (
    <button
      type={type}
      className={cn('inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50', look, className)}
      {...props}
    />
  )
}

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  )
}

export function Modal({
  open,
  title,
  onClose,
  children,
  wide,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-3 sm:items-center" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn('max-h-[92vh] w-full overflow-auto rounded-2xl bg-white p-5 shadow-xl', wide ? 'max-w-4xl' : 'max-w-lg')}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" className="rounded-lg px-2 text-muted" onClick={onClose} aria-label="Đóng">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Tabs({ value, onChange, items }: { value: string; onChange: (id: string) => void; items: { id: string; label: string }[] }) {
  return (
    <div className="inline-flex max-w-full gap-1 overflow-auto rounded-xl bg-brand-soft p-1" role="tablist">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={value === item.id}
          onClick={() => onChange(item.id)}
          className={cn('rounded-lg px-3 py-1.5 text-sm whitespace-nowrap', value === item.id ? 'bg-white font-medium text-brand shadow-sm' : 'text-muted')}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}

export function PageHeader({ title, desc, actions }: { title: string; desc?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {desc && <p className="mt-1 max-w-3xl text-sm text-muted">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function KpiCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <article className="rounded-2xl border border-line bg-white p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-2 text-xl font-semibold">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </article>
  )
}

export function Empty({ text }: { text: string }) {
  return <div className="rounded-2xl border border-dashed border-line bg-white px-4 py-10 text-center text-sm text-muted">{text}</div>
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn('rounded-2xl border border-line bg-white p-4', className)}>{children}</section>
}

export interface Column<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  sort?: (row: T) => string | number
}

export function DataTable<T>({ rows, cols, rowKey, pageSize = 10, resetKey = '' }: { rows: T[]; cols: Column<T>[]; rowKey: (row: T) => string; pageSize?: number; resetKey?: string }) {
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(null)
  const [page, setPage] = useState(0)
  useEffect(() => setPage(0), [resetKey, rows.length])
  const sorted = [...rows]
  if (sort) {
    const col = cols.find((c) => c.key === sort.key)
    if (col?.sort) {
      sorted.sort((a, b) => {
        const av = col.sort!(a)
        const bv = col.sort!(b)
        const cmp = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv), 'vi')
        return sort.dir === 'asc' ? cmp : -cmp
      })
    }
  }
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const safePage = Math.min(page, pages - 1)
  const view = sorted.slice(safePage * pageSize, safePage * pageSize + pageSize)
  return (
    <div>
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-line bg-brand-soft/60 text-muted">
            <tr>
              {cols.map((col) => (
                <th key={col.key} className="px-3 py-2 font-medium whitespace-nowrap">
                  {col.sort ? (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1"
                      onClick={() => setSort({ key: col.key, dir: sort?.key === col.key && sort.dir === 'asc' ? 'desc' : 'asc' })}
                    >
                      {col.header}
                      {sort?.key === col.key ? (sort.dir === 'asc' ? ' ↑' : ' ↓') : ''}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.length === 0 && (
              <tr>
                <td colSpan={cols.length} className="px-3 py-8 text-center text-muted">
                  Không có dữ liệu phù hợp.
                </td>
              </tr>
            )}
            {view.map((row) => (
              <tr key={rowKey(row)} className="border-b border-line last:border-0">
                {cols.map((col) => (
                  <td key={col.key} className="px-3 py-2 align-middle">
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-between text-sm text-muted">
        <span>
          {sorted.length === 0 ? '0 dòng' : `${safePage * pageSize + 1}–${Math.min(sorted.length, (safePage + 1) * pageSize)} / ${sorted.length}`}
        </span>
        <div className="flex gap-2">
          <Button variant="outline" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>
            Trước
          </Button>
          <Button variant="outline" disabled={safePage >= pages - 1} onClick={() => setPage(safePage + 1)}>
            Sau
          </Button>
        </div>
      </div>
    </div>
  )
}
