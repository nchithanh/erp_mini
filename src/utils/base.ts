/** Vite `base` luôn kết thúc bằng `/`. Router basename bỏ trailing slash. */
export const ROUTER_BASENAME = import.meta.env.BASE_URL.replace(/\/$/, '') || undefined

export function appHomeHref() {
  return import.meta.env.BASE_URL || '/'
}
