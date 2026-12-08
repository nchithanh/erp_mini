import type { DemoState, LeadStage, Order, Payment, Product, QuoteFee, QuoteLine, Totals, Unit } from '@/types'
import { ORDER_FLOW } from '@/utils/labels'
import { roundK, ymd } from '@/utils/format'

export function stageIndex(stage: LeadStage) {
  const order: LeadStage[] = ['new', 'not_contacted', 'contacted', 'consulting', 'wait_survey', 'surveyed', 'quoted', 'negotiating', 'won', 'lost']
  return order.indexOf(stage)
}

export function orderIndex(status: Order['status']) {
  if (status === 'cancelled') return -1
  return ORDER_FLOW.indexOf(status)
}

export function lineQuantity(unit: Unit, areaM2: number, qty: number, widthCm: number) {
  if (unit === 'm2') return Math.max(1, Math.ceil(areaM2 || 0))
  if (unit === 'mét') return Math.max(1, Math.ceil(widthCm / 100) * Math.max(1, qty))
  return Math.max(1, qty)
}

export function computeLine(input: {
  id?: string
  product: Product
  widthCm: number
  heightCm: number
  qty: number
  unitPrice: number
  discountPct: number
  fabric?: string
  color?: string
}): QuoteLine {
  const area =
    input.product.unit === 'm2'
      ? (input.widthCm / 100) * (input.heightCm / 100) * input.qty
      : input.product.unit === 'mét'
        ? (input.widthCm / 100) * input.qty
        : 0
  const base = input.product.unit === 'm2' || input.product.unit === 'mét' ? area * input.unitPrice : input.qty * input.unitPrice
  const amount = Math.round(base * (1 - (input.discountPct || 0) / 100))
  return {
    id: input.id || `ln-${Math.random().toString(36).slice(2, 8)}`,
    productId: input.product.id,
    name: input.product.name,
    fabric: input.fabric ?? input.product.fabric,
    color: input.color ?? input.product.color,
    unit: input.product.unit,
    widthCm: input.widthCm,
    heightCm: input.heightCm,
    qty: input.qty,
    areaM2: Math.round(area * 100) / 100,
    unitPrice: input.unitPrice,
    discountPct: input.discountPct || 0,
    amount,
  }
}

export function computeTotals(lines: QuoteLine[], fees: QuoteFee[], discountPct: number): Totals {
  const goods = lines.reduce((s, l) => s + l.amount, 0)
  const discount = Math.round(goods * (discountPct || 0) / 100)
  const feeTotal = fees.reduce((s, f) => s + (f.amount || 0), 0)
  return { goods, discount, fees: feeTotal, total: goods - discount + feeTotal }
}

export function paidOf(orderId: string, payments: Payment[]) {
  return payments.filter((p) => p.orderId === orderId).reduce((s, p) => s + p.amount, 0)
}

export function orderMoney(order: Order, payments: Payment[]) {
  const totals = computeTotals(order.lines, order.fees, order.discountPct)
  const paid = paidOf(order.id, payments)
  const active = order.status !== 'cancelled'
  return { ...totals, paid, debt: active ? Math.max(0, totals.total - paid) : 0, active }
}

export function customerLtv(customerId: string, orders: Order[], payments: Payment[]) {
  return orders
    .filter((o) => o.customerId === customerId && o.status !== 'cancelled')
    .reduce((s, o) => s + orderMoney(o, payments).total, 0)
}

export interface DashFilter {
  from: string
  to: string
  saleId: string
  branchId: string
  source: string
}

export function inRange(iso: string, from: string, to: string) {
  const d = ymd(iso)
  return d >= from && d <= to
}

function saleOk(saleId: string | null, f: DashFilter) {
  return f.saleId === 'all' || saleId === f.saleId
}

export function dashboard(state: DemoState, f: DashFilter) {
  const customers = state.customers.filter((c) => {
    if (f.saleId !== 'all' && c.saleId !== f.saleId) return false
    if (f.branchId !== 'all' && c.branchId !== f.branchId) return false
    if (f.source !== 'all' && c.source !== f.source) return false
    return true
  })
  const customerIds = new Set(customers.map((c) => c.id))
  const leads = state.leads.filter((l) => customerIds.has(l.customerId))
  const leadsInRange = leads.filter((l) => inRange(l.createdAt, f.from, f.to))
  const orders = state.orders.filter((o) => customerIds.has(o.customerId) && saleOk(o.saleId, f))
  const ordersInRange = orders.filter((o) => o.status !== 'cancelled' && inRange(o.closedAt, f.from, f.to))
  const quotes = state.quotations.filter((q) => customerIds.has(q.customerId) && saleOk(q.saleId, f))
  const quotesInRange = quotes.filter((q) => inRange(q.createdAt, f.from, f.to))
  const payments = state.payments.filter((p) => customerIds.has(p.customerId) && inRange(p.paidAt, f.from, f.to))
  const revenue = ordersInRange.reduce((s, o) => s + orderMoney(o, state.payments).total, 0)
  const collected = payments.reduce((s, p) => s + p.amount, 0)
  const openDebt = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((s, o) => s + orderMoney(o, state.payments).debt, 0)
  const consultingStages = new Set(['contacted', 'consulting', 'wait_survey', 'surveyed', 'quoted', 'negotiating'])
  const won = leadsInRange.filter((l) => l.stage === 'won').length
  const conversion = leadsInRange.length ? Math.round((won / leadsInRange.length) * 1000) / 10 : 0
  const today = ymd(new Date())
  const overdueTasks = state.tasks.filter((t) => {
    if (t.status === 'done' || t.status === 'cancelled') return false
    if (ymd(t.deadline) >= today) return false
    if (f.saleId !== 'all' && !t.assigneeIds.includes(f.saleId)) return false
    if (t.customerId && !customerIds.has(t.customerId) && f.saleId === 'all' && (f.branchId !== 'all' || f.source !== 'all')) return false
    return true
  })

  const monthly = f.to.slice(0, 7) !== f.from.slice(0, 7) && daysSpan(f.from, f.to) > 45
  const revenueSeries = groupSum(
    ordersInRange.map((o) => ({ key: bucket(o.closedAt, monthly), value: orderMoney(o, state.payments).total })),
  )
  const collectedSeries = groupSum(payments.map((p) => ({ key: bucket(p.paidAt, monthly), value: p.amount })))
  const bySaleMap = new Map<string, number>()
  for (const o of ordersInRange) bySaleMap.set(o.saleId, (bySaleMap.get(o.saleId) || 0) + orderMoney(o, state.payments).total)
  const bySale = [...bySaleMap.entries()].map(([id, value]) => ({
    name: shortName(state.employees.find((e) => e.id === id)?.name || '—'),
    value,
  }))
  const bySourceMap = new Map<string, number>()
  for (const c of customers.filter((c) => inRange(c.createdAt, f.from, f.to))) bySourceMap.set(c.source, (bySourceMap.get(c.source) || 0) + 1)
  const bySource = [...bySourceMap.entries()].map(([name, value]) => ({ name, value }))
  const funnel = state.pipeline.map((p) => ({
    name: p.label,
    value: leadsInRange.filter((l) => l.stage === p.id).length,
  }))
  const scores = rankSales(state, f).map((r) => ({ name: shortName(r.name), value: r.score }))
  const success = quotesInRange.filter((q) => q.status === 'approved').length
  const fail = quotesInRange.filter((q) => q.status === 'rejected' || q.status === 'expired').length
  const open = quotesInRange.filter((q) => q.status === 'draft' || q.status === 'sent' || q.status === 'negotiating').length

  const todayTasks = state.tasks
    .filter((t) => ymd(t.deadline) === today && t.status !== 'done' && t.status !== 'cancelled')
    .filter((t) => f.saleId === 'all' || t.assigneeIds.includes(f.saleId))
    .slice(0, 6)
  const stale = leads
    .filter((l) => l.stage !== 'won' && l.stage !== 'lost')
    .filter((l) => !l.lastCareAt || daysFrom(l.lastCareAt) >= 5)
    .slice(0, 6)
  const waitingQuotes = quotes.filter((q) => q.status === 'sent').slice(0, 6)
  const dueOrders = orders
    .filter((o) => o.status !== 'completed' && o.status !== 'cancelled' && ymd(o.dueDate) <= addDays(today, 7))
    .slice(0, 6)
  const dueDebts = orders
    .filter((o) => o.status !== 'cancelled' && ymd(o.dueDate) < today && orderMoney(o, state.payments).debt > 0)
    .slice(0, 6)
  const recent = state.interactions.filter((i) => customerIds.has(i.customerId)).slice(0, 8)

  return {
    kpis: {
      customers: customers.length,
      newCustomers: customers.filter((c) => inRange(c.createdAt, f.from, f.to)).length,
      consulting: leads.filter((l) => consultingStages.has(l.stage)).length,
      quotesSent: quotesInRange.filter((q) => q.status !== 'draft').length,
      ordersWon: ordersInRange.length,
      revenue,
      collected,
      debt: openDebt,
      conversion,
      overdue: overdueTasks.length,
    },
    monthly,
    revenueSeries,
    collectedSeries,
    bySale,
    bySource,
    funnel,
    scores,
    quotePie: [
      { name: 'Thành công', value: success },
      { name: 'Thất bại / hết hạn', value: fail },
      { name: 'Đang mở', value: open },
    ],
    todayTasks,
    stale,
    waitingQuotes,
    dueOrders,
    dueDebts,
    recent,
    overdueTasks,
  }
}

function daysSpan(from: string, to: string) {
  return Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000)
}

function daysFrom(iso: string) {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 86400000))
}

function addDays(day: string, n: number) {
  const d = new Date(day + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return ymd(d)
}

function bucket(iso: string, monthly: boolean) {
  const d = ymd(iso)
  return monthly ? d.slice(0, 7) : d
}

function groupSum(items: { key: string; value: number }[]) {
  const map = new Map<string, number>()
  for (const it of items) map.set(it.key, (map.get(it.key) || 0) + it.value)
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, value]) => ({ name, doanhSo: value, value }))
}

export function shortName(full: string) {
  const p = full.split(' ').filter(Boolean)
  if (p.length < 2) return full
  return `${p[0]} ${p[p.length - 1]}`
}

export interface SaleScore {
  id: string
  name: string
  leads: number
  contacted: number
  consulting: number
  surveys: number
  quotes: number
  orders: number
  revenue: number
  collected: number
  conversion: number
  care: number
  taskRate: number
  score: number
}

const CONTACTED_AT: LeadStage[] = ['contacted', 'consulting', 'wait_survey', 'surveyed', 'quoted', 'negotiating', 'won', 'lost']
const CONSULT_AT: LeadStage[] = ['consulting', 'wait_survey', 'surveyed', 'quoted', 'negotiating', 'won']

export function saleMetrics(state: DemoState, employeeId: string, from: string, to: string): SaleScore {
  const emp = state.employees.find((e) => e.id === employeeId)
  const leads = state.leads.filter((l) => l.saleId === employeeId && inRange(l.createdAt, from, to))
  const contacted = leads.filter((l) => CONTACTED_AT.includes(l.stage) || !!l.lastCareAt).length
  const consulting = leads.filter((l) => CONSULT_AT.includes(l.stage)).length
  const surveys = state.surveys.filter((s) => s.saleId === employeeId && inRange(s.scheduledAt, from, to)).length
  const quotes = state.quotations.filter((q) => q.saleId === employeeId && q.status !== 'draft' && inRange(q.createdAt, from, to)).length
  const orders = state.orders.filter((o) => o.saleId === employeeId && o.status !== 'cancelled' && inRange(o.closedAt, from, to))
  const revenue = orders.reduce((s, o) => s + orderMoney(o, state.payments).total, 0)
  const collected = state.payments
    .filter((p) => orders.some((o) => o.id === p.orderId) && inRange(p.paidAt, from, to))
    .reduce((s, p) => s + p.amount, 0)
  const tasks = state.tasks.filter((t) => t.assigneeIds.includes(employeeId) && t.status !== 'cancelled' && inRange(t.deadline, from, to))
  const done = tasks.filter((t) => t.status === 'done').length
  const conversion = leads.length ? (orders.length / leads.length) * 100 : 0
  const care = leads.length ? (leads.filter((l) => !!l.lastCareAt).length / leads.length) * 100 : 0
  const taskRate = tasks.length ? (done / tasks.length) * 100 : 0
  return {
    id: employeeId,
    name: emp?.name || '—',
    leads: leads.length,
    contacted,
    consulting,
    surveys,
    quotes,
    orders: orders.length,
    revenue,
    collected,
    conversion: Math.round(conversion * 10) / 10,
    care: Math.round(care * 10) / 10,
    taskRate: Math.round(taskRate * 10) / 10,
    score: 0,
  }
}

export function rankSales(state: DemoState, f: Pick<DashFilter, 'from' | 'to' | 'saleId'>): SaleScore[] {
  const ids = state.employees.filter((e) => e.role === 'Sale' || e.role === 'SaleLeader').map((e) => e.id)
  const rows = ids
    .filter((id) => f.saleId === 'all' || id === f.saleId)
    .map((id) => saleMetrics(state, id, f.from, f.to))
  const maxRev = Math.max(1, ...rows.map((r) => r.revenue))
  const w = state.kpiWeights
  return rows
    .map((r) => {
      const revScore = (r.revenue / maxRev) * 100
      const score = (w.revenue * revScore + w.conversion * r.conversion + w.care * r.care + w.tasks * r.taskRate) / 100
      return { ...r, score: Math.round(score * 10) / 10 }
    })
    .sort((a, b) => b.score - a.score)
}

export function splitPayments(total: number, profile: 'none' | 'deposit' | 'partial' | 'full2' | 'full3' | 'debt') {
  if (profile === 'none' || total <= 0) return [] as number[]
  if (profile === 'deposit') return [roundK(total * 0.3)]
  if (profile === 'partial') return [roundK(total * 0.3), roundK(total * 0.2)]
  if (profile === 'full2') {
    const a = roundK(total * 0.5)
    return [a, total - a]
  }
  if (profile === 'full3') {
    const a = roundK(total * 0.4)
    const b = roundK(total * 0.3)
    return [a, b, total - a - b]
  }
  return [roundK(total * 0.4), roundK(total * 0.25)]
}

export function lowStock(state: DemoState) {
  return state.products.filter((p) => p.status === 'active' && p.stock <= p.threshold)
}

export function findDuplicatePhones(customers: DemoState['customers']) {
  const map = new Map<string, string[]>()
  for (const c of customers) {
    const list = map.get(c.phone) || []
    list.push(c.id)
    map.set(c.phone, list)
  }
  return [...map.entries()].filter(([, ids]) => ids.length > 1)
}

export function alerts(state: DemoState) {
  const today = ymd(new Date())
  const overdue = state.tasks.filter((t) => t.status !== 'done' && t.status !== 'cancelled' && ymd(t.deadline) < today)
  const stale = state.leads.filter((l) => l.stage !== 'won' && l.stage !== 'lost' && (!l.lastCareAt || daysFrom(l.lastCareAt) >= 5))
  const debt = state.orders.filter((o) => o.status !== 'cancelled' && ymd(o.dueDate) < today && orderMoney(o, state.payments).debt > 0)
  const low = lowStock(state)
  return { overdue, stale, debt, low, total: overdue.length + stale.length + debt.length + low.length }
}

export function globalSearch(state: DemoState, query: string) {
  const q = query.trim().toLowerCase()
  if (q.length < 2) return [] as { href: string; label: string; hint: string }[]
  const out: { href: string; label: string; hint: string }[] = []
  for (const c of state.customers) {
    if (`${c.name} ${c.phone} ${c.code} ${c.email}`.toLowerCase().includes(q)) {
      out.push({ href: `/customers/${c.id}`, label: c.name, hint: `${c.code} · ${c.phone}` })
    }
  }
  for (const quote of state.quotations) {
    const name = state.customers.find((c) => c.id === quote.customerId)?.name || ''
    if (`${quote.code} ${name} ${quote.projectName}`.toLowerCase().includes(q)) {
      out.push({ href: `/quotations/${quote.id}`, label: quote.code, hint: `${name} · ${quote.projectName}` })
    }
  }
  for (const order of state.orders) {
    const name = state.customers.find((c) => c.id === order.customerId)?.name || ''
    if (`${order.code} ${name}`.toLowerCase().includes(q)) {
      out.push({ href: `/orders/${order.id}`, label: order.code, hint: name })
    }
  }
  return out.slice(0, 12)
}

export function emptyFees(): QuoteFee[] {
  return [
    { key: 'fabric', label: 'Tiền vải', amount: 0 },
    { key: 'accessory', label: 'Phụ kiện', amount: 0 },
    { key: 'rail', label: 'Thanh ray', amount: 0 },
    { key: 'motor', label: 'Động cơ', amount: 0 },
    { key: 'labor', label: 'Nhân công', amount: 0 },
    { key: 'shipping', label: 'Vận chuyển', amount: 0 },
    { key: 'install', label: 'Lắp đặt', amount: 0 },
    { key: 'other', label: 'Chi phí khác', amount: 0 },
  ]
}
