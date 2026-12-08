import { SEED_VERSION } from '@/data/catalog'
import { buildSeed } from '@/data/seed'
import { computeLine, computeTotals, lineQuantity, orderMoney, stageIndex } from '@/services/calc'
import { can, type Action } from '@/services/permissions'
import { pushToast } from '@/services/toast'
import type {
  Customer,
  CustomerInput,
  CustomerStatus,
  DemoState,
  Installation,
  InteractionType,
  LeadStage,
  OrderStatus,
  Payment,
  PayMethod,
  Product,
  QuoteFee,
  QuoteStatus,
  Role,
  Shipment,
  StockMoveType,
  Survey,
  Task,
  TaskStatus,
} from '@/types'
import { addDaysIso } from '@/utils/format'

export const STORAGE_KEY = 'dolphin-curtain-crm-v1'

class Fail extends Error {}
function fail(message: string): never {
  throw new Fail(message)
}

export type Ok<T = undefined> = { ok: true; data: T } | { ok: false; error: string }

let state: DemoState = load()
const listeners = new Set<() => void>()

function load(): DemoState {
  if (typeof localStorage === 'undefined') return buildSeed()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as DemoState
      if (parsed?.version === SEED_VERSION && Array.isArray(parsed.customers) && parsed.customers.length > 0) return parsed
    }
  } catch {
    /* dữ liệu hỏng thì tạo lại */
  }
  const fresh = buildSeed()
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh))
  } catch {
    /* bỏ qua khi chưa có storage */
  }
  return fresh
}

export function getState() {
  return state
}

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function commit(next: DemoState) {
  state = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    pushToast('err', 'Không lưu được vì bộ nhớ trình duyệt đã đầy.')
  }
  listeners.forEach((listener) => listener())
}

function edit<T>(fn: (draft: DemoState) => T): Ok<T> {
  const draft = structuredClone(state)
  try {
    const data = fn(draft)
    commit(draft)
    return { ok: true, data }
  } catch (error) {
    if (error instanceof Fail) return { ok: false, error: error.message }
    throw error
  }
}

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function nextCode(rows: { code: string }[], prefix: string) {
  const n = rows.reduce((max, row) => {
    const num = Number(row.code.split('-').pop())
    return Number.isFinite(num) ? Math.max(max, num) : max
  }, 0) + 1
  return `${prefix}-${String(n).padStart(3, '0')}`
}

function roleOf(draft: DemoState): Role {
  const me = draft.employees.find((e) => e.id === draft.session.employeeId)
  return draft.session.roleOverride || me?.role || 'Admin'
}

function actor(draft: DemoState) {
  return draft.session.employeeId
}

function allow(draft: DemoState, action: Action) {
  if (!can(roleOf(draft), action)) fail('Bạn không có quyền thực hiện thao tác này.')
}

function ownSale(draft: DemoState, saleId: string | null) {
  if (roleOf(draft) === 'Sale' && saleId !== actor(draft)) fail('Nhân viên kinh doanh chỉ xử lý dữ liệu được phân cho mình.')
}

function log(draft: DemoState, customerId: string, type: InteractionType, content: string) {
  draft.interactions.unshift({
    id: uid('ix'),
    customerId,
    type,
    content,
    employeeId: actor(draft),
    at: new Date().toISOString(),
  })
  if (draft.interactions.length > 500) draft.interactions.length = 500
}

function statusFor(stage: LeadStage): CustomerStatus {
  if (stage === 'won') return 'won'
  if (stage === 'lost') return 'lost'
  if (stage === 'quoted' || stage === 'negotiating') return 'quoted'
  if (stage === 'new' || stage === 'not_contacted') return 'new'
  return 'consulting'
}

function syncCustomer(draft: DemoState, customerId: string, stage: LeadStage) {
  const customer = draft.customers.find((c) => c.id === customerId)
  if (!customer) return
  if (stage === 'won' && customer.status === 'aftercare') return
  customer.status = statusFor(stage)
}

function openLead(draft: DemoState, customerId: string) {
  return draft.leads.find((l) => l.customerId === customerId && l.stage !== 'won' && l.stage !== 'lost')
}

function advanceLead(draft: DemoState, customerId: string, stage: LeadStage) {
  const lead = openLead(draft, customerId)
  if (!lead || stage === 'won' || stage === 'lost') return
  if (stageIndex(lead.stage) >= stageIndex(stage)) return
  const at = new Date().toISOString()
  lead.stage = stage
  lead.stageEnteredAt = at
  lead.lastCareAt = at
  lead.history.push({ stage, at, by: actor(draft) })
  syncCustomer(draft, customerId, stage)
}

function nameOf(draft: DemoState, id: string | null) {
  return draft.employees.find((e) => e.id === id)?.name || 'Chưa phân công'
}

const prepareStatuses: OrderStatus[] = ['preparing', 'wait_delivery', 'shipping', 'installing', 'completed']

function shouldDeduct(status: OrderStatus) {
  return prepareStatuses.includes(status)
}

function applyStock(draft: DemoState, orderId: string, next: OrderStatus) {
  const order = draft.orders.find((o) => o.id === orderId)
  if (!order) return
  const deduct = shouldDeduct(next)
  if (deduct && !order.stockDeducted) {
    for (const line of order.lines) {
      const product = draft.products.find((p) => p.id === line.productId)
      const qty = lineQuantity(line.unit, line.areaM2, line.qty, line.widthCm)
      if (!product) fail(`Không thấy sản phẩm ${line.name} trong kho.`)
      if (product.stock < qty) fail(`${product.name} chỉ còn ${product.stock} ${product.unit}. Hãy nhập kho trước khi chuẩn bị đơn.`)
    }
    for (const line of order.lines) {
      const product = draft.products.find((p) => p.id === line.productId)!
      const qty = lineQuantity(line.unit, line.areaM2, line.qty, line.widthCm)
      product.stock -= qty
      draft.stockMoves.unshift({
        id: uid('sm'),
        productId: product.id,
        type: 'out',
        qty,
        note: `Xuất cho ${order.code}`,
        at: new Date().toISOString(),
        employeeId: actor(draft),
      })
    }
    order.stockDeducted = true
  }
  if (!deduct && order.stockDeducted) {
    for (const line of order.lines) {
      const product = draft.products.find((p) => p.id === line.productId)
      if (!product) continue
      const qty = lineQuantity(line.unit, line.areaM2, line.qty, line.widthCm)
      product.stock += qty
      draft.stockMoves.unshift({
        id: uid('sm'),
        productId: product.id,
        type: 'in',
        qty,
        note: `Hoàn kho vì đổi trạng thái ${order.code}`,
        at: new Date().toISOString(),
        employeeId: actor(draft),
      })
    }
    order.stockDeducted = false
  }
}

function ensureLogistics(draft: DemoState, orderId: string, status: OrderStatus) {
  const order = draft.orders.find((o) => o.id === orderId)
  if (!order) return
  const customer = draft.customers.find((c) => c.id === order.customerId)
  if (['wait_delivery', 'shipping', 'installing', 'completed'].includes(status) && !draft.shipments.some((s) => s.orderId === orderId)) {
    draft.shipments.unshift({
      id: uid('sh'),
      code: nextCode(draft.shipments, 'VC'),
      orderId,
      address: customer?.address || '',
      carrier: 'Nội bộ Minh Anh',
      trackingCode: `MA${Date.now().toString().slice(-6)}`,
      assigneeId: draft.employees.find((e) => e.role === 'Warehouse')?.id || actor(draft),
      eta: addDaysIso(new Date().toISOString(), 2),
      status: status === 'wait_delivery' ? 'pending' : status === 'shipping' ? 'shipping' : 'delivered',
    })
  }
  const ship = draft.shipments.find((s) => s.orderId === orderId)
  if (ship && ship.status !== 'failed' && ship.status !== 'returned') {
    if (status === 'shipping') ship.status = 'shipping'
    if (status === 'installing' || status === 'completed') ship.status = 'delivered'
  }
  if (['installing', 'completed'].includes(status) && !draft.installations.some((i) => i.orderId === orderId)) {
    draft.installations.unshift({
      id: uid('in'),
      code: nextCode(draft.installations, 'LDAT'),
      orderId,
      team: 'Tổ kỹ thuật 1',
      address: customer?.address || '',
      scheduledAt: new Date().toISOString(),
      status: status === 'completed' ? 'done' : 'in_progress',
      acceptance: '',
      notes: 'Tạo tự động khi đơn chuyển sang lắp đặt.',
      technicianId: draft.employees.find((e) => e.role === 'Technician')?.id || actor(draft),
    })
  }
}

export interface QuoteInput {
  id?: string
  customerId: string
  projectName: string
  saleId: string
  expiresAt: string
  discountPct: number
  notes: string
  surveyId: string | null
  lines: { productId: string; widthCm: number; heightCm: number; qty: number; unitPrice: number; discountPct: number; fabric: string; color: string }[]
  fees: QuoteFee[]
}

export interface TaskInput {
  id?: string
  title: string
  description: string
  type: Task['type']
  assigneeIds: string[]
  customerId: string | null
  quotationId?: string | null
  orderId?: string | null
  startDate: string
  deadline: string
  priority: Task['priority']
  repeat: Task['repeat']
}

export interface OrderInput {
  customerId: string
  saleId: string
  projectNote: string
  discountPct: number
  lines: QuoteInput['lines']
  fees: QuoteFee[]
}

function materializeLines(draft: DemoState, lines: QuoteInput['lines']) {
  return lines.map((line) => {
    const product = draft.products.find((p) => p.id === line.productId)
    if (!product) fail('Có dòng chưa chọn sản phẩm.')
    return computeLine({
      id: uid('ln'),
      product,
      widthCm: line.widthCm,
      heightCm: line.heightCm,
      qty: line.qty,
      unitPrice: line.unitPrice,
      discountPct: line.discountPct,
      fabric: line.fabric,
      color: line.color,
    })
  })
}

export const repo = {
  customers: {
    create(input: CustomerInput) {
      return edit((draft) => {
        allow(draft, 'customer.write')
        const phone = input.phone.trim()
        if (draft.customers.some((c) => c.phone === phone)) fail('Số điện thoại đã tồn tại.')
        const saleId = roleOf(draft) === 'Sale' ? actor(draft) : input.saleId
        if (roleOf(draft) === 'Sale') ownSale(draft, saleId)
        const id = uid('cus')
        const customer: Customer = {
          ...input,
          id,
          phone,
          email: input.email.trim(),
          saleId,
          code: nextCode(draft.customers, 'KH'),
          createdAt: new Date().toISOString(),
          notes: [],
        }
        draft.customers.unshift(customer)
        log(draft, id, 'create', `Tạo khách ${customer.name} từ nguồn ${customer.source}.`)
        return id
      })
    },
    update(id: string, input: CustomerInput) {
      return edit((draft) => {
        allow(draft, 'customer.write')
        const customer = draft.customers.find((c) => c.id === id)
        if (!customer) fail('Không thấy khách hàng.')
        ownSale(draft, customer.saleId)
        const phone = input.phone.trim()
        if (draft.customers.some((c) => c.phone === phone && c.id !== id)) fail('Số điện thoại đã tồn tại.')
        const saleId = roleOf(draft) === 'Sale' ? customer.saleId : input.saleId
        Object.assign(customer, { ...input, phone, email: input.email.trim(), saleId, notes: customer.notes, code: customer.code, createdAt: customer.createdAt, id })
        log(draft, id, 'status', 'Cập nhật hồ sơ khách hàng.')
        return id
      })
    },
    remove(id: string) {
      return edit((draft) => {
        allow(draft, 'customer.delete')
        if (draft.orders.some((o) => o.customerId === id)) fail('Khách đã có đơn hàng, không xóa được.')
        draft.leads = draft.leads.filter((l) => l.customerId !== id)
        draft.tasks = draft.tasks.filter((t) => t.customerId !== id)
        draft.surveys = draft.surveys.filter((s) => s.customerId !== id)
        draft.quotations = draft.quotations.filter((q) => q.customerId !== id)
        draft.interactions = draft.interactions.filter((i) => i.customerId !== id)
        draft.customers = draft.customers.filter((c) => c.id !== id)
        return id
      })
    },
    assign(id: string, saleId: string | null) {
      return edit((draft) => {
        allow(draft, 'customer.assign')
        const customer = draft.customers.find((c) => c.id === id)
        if (!customer) fail('Không thấy khách hàng.')
        const from = nameOf(draft, customer.saleId)
        customer.saleId = saleId
        for (const lead of draft.leads) {
          if (lead.customerId === id && lead.stage !== 'won' && lead.stage !== 'lost') lead.saleId = saleId
        }
        for (const quote of draft.quotations) {
          if (quote.customerId === id && ['draft', 'sent', 'negotiating'].includes(quote.status) && saleId) quote.saleId = saleId
        }
        log(draft, id, 'assign', `Chuyển phụ trách từ ${from} sang ${nameOf(draft, saleId)}. Đơn đã chốt vẫn tính cho sale cũ.`)
        return id
      })
    },
    addNote(id: string, text: string) {
      return edit((draft) => {
        allow(draft, 'customer.write')
        const customer = draft.customers.find((c) => c.id === id)
        if (!customer) fail('Không thấy khách hàng.')
        ownSale(draft, customer.saleId)
        const note = text.trim()
        if (note.length < 2) fail('Nhập nội dung ghi chú.')
        customer.notes.unshift({ id: uid('nt'), text: note, authorId: actor(draft), at: new Date().toISOString() })
        log(draft, id, 'note', note)
        return id
      })
    },
    setStatus(id: string, status: CustomerStatus) {
      return edit((draft) => {
        allow(draft, 'customer.write')
        const customer = draft.customers.find((c) => c.id === id)
        if (!customer) fail('Không thấy khách hàng.')
        ownSale(draft, customer.saleId)
        customer.status = status
        log(draft, id, 'status', `Cập nhật trạng thái khách: ${status}.`)
        return id
      })
    },
    importRows(rows: { name: string; phone: string; email: string; address: string; source: string }[]) {
      return edit((draft) => {
        allow(draft, 'customer.write')
        const phones = new Set(draft.customers.map((c) => c.phone))
        let added = 0
        let skipped = 0
        for (const row of rows) {
          const name = row.name.trim()
          const phone = row.phone.replace(/\s+/g, '')
          const source = draft.sources.includes(row.source) ? row.source : draft.sources[0]
          if (name.length < 2 || !/^0\d{8,10}$/.test(phone) || phones.has(phone)) {
            skipped += 1
            continue
          }
          phones.add(phone)
          const id = uid('cus')
          const saleId = roleOf(draft) === 'Sale' ? actor(draft) : null
          draft.customers.unshift({
            id,
            code: nextCode(draft.customers, 'KH'),
            name,
            phone,
            email: row.email.trim(),
            address: row.address.trim() || 'Chưa có địa chỉ',
            source,
            group: draft.groups[0] || 'Cá nhân',
            saleId,
            branchId: draft.branches[0]?.id || 'br-q1',
            status: 'new',
            createdAt: new Date().toISOString(),
            notes: [],
            tags: ['Khách mới'],
          })
          log(draft, id, 'create', `Nhập khách ${name} từ file.`)
          added += 1
        }
        return { added, skipped }
      })
    },
  },
  leads: {
    create(input: { customerId?: string; customer?: CustomerInput; expectedValue: number }) {
      return edit((draft) => {
        allow(draft, 'lead.write')
        let customerId = input.customerId || ''
        if (!customerId) {
          if (!input.customer) fail('Thiếu thông tin khách.')
          const phone = input.customer.phone.trim()
          if (draft.customers.some((c) => c.phone === phone)) fail('Số điện thoại đã tồn tại. Hãy chọn khách có sẵn.')
          const saleId = roleOf(draft) === 'Sale' ? actor(draft) : input.customer.saleId
          customerId = uid('cus')
          draft.customers.unshift({
            ...input.customer,
            id: customerId,
            phone,
            email: input.customer.email.trim(),
            saleId,
            code: nextCode(draft.customers, 'KH'),
            createdAt: new Date().toISOString(),
            notes: [],
            status: 'new',
          })
          log(draft, customerId, 'create', `Tạo khách ${input.customer.name} khi mở lead.`)
        }
        const customer = draft.customers.find((c) => c.id === customerId)
        if (!customer) fail('Không thấy khách hàng.')
        ownSale(draft, customer.saleId)
        if (openLead(draft, customerId)) fail('Khách đang có lead mở. Hãy cập nhật thẻ hiện tại.')
        const at = new Date().toISOString()
        const id = uid('lead')
        draft.leads.unshift({
          id,
          code: nextCode(draft.leads, 'LD'),
          customerId,
          saleId: customer.saleId,
          stage: 'new',
          expectedValue: Math.max(0, input.expectedValue || 0),
          source: customer.source,
          createdAt: at,
          stageEnteredAt: at,
          lastCareAt: null,
          failReason: null,
          history: [{ stage: 'new', at, by: actor(draft) }],
        })
        customer.status = 'new'
        log(draft, customerId, 'status', 'Mở lead mới trên pipeline.')
        return id
      })
    },
    update(id: string, patch: { expectedValue: number; saleId: string | null; source: string }) {
      return edit((draft) => {
        allow(draft, 'lead.write')
        const lead = draft.leads.find((l) => l.id === id)
        if (!lead) fail('Không thấy lead.')
        ownSale(draft, lead.saleId)
        lead.expectedValue = Math.max(0, patch.expectedValue || 0)
        lead.source = patch.source
        if (roleOf(draft) !== 'Sale' && patch.saleId !== lead.saleId) {
          lead.saleId = patch.saleId
          const customer = draft.customers.find((c) => c.id === lead.customerId)
          if (customer && lead.stage !== 'won' && lead.stage !== 'lost') customer.saleId = patch.saleId
        }
        return id
      })
    },
    move(id: string, stage: LeadStage, failReason?: string) {
      return edit((draft) => {
        allow(draft, 'lead.write')
        const lead = draft.leads.find((l) => l.id === id)
        if (!lead) fail('Không thấy lead.')
        ownSale(draft, lead.saleId)
        if (lead.stage === stage) return id
        if (stage === 'lost' && !failReason?.trim()) fail('Nhập lý do thất bại.')
        const at = new Date().toISOString()
        lead.stage = stage
        lead.stageEnteredAt = at
        lead.lastCareAt = at
        lead.failReason = stage === 'lost' ? failReason!.trim() : null
        lead.history.push({ stage, at, by: actor(draft) })
        syncCustomer(draft, lead.customerId, stage)
        const label = draft.pipeline.find((p) => p.id === stage)?.label || stage
        log(draft, lead.customerId, 'status', stage === 'lost' ? `Lead thất bại: ${lead.failReason}.` : `Chuyển lead sang ${label}.`)
        return id
      })
    },
    touch(id: string, content: string, type: 'call' | 'message') {
      return edit((draft) => {
        allow(draft, 'lead.write')
        const lead = draft.leads.find((l) => l.id === id)
        if (!lead) fail('Không thấy lead.')
        ownSale(draft, lead.saleId)
        const at = new Date().toISOString()
        lead.lastCareAt = at
        if (lead.stage === 'new' || lead.stage === 'not_contacted') {
          lead.stage = 'contacted'
          lead.stageEnteredAt = at
          lead.history.push({ stage: 'contacted', at, by: actor(draft) })
          syncCustomer(draft, lead.customerId, 'contacted')
        }
        log(draft, lead.customerId, type, content.trim() || (type === 'call' ? 'Đã gọi điện.' : 'Đã nhắn tin.'))
        return id
      })
    },
  },
  tasks: {
    save(input: TaskInput) {
      return edit((draft) => {
        allow(draft, 'task.write')
        if (input.assigneeIds.length === 0) fail('Chọn người thực hiện.')
        if (roleOf(draft) === 'Technician' && !input.assigneeIds.includes(actor(draft)) && !input.id) {
          fail('Kỹ thuật chỉ tạo việc cho chính mình.')
        }
        if (input.id) {
          const task = draft.tasks.find((t) => t.id === input.id)
          if (!task) fail('Không thấy công việc.')
          Object.assign(task, {
            title: input.title.trim(),
            description: input.description.trim(),
            type: input.type,
            assigneeIds: input.assigneeIds,
            customerId: input.customerId,
            quotationId: input.quotationId ?? task.quotationId,
            orderId: input.orderId ?? task.orderId,
            startDate: new Date(input.startDate).toISOString(),
            deadline: new Date(input.deadline).toISOString(),
            priority: input.priority,
            repeat: input.repeat,
          })
          if (task.customerId) log(draft, task.customerId, 'task', `Cập nhật công việc ${task.code}.`)
          return task.id
        }
        const id = uid('task')
        draft.tasks.unshift({
          id,
          code: nextCode(draft.tasks, 'CV'),
          title: input.title.trim(),
          description: input.description.trim(),
          type: input.type,
          assigneeIds: input.assigneeIds,
          assignerId: actor(draft),
          customerId: input.customerId,
          quotationId: input.quotationId ?? null,
          orderId: input.orderId ?? null,
          startDate: new Date(input.startDate).toISOString(),
          deadline: new Date(input.deadline).toISOString(),
          priority: input.priority,
          status: 'todo',
          result: '',
          repeat: input.repeat,
          completedAt: null,
          createdAt: new Date().toISOString(),
        })
        if (input.customerId) log(draft, input.customerId, 'task', `Giao việc: ${input.title.trim()}.`)
        return id
      })
    },
    setStatus(id: string, status: TaskStatus, result = '') {
      return edit((draft) => {
        allow(draft, 'task.write')
        const task = draft.tasks.find((t) => t.id === id)
        if (!task) fail('Không thấy công việc.')
        if (roleOf(draft) === 'Sale' && !task.assigneeIds.includes(actor(draft)) && task.assignerId !== actor(draft)) {
          fail('Bạn không phụ trách công việc này.')
        }
        if (status === 'done' && !result.trim()) fail('Nhập kết quả xử lý.')
        task.status = status
        task.result = result.trim()
        task.completedAt = status === 'done' ? new Date().toISOString() : null
        if (status === 'done' && task.repeat !== 'none') {
          const days = task.repeat === 'daily' ? 1 : task.repeat === 'weekly' ? 7 : 30
          draft.tasks.unshift({
            ...structuredClone(task),
            id: uid('task'),
            code: nextCode(draft.tasks, 'CV'),
            status: 'todo',
            result: '',
            completedAt: null,
            startDate: new Date().toISOString(),
            deadline: addDaysIso(task.deadline, days),
            createdAt: new Date().toISOString(),
          })
        }
        if (task.customerId) log(draft, task.customerId, 'task', status === 'done' ? `Hoàn thành ${task.code}: ${task.result}` : `Cập nhật ${task.code}.`)
        return id
      })
    },
    remove(id: string) {
      return edit((draft) => {
        allow(draft, 'task.write')
        const task = draft.tasks.find((t) => t.id === id)
        if (!task) fail('Không thấy công việc.')
        if (roleOf(draft) === 'Sale' && task.assignerId !== actor(draft)) fail('Chỉ người giao việc được xóa.')
        draft.tasks = draft.tasks.filter((t) => t.id !== id)
        return id
      })
    },
  },
  surveys: {
    save(input: Omit<Survey, 'id' | 'code'> & { id?: string }) {
      return edit((draft) => {
        allow(draft, 'survey.write')
        const customer = draft.customers.find((c) => c.id === input.customerId)
        if (!customer) fail('Không thấy khách hàng.')
        if (roleOf(draft) === 'Sale') ownSale(draft, customer.saleId)
        if (input.id) {
          const survey = draft.surveys.find((s) => s.id === input.id)
          if (!survey) fail('Không thấy lịch khảo sát.')
          Object.assign(survey, { ...input, id: survey.id, code: survey.code })
          if (survey.status === 'done') advanceLead(draft, survey.customerId, 'surveyed')
          log(draft, survey.customerId, 'survey', `Cập nhật khảo sát ${survey.code}.`)
          return survey.id
        }
        const id = uid('sv')
        const survey: Survey = { ...input, id, code: nextCode(draft.surveys, 'KS') }
        draft.surveys.unshift(survey)
        if (survey.status === 'done') advanceLead(draft, survey.customerId, 'surveyed')
        else advanceLead(draft, survey.customerId, 'wait_survey')
        log(draft, survey.customerId, 'survey', `Tạo lịch khảo sát ${survey.code}.`)
        return id
      })
    },
    remove(id: string) {
      return edit((draft) => {
        allow(draft, 'survey.write')
        draft.surveys = draft.surveys.filter((s) => s.id !== id)
        return id
      })
    },
  },
  quotations: {
    save(input: QuoteInput) {
      return edit((draft) => {
        allow(draft, 'quote.write')
        const customer = draft.customers.find((c) => c.id === input.customerId)
        if (!customer) fail('Không thấy khách hàng.')
        ownSale(draft, roleOf(draft) === 'Sale' ? customer.saleId : input.saleId)
        const lines = materializeLines(draft, input.lines)
        if (computeTotals(lines, input.fees, input.discountPct).total < 0) fail('Tổng thanh toán không hợp lệ.')
        if (input.id) {
          const quote = draft.quotations.find((q) => q.id === input.id)
          if (!quote) fail('Không thấy báo giá.')
          if (draft.orders.some((o) => o.quotationId === quote.id && o.status !== 'cancelled')) {
            fail('Báo giá đã chuyển thành đơn. Hãy nhân bản nếu cần phương án khác.')
          }
          Object.assign(quote, {
            customerId: input.customerId,
            projectName: input.projectName.trim(),
            saleId: roleOf(draft) === 'Sale' ? quote.saleId : input.saleId,
            expiresAt: new Date(input.expiresAt).toISOString(),
            discountPct: input.discountPct,
            notes: input.notes.trim(),
            surveyId: input.surveyId || null,
            lines,
            fees: input.fees,
          })
          log(draft, quote.customerId, 'quote', `Sửa báo giá ${quote.code}.`)
          return quote.id
        }
        const id = uid('quo')
        draft.quotations.unshift({
          id,
          code: nextCode(draft.quotations, 'BG'),
          customerId: input.customerId,
          surveyId: input.surveyId || null,
          projectName: input.projectName.trim(),
          saleId: roleOf(draft) === 'Sale' ? actor(draft) : input.saleId,
          createdAt: new Date().toISOString(),
          expiresAt: new Date(input.expiresAt).toISOString(),
          status: 'draft',
          discountPct: input.discountPct,
          notes: input.notes.trim(),
          version: 1,
          groupId: uid('grp'),
          lines,
          fees: input.fees,
        })
        log(draft, input.customerId, 'quote', `Tạo báo giá ${draft.quotations[0].code}.`)
        return id
      })
    },
    duplicate(id: string) {
      return edit((draft) => {
        allow(draft, 'quote.write')
        const quote = draft.quotations.find((q) => q.id === id)
        if (!quote) fail('Không thấy báo giá.')
        ownSale(draft, quote.saleId)
        const version = Math.max(...draft.quotations.filter((q) => q.groupId === quote.groupId).map((q) => q.version)) + 1
        const copyId = uid('quo')
        draft.quotations.unshift({
          ...structuredClone(quote),
          id: copyId,
          code: nextCode(draft.quotations, 'BG'),
          version,
          status: 'draft',
          createdAt: new Date().toISOString(),
          expiresAt: addDaysIso(new Date().toISOString(), 15),
          lines: quote.lines.map((line) => ({ ...line, id: uid('ln') })),
        })
        log(draft, quote.customerId, 'quote', `Nhân bản ${quote.code} thành phiên bản ${version}.`)
        return copyId
      })
    },
    setStatus(id: string, status: QuoteStatus) {
      return edit((draft) => {
        allow(draft, 'quote.write')
        const quote = draft.quotations.find((q) => q.id === id)
        if (!quote) fail('Không thấy báo giá.')
        ownSale(draft, quote.saleId)
        if (draft.orders.some((o) => o.quotationId === id && o.status !== 'cancelled') && status !== 'approved') {
          fail('Báo giá đã có đơn hàng.')
        }
        quote.status = status
        if (status === 'sent' || status === 'negotiating') advanceLead(draft, quote.customerId, status === 'sent' ? 'quoted' : 'negotiating')
        log(draft, quote.customerId, 'quote', `Báo giá ${quote.code} chuyển sang trạng thái mới.`)
        return id
      })
    },
    remove(id: string) {
      return edit((draft) => {
        allow(draft, 'quote.write')
        const quote = draft.quotations.find((q) => q.id === id)
        if (!quote) fail('Không thấy báo giá.')
        if (quote.status !== 'draft') fail('Chỉ xóa được báo giá nháp.')
        if (draft.orders.some((o) => o.quotationId === id)) fail('Báo giá đã gắn với đơn.')
        draft.quotations = draft.quotations.filter((q) => q.id !== id)
        return id
      })
    },
    convert(id: string) {
      return edit((draft) => {
        allow(draft, 'quote.write')
        allow(draft, 'order.write')
        const quote = draft.quotations.find((q) => q.id === id)
        if (!quote) fail('Không thấy báo giá.')
        ownSale(draft, quote.saleId)
        if (['rejected', 'expired', 'draft'].includes(quote.status)) fail('Hãy gửi báo giá và được khách đồng ý trước khi chốt đơn.')
        if (draft.orders.some((o) => o.quotationId === id && o.status !== 'cancelled')) fail('Báo giá này đã có đơn hàng.')
        const orderId = uid('ord')
        const closedAt = new Date().toISOString()
        draft.orders.unshift({
          id: orderId,
          code: nextCode(draft.orders, 'DH'),
          customerId: quote.customerId,
          quotationId: quote.id,
          saleId: quote.saleId,
          assigneeId: quote.saleId,
          closedAt,
          status: 'pending_confirm',
          notes: `Chuyển từ báo giá ${quote.code}.`,
          lines: structuredClone(quote.lines),
          fees: structuredClone(quote.fees),
          discountPct: quote.discountPct,
          dueDate: addDaysIso(closedAt, 14),
          stockDeducted: false,
          history: [{ at: closedAt, by: actor(draft), status: 'pending_confirm', note: `Tạo từ ${quote.code}` }],
        })
        quote.status = 'approved'
        const lead = draft.leads.find((l) => l.customerId === quote.customerId && l.stage !== 'lost')
        if (lead && lead.stage !== 'won') {
          lead.stage = 'won'
          lead.stageEnteredAt = closedAt
          lead.lastCareAt = closedAt
          lead.expectedValue = computeTotals(quote.lines, quote.fees, quote.discountPct).total
          lead.history.push({ stage: 'won', at: closedAt, by: actor(draft) })
        }
        const customer = draft.customers.find((c) => c.id === quote.customerId)
        if (customer && customer.status !== 'aftercare') customer.status = 'won'
        draft.tasks.unshift({
          id: uid('task'),
          code: nextCode(draft.tasks, 'CV'),
          title: `Xác nhận đơn ${draft.orders[0].code}`,
          description: 'Gọi khách xác nhận tiến độ sản xuất và tiền cọc.',
          type: 'confirm_order',
          assigneeIds: [quote.saleId],
          assignerId: actor(draft),
          customerId: quote.customerId,
          quotationId: quote.id,
          orderId,
          startDate: closedAt,
          deadline: addDaysIso(closedAt, 1),
          priority: 'high',
          status: 'todo',
          result: '',
          repeat: 'none',
          completedAt: null,
          createdAt: closedAt,
        })
        log(draft, quote.customerId, 'order', `Chuyển ${quote.code} thành đơn ${draft.orders[0].code}.`)
        return orderId
      })
    },
  },
  orders: {
    create(input: OrderInput) {
      return edit((draft) => {
        allow(draft, 'order.write')
        const customer = draft.customers.find((c) => c.id === input.customerId)
        if (!customer) fail('Không thấy khách hàng.')
        const saleId = roleOf(draft) === 'Sale' ? actor(draft) : input.saleId
        ownSale(draft, saleId)
        const lines = materializeLines(draft, input.lines)
        const closedAt = new Date().toISOString()
        const id = uid('ord')
        draft.orders.unshift({
          id,
          code: nextCode(draft.orders, 'DH'),
          customerId: input.customerId,
          quotationId: null,
          saleId,
          assigneeId: saleId,
          closedAt,
          status: 'pending_confirm',
          notes: input.projectNote.trim(),
          lines,
          fees: input.fees,
          discountPct: input.discountPct,
          dueDate: addDaysIso(closedAt, 14),
          stockDeducted: false,
          history: [{ at: closedAt, by: actor(draft), status: 'pending_confirm', note: 'Tạo đơn trực tiếp' }],
        })
        if (customer.status !== 'aftercare') customer.status = 'won'
        log(draft, input.customerId, 'order', `Tạo đơn ${draft.orders[0].code}.`)
        return id
      })
    },
    setStatus(id: string, status: OrderStatus, note = '') {
      return edit((draft) => {
        allow(draft, 'order.write')
        const order = draft.orders.find((o) => o.id === id)
        if (!order) fail('Không thấy đơn hàng.')
        ownSale(draft, order.saleId)
        if (order.status === status) return id
        applyStock(draft, id, status)
        order.status = status
        order.history.push({ at: new Date().toISOString(), by: actor(draft), status, note: note.trim() || 'Cập nhật tiến độ' })
        ensureLogistics(draft, id, status)
        log(draft, order.customerId, 'order', `Đơn ${order.code} chuyển trạng thái.`)
        return id
      })
    },
    setAssignee(id: string, assigneeId: string) {
      return edit((draft) => {
        allow(draft, 'order.write')
        const order = draft.orders.find((o) => o.id === id)
        if (!order) fail('Không thấy đơn hàng.')
        order.assigneeId = assigneeId
        return id
      })
    },
    addNote(id: string, note: string) {
      return edit((draft) => {
        allow(draft, 'order.write')
        const order = draft.orders.find((o) => o.id === id)
        if (!order) fail('Không thấy đơn hàng.')
        ownSale(draft, order.saleId)
        const text = note.trim()
        if (!text) fail('Nhập ghi chú.')
        order.notes = order.notes ? `${order.notes}\n${text}` : text
        log(draft, order.customerId, 'note', text)
        return id
      })
    },
  },
  payments: {
    create(input: { orderId: string; amount: number; method: PayMethod; paidAt: string; note: string }) {
      return edit((draft) => {
        allow(draft, 'payment.write')
        const order = draft.orders.find((o) => o.id === input.orderId)
        if (!order) fail('Không thấy đơn hàng.')
        if (order.status === 'cancelled') fail('Đơn đã hủy, không ghi nhận thu tiền.')
        const money = orderMoney(order, draft.payments)
        const amount = Math.round(input.amount)
        if (amount <= 0) fail('Số tiền phải lớn hơn 0.')
        if (amount > money.debt) fail('Số tiền vượt công nợ còn lại.')
        const kind = draft.payments.some((p) => p.orderId === order.id) ? (amount === money.debt ? 'final' : 'progress') : 'deposit'
        const id = uid('pay')
        const payment: Payment = {
          id,
          code: nextCode(draft.payments, 'PT'),
          orderId: order.id,
          customerId: order.customerId,
          amount,
          method: input.method,
          kind,
          paidAt: new Date(input.paidAt).toISOString(),
          note: input.note.trim() || (kind === 'deposit' ? 'Đặt cọc' : 'Thanh toán'),
          employeeId: actor(draft),
        }
        draft.payments.unshift(payment)
        log(draft, order.customerId, 'payment', `Thu ${amount.toLocaleString('vi-VN')} đ cho ${order.code} (${payment.code}).`)
        return id
      })
    },
    remove(id: string) {
      return edit((draft) => {
        allow(draft, 'payment.write')
        const payment = draft.payments.find((p) => p.id === id)
        if (!payment) fail('Không thấy phiếu thu.')
        draft.payments = draft.payments.filter((p) => p.id !== id)
        log(draft, payment.customerId, 'payment', `Xóa phiếu thu ${payment.code}.`)
        return id
      })
    },
  },
  products: {
    save(input: Omit<Product, 'id'> & { id?: string }) {
      return edit((draft) => {
        allow(draft, 'stock.write')
        if (!input.name.trim() || !input.sku.trim()) fail('Nhập SKU và tên sản phẩm.')
        if (draft.products.some((p) => p.sku.toLowerCase() === input.sku.trim().toLowerCase() && p.id !== input.id)) fail('SKU đã tồn tại.')
        if (input.id) {
          const product = draft.products.find((p) => p.id === input.id)
          if (!product) fail('Không thấy sản phẩm.')
          Object.assign(product, { ...input, id: product.id, stock: product.stock })
          return product.id
        }
        const id = uid('prd')
        draft.products.unshift({ ...input, id, sku: input.sku.trim(), name: input.name.trim(), stock: Math.max(0, input.stock) })
        if (input.stock > 0) {
          draft.stockMoves.unshift({
            id: uid('sm'),
            productId: id,
            type: 'in',
            qty: input.stock,
            note: 'Tồn ban đầu khi tạo sản phẩm',
            at: new Date().toISOString(),
            employeeId: actor(draft),
          })
        }
        return id
      })
    },
    remove(id: string) {
      return edit((draft) => {
        allow(draft, 'stock.write')
        const used = draft.quotations.some((q) => q.lines.some((l) => l.productId === id)) || draft.orders.some((o) => o.lines.some((l) => l.productId === id))
        if (used) fail('Sản phẩm đã có trong báo giá hoặc đơn hàng.')
        draft.products = draft.products.filter((p) => p.id !== id)
        return id
      })
    },
  },
  stock: {
    move(input: { productId: string; type: StockMoveType; qty: number; note: string }) {
      return edit((draft) => {
        allow(draft, 'stock.write')
        const product = draft.products.find((p) => p.id === input.productId)
        if (!product) fail('Không thấy sản phẩm.')
        const qty = Math.round(input.qty)
        if (input.type === 'adjust') {
          if (qty < 0) fail('Tồn kho không âm.')
          const delta = qty - product.stock
          product.stock = qty
          draft.stockMoves.unshift({
            id: uid('sm'),
            productId: product.id,
            type: 'adjust',
            qty: delta,
            note: input.note.trim() || `Điều chỉnh tồn về ${qty}`,
            at: new Date().toISOString(),
            employeeId: actor(draft),
          })
          return product.id
        }
        if (qty <= 0) fail('Số lượng phải lớn hơn 0.')
        if (input.type === 'out' && product.stock < qty) fail('Không đủ tồn kho để xuất.')
        product.stock += input.type === 'in' ? qty : -qty
        draft.stockMoves.unshift({
          id: uid('sm'),
          productId: product.id,
          type: input.type,
          qty,
          note: input.note.trim() || (input.type === 'in' ? 'Nhập kho' : 'Xuất kho'),
          at: new Date().toISOString(),
          employeeId: actor(draft),
        })
        return product.id
      })
    },
  },
  shipping: {
    saveShipment(input: Omit<Shipment, 'id' | 'code'> & { id?: string }) {
      return edit((draft) => {
        allow(draft, 'shipment.write')
        if (!draft.orders.some((o) => o.id === input.orderId)) fail('Không thấy đơn hàng.')
        if (input.id) {
          const row = draft.shipments.find((s) => s.id === input.id)
          if (!row) fail('Không thấy vận đơn.')
          Object.assign(row, { ...input, id: row.id, code: row.code })
          return row.id
        }
        const id = uid('sh')
        draft.shipments.unshift({ ...input, id, code: nextCode(draft.shipments, 'VC') })
        return id
      })
    },
    saveInstallation(input: Omit<Installation, 'id' | 'code'> & { id?: string }) {
      return edit((draft) => {
        allow(draft, 'install.write')
        if (!draft.orders.some((o) => o.id === input.orderId)) fail('Không thấy đơn hàng.')
        if (input.id) {
          const row = draft.installations.find((s) => s.id === input.id)
          if (!row) fail('Không thấy lịch lắp đặt.')
          Object.assign(row, { ...input, id: row.id, code: row.code })
          return row.id
        }
        const id = uid('in')
        draft.installations.unshift({ ...input, id, code: nextCode(draft.installations, 'LDAT') })
        return id
      })
    },
  },
  employees: {
    update(id: string, patch: Partial<Pick<DemoState['employees'][number], 'name' | 'phone' | 'email' | 'department' | 'role' | 'managerId' | 'branchId' | 'status'>>) {
      return edit((draft) => {
        allow(draft, 'employee.write')
        const employee = draft.employees.find((e) => e.id === id)
        if (!employee) fail('Không thấy nhân viên.')
        if (patch.role && patch.role !== 'Admin' && employee.role === 'Admin') {
          const others = draft.employees.filter((e) => e.id !== id && e.role === 'Admin' && e.status === 'active')
          if (others.length === 0) fail('Cần giữ ít nhất một tài khoản quản trị.')
        }
        Object.assign(employee, patch)
        return id
      })
    },
  },
  settings: {
    updateCompany(patch: DemoState['company']) {
      return edit((draft) => {
        allow(draft, 'settings.write')
        draft.company = { ...patch, name: patch.name.trim() || draft.company.name }
        return undefined
      })
    },
    setWeights(weights: DemoState['kpiWeights']) {
      return edit((draft) => {
        allow(draft, 'settings.write')
        const sum = weights.revenue + weights.conversion + weights.care + weights.tasks
        if ([weights.revenue, weights.conversion, weights.care, weights.tasks].some((n) => n < 0 || Number.isNaN(n))) fail('Trọng số không hợp lệ.')
        if (sum !== 100) fail('Tổng trọng số phải bằng 100%.')
        draft.kpiWeights = weights
        return undefined
      })
    },
    setStageLabel(id: LeadStage, label: string) {
      return edit((draft) => {
        allow(draft, 'settings.write')
        const stage = draft.pipeline.find((p) => p.id === id)
        if (!stage) fail('Không thấy giai đoạn.')
        if (label.trim().length < 2) fail('Nhập tên giai đoạn.')
        stage.label = label.trim()
        return undefined
      })
    },
    addSource(name: string) {
      return edit((draft) => {
        allow(draft, 'settings.write')
        const value = name.trim()
        if (value.length < 2) fail('Nhập tên nguồn.')
        if (draft.sources.includes(value)) fail('Nguồn đã có.')
        draft.sources.push(value)
        return undefined
      })
    },
    removeSource(name: string) {
      return edit((draft) => {
        allow(draft, 'settings.write')
        if (draft.customers.some((c) => c.source === name)) fail('Đang có khách dùng nguồn này.')
        draft.sources = draft.sources.filter((s) => s !== name)
        return undefined
      })
    },
    addCategory(name: string) {
      return edit((draft) => {
        allow(draft, 'settings.write')
        const value = name.trim()
        if (value.length < 2) fail('Nhập tên danh mục.')
        if (draft.categories.includes(value)) fail('Danh mục đã có.')
        draft.categories.push(value)
        return undefined
      })
    },
    removeCategory(name: string) {
      return edit((draft) => {
        allow(draft, 'settings.write')
        if (draft.products.some((p) => p.category === name)) fail('Đang có sản phẩm trong danh mục này.')
        draft.categories = draft.categories.filter((s) => s !== name)
        return undefined
      })
    },
    saveIntegration(id: string, patch: { apiKey: string; webhook: string; note: string; fieldMap: { source: string; target: string }[] }) {
      return edit((draft) => {
        allow(draft, 'integration.write')
        const row = draft.integrations.find((i) => i.id === id)
        if (!row) fail('Không thấy kênh.')
        const filled = patch.apiKey.trim().length > 0 || patch.webhook.trim().length > 0
        row.apiKey = patch.apiKey.trim()
        row.webhook = patch.webhook.trim()
        row.note = patch.note.trim()
        row.fieldMap = patch.fieldMap.filter((f) => f.source.trim() && f.target.trim())
        if (!(row.status === 'demo' && !filled)) row.status = filled ? 'pending_config' : 'disconnected'
        row.logs.unshift({
          at: new Date().toISOString(),
          level: 'warn',
          message: 'Đã lưu cấu hình trên trình duyệt. Kênh chưa được kết nối, không có đồng bộ.',
        })
        return id
      })
    },
  },
  session: {
    switchTo(employeeId: string) {
      return edit((draft) => {
        if (!draft.employees.some((e) => e.id === employeeId && e.status === 'active')) fail('Tài khoản không hoạt động.')
        draft.session = { employeeId, roleOverride: null }
        return employeeId
      })
    },
    previewRole(role: Role | null) {
      return edit((draft) => {
        draft.session.roleOverride = role
        return undefined
      })
    },
  },
}

export function resetDemo() {
  commit(buildSeed())
}
