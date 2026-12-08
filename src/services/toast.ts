import { useSyncExternalStore } from 'react'

export interface ToastItem {
  id: string
  tone: 'ok' | 'err'
  text: string
}

let toasts: ToastItem[] = []
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((l) => l())
}

export function pushToast(tone: ToastItem['tone'], text: string) {
  const id = `toast-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  toasts = [...toasts, { id, tone, text }]
  emit()
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id)
    emit()
  }, 3400)
}

export function toastResult(res: { ok: boolean; error?: string }, ok: string) {
  if (res.ok) pushToast('ok', ok)
  else pushToast('err', res.error || 'Không thực hiện được.')
  return res.ok
}

export function useToasts() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => toasts,
    () => toasts,
  )
}
