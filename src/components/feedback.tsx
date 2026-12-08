import { useEffect, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui'
import { useToasts } from '@/services/toast'

type ConfirmOpts = { title: string; body: string; danger?: boolean; confirmLabel?: string }
type OpenConfirm = ConfirmOpts & { resolve: (ok: boolean) => void }

let opener: ((opts: ConfirmOpts) => Promise<boolean>) | null = null

export function confirmDialog(opts: ConfirmOpts) {
  if (!opener) return Promise.resolve(false)
  return opener(opts)
}

export function ConfirmHost({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<OpenConfirm | null>(null)
  useEffect(() => {
    opener = (opts) => new Promise((resolve) => setCurrent({ ...opts, resolve }))
    return () => {
      opener = null
    }
  }, [])
  const close = (ok: boolean) => {
    current?.resolve(ok)
    setCurrent(null)
  }
  return (
    <>
      {children}
      {current && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-semibold">{current.title}</h2>
            <p className="mt-2 text-sm text-muted">{current.body}</p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={() => close(false)}>
                Hủy
              </Button>
              <Button variant={current.danger ? 'danger' : 'primary'} onClick={() => close(true)}>
                {current.confirmLabel || 'Xác nhận'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export function ToastHost() {
  const toasts = useToasts()
  if (toasts.length === 0) return null
  return (
    <div className="fixed right-4 bottom-4 z-50 flex w-[min(100%-2rem,22rem)] flex-col gap-2">
      {toasts.map((toast) => (
        <div key={toast.id} className={`rounded-xl px-3 py-2 text-sm text-white shadow-lg ${toast.tone === 'ok' ? 'bg-brand-2' : 'bg-red-700'}`} role="status">
          {toast.text}
        </div>
      ))}
    </div>
  )
}
