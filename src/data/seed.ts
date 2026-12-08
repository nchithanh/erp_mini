import {
  branches,
  categories,
  company,
  employees,
  FEATURED,
  groups,
  integrations,
  kpiWeights,
  pipeline,
  products as catalogProducts,
  SEED_VERSION,
  sources,
  suppliers,
} from '@/data/catalog'
import { computeLine, computeTotals, emptyFees, lineQuantity, splitPayments } from '@/services/calc'
import type {
  Customer,
  CustomerStatus,
  DemoState,
  FeeKey,
  Installation,
  Interaction,
  Lead,
  LeadStage,
  Order,
  OrderStatus,
  Payment,
  QuoteFee,
  QuoteLine,
  QuoteStatus,
  Shipment,
  Survey,
  SurveyArea,
  Task,
  TaskStatus,
  TaskType,
} from '@/types'
import { addDaysIso, atDay, ymd } from '@/utils/format'

type PayProfile = 'none' | 'deposit' | 'partial' | 'full2' | 'full3' | 'debt'

interface Item {
  stage: LeadStage
  sale: string | null
  stale?: boolean
  customerId?: string
  orderStatus?: OrderStatus
  pay?: PayProfile
  age?: number
  quoteStatus?: QuoteStatus
}

const B = FEATURED.bao
const N = FEATURED.nam
const L = FEATURED.lan
const T = FEATURED.tuan

const defaultAge: Record<OrderStatus, number> = {
  pending_confirm: 1,
  confirmed: 4,
  wait_production: 9,
  preparing: 12,
  wait_delivery: 14,
  shipping: 18,
  installing: 7,
  completed: 40,
  cancelled: 30,
}

function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`Seed: ${msg}`)
}

function mail(name: string, n: number) {
  const s = name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.|\.$/g, '')
  return `${s}.${n}@kh.demo`
}

function withFees(partial: Partial<Record<FeeKey, number>>): QuoteFee[] {
  return emptyFees().map((f) => ({ ...f, amount: partial[f.key] ?? 0 }))
}

function statusFor(stage: LeadStage): CustomerStatus {
  if (stage === 'won') return 'won'
  if (stage === 'lost') return 'lost'
  if (stage === 'quoted' || stage === 'negotiating') return 'quoted'
  if (stage === 'new' || stage === 'not_contacted') return 'new'
  return 'consulting'
}

function quoteStatusFor(item: Item): QuoteStatus | null {
  if (item.quoteStatus) return item.quoteStatus
  if (item.stage === 'won') return 'approved'
  if (item.stage === 'quoted') return 'sent'
  if (item.stage === 'negotiating') return 'negotiating'
  if (item.stage === 'surveyed') return 'draft'
  return null
}

function trail(stage: LeadStage): LeadStage[] {
  if (stage === 'lost') return ['new', 'contacted', 'lost']
  const all: LeadStage[] = ['new', 'not_contacted', 'contacted', 'consulting', 'wait_survey', 'surveyed', 'quoted', 'negotiating', 'won']
  const idx = all.indexOf(stage)
  if (idx <= 0) return [stage]
  return idx < 3 ? all.slice(0, idx + 1) : ['new', all[idx - 1], stage]
}

function branchOf(address: string) {
  if (address.includes('Thủ Đức')) return 'br-td'
  if (address.includes('Bình Thạnh')) return 'br-bt'
  return 'br-q1'
}

function notFuture(iso: string) {
  return new Date(iso).getTime() > Date.now() ? new Date().toISOString() : iso
}

const featuredProfile: Record<string, Omit<Customer, 'id' | 'code' | 'saleId' | 'status' | 'createdAt' | 'notes'> & { note: string; project: string; building: Survey['buildingType'] }> = {
  [FEATURED.ha]: {
    name: 'Nguyễn Thu Hà',
    phone: '0903123456',
    email: 'thuha.gp@kh.demo',
    address: 'Căn hộ S2.03 Vinhomes Grand Park, Phường Long Bình, Thủ Đức',
    source: 'Facebook',
    group: 'Gia đình',
    branchId: 'br-td',
    tags: ['VIP'],
    note: 'Căn hộ 2 phòng ngủ, cần rèm cản sáng, đã nhận báo giá nhưng chưa phản hồi.',
    project: 'Căn hộ Vinhomes Grand Park',
    building: 'apartment',
  },
  [FEATURED.duc]: {
    name: 'Trần Minh Đức',
    phone: '0918123765',
    email: 'minhduc.td@kh.demo',
    address: '56 Đường 12, Hiệp Bình Phước, Thủ Đức',
    source: 'Zalo',
    group: 'Cá nhân',
    branchId: 'br-td',
    tags: ['Khách mới'],
    note: 'Nhà phố 1 trệt 2 lầu. Lead mới, chưa liên hệ được.',
    project: 'Nhà phố Thủ Đức',
    building: 'house',
  },
  [FEATURED.abc]: {
    name: 'Công ty ABC',
    phone: '0904111222',
    email: 'hanhchinh@abc.demo',
    address: 'Tầng 8, 45 Nguyễn Huệ, Quận 1',
    source: 'Website',
    group: 'Doanh nghiệp',
    branchId: 'br-q1',
    tags: ['Công trình lớn'],
    note: 'Người liên hệ: chị Phạm Thị Hoa. Văn phòng đang chờ lắp đặt.',
    project: 'Văn phòng Quận 1',
    building: 'office',
  },
  [FEATURED.mai]: {
    name: 'Lê Thanh Mai',
    phone: '0905123789',
    email: 'thanhmai.ms@kh.demo',
    address: 'T2-12.05 Masteri Thảo Điền, Thủ Đức',
    source: 'TikTok',
    group: 'Gia đình',
    branchId: 'br-td',
    tags: ['Cần đo gấp'],
    note: 'Căn hộ Masteri, muốn đo vào buổi sáng cuối tuần.',
    project: 'Căn hộ Masteri',
    building: 'apartment',
  },
  [FEATURED.huy]: {
    name: 'Phạm Quốc Huy',
    phone: '0983123765',
    email: 'quochuy.bt@kh.demo',
    address: '18 Đường 48, Bình Thạnh',
    source: 'Giới thiệu',
    group: 'Cá nhân',
    branchId: 'br-bt',
    tags: ['Hay trả chậm', 'VIP'],
    note: 'Biệt thự đã lắp xong. Khách còn công nợ quá hạn.',
    project: 'Biệt thự Bình Thạnh',
    building: 'house',
  },
}

export function buildSeed(): DemoState {
  const rand = rng(20261209)
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)]
  const between = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1))

  const plan: Item[] = []
  const push = (item: Item) => plan.push(item)
  const add = (stage: LeadStage, sale: string | null, n: number, extra?: Partial<Item>) => {
    for (let i = 0; i < n; i++) push({ stage, sale, ...extra })
  }

  push({ stage: 'quoted', sale: B, customerId: FEATURED.ha, quoteStatus: 'sent' })
  push({ stage: 'not_contacted', sale: N, stale: true, customerId: FEATURED.duc })
  push({ stage: 'won', sale: L, customerId: FEATURED.abc, orderStatus: 'installing', pay: 'partial', age: 3 })
  push({ stage: 'wait_survey', sale: T, customerId: FEATURED.mai })
  push({ stage: 'won', sale: B, customerId: FEATURED.huy, orderStatus: 'completed', pay: 'debt', age: 18 })
  add('quoted', L, 2)
  add('quoted', T, 1, { quoteStatus: 'expired' })
  add('not_contacted', N, 4, { stale: true })
  add('new', N, 3, { stale: true })
  add('new', null, 1, { stale: true })
  add('contacted', B, 1)
  add('contacted', L, 1)
  add('contacted', T, 1)
  add('consulting', B, 1)
  add('consulting', L, 1)
  add('consulting', N, 1, { stale: true })
  add('wait_survey', L, 1)
  add('surveyed', B, 1)
  add('surveyed', T, 1)
  add('negotiating', B, 1)
  add('negotiating', L, 1)
  add('negotiating', T, 1)

  const restSales = [...Array(9).fill(B), ...Array(3).fill(L), ...Array(4).fill(T), ...Array(2).fill(N)]
  const restStatus: OrderStatus[] = [
    'pending_confirm', 'pending_confirm',
    'confirmed', 'confirmed',
    'wait_production', 'wait_production',
    'preparing', 'preparing',
    'wait_delivery', 'wait_delivery',
    'shipping', 'shipping',
    'installing', 'installing',
    'completed', 'completed', 'completed',
    'cancelled',
  ]
  let completedSlot = 0
  restSales.forEach((sale, i) => {
    const orderStatus = restStatus[i]
    let pay: PayProfile = 'deposit'
    let age = defaultAge[orderStatus]
    if (orderStatus === 'pending_confirm' || orderStatus === 'cancelled') pay = 'none'
    else if (orderStatus === 'confirmed' || orderStatus === 'wait_production' || orderStatus === 'preparing') pay = 'deposit'
    else if (orderStatus === 'wait_delivery' || orderStatus === 'shipping' || orderStatus === 'installing') pay = 'partial'
    else {
      pay = completedSlot === 0 ? 'full2' : 'full3'
      age = 32 + completedSlot * 14
      completedSlot += 1
    }
    if (orderStatus === 'shipping' && i === 10) age = 45
    push({ stage: 'won', sale, orderStatus, pay, age })
  })
  add('lost', N, 2)
  add('lost', L, 1)
  add('lost', T, 1)
  assert(plan.length === 50, `plan ${plan.length}`)
  assert(plan.filter((p) => p.stage === 'won').length === 20, 'won')

  const products = structuredClone(catalogProducts)
  const HO = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý', 'Đinh']
  const DEM = ['Văn', 'Thị', 'Minh', 'Hoàng', 'Thu', 'Ngọc', 'Thanh', 'Quốc', 'Hồng', 'Anh', 'Phương', 'Đức', 'Gia']
  const TEN = ['Hà', 'Lan', 'Hương', 'Linh', 'Trang', 'Dung', 'Hoa', 'Yến', 'Long', 'Khoa', 'Phong', 'Đạt', 'Khánh', 'Giang', 'Chi', 'Quân', 'Vy', 'My', 'Sơn', 'Phát', 'Nhung', 'Oanh']
  const STREETS = [
    'Nguyễn Văn Linh, Quận 7',
    'Lê Văn Việt, Thủ Đức',
    'Phạm Văn Đồng, Bình Thạnh',
    'Cách Mạng Tháng 8, Quận 3',
    'Nguyễn Thị Minh Khai, Quận 1',
    'Võ Văn Ngân, Thủ Đức',
    'Quang Trung, Gò Vấp',
    'Phan Xích Long, Phú Nhuận',
    'Nguyễn Hữu Cảnh, Bình Thạnh',
    'Kha Vạn Cân, Thủ Đức',
  ]
  const sourceBag = ['Facebook', 'Facebook', 'Facebook', 'TikTok', 'TikTok', 'Zalo', 'Zalo', 'Website', 'Shopee', 'Giới thiệu', 'Trực tiếp']
  const reasons = ['Giá cao hơn ngân sách', 'Khách chọn đơn vị khác', 'Công trình hoãn thi công', 'Không liên lạc được']
  const usedNames = new Set(Object.values(featuredProfile).map((p) => p.name))
  const usedPhones = new Set([...employees.map((e) => e.phone), ...Object.values(featuredProfile).map((p) => p.phone), '0909555123'])

  function personName() {
    for (let i = 0; i < 30; i++) {
      const name = `${pick(HO)} ${pick(DEM)} ${pick(TEN)}`
      if (!usedNames.has(name)) {
        usedNames.add(name)
        return name
      }
    }
    const name = `Khách hàng ${usedNames.size + 1}`
    usedNames.add(name)
    return name
  }

  function makePhone() {
    let phone = ''
    do {
      phone = `09${String(10000000 + Math.floor(rand() * 89999999)).padStart(8, '0')}`
    } while (usedPhones.has(phone))
    usedPhones.add(phone)
    return phone
  }

  const qline = (sku: string, widthCm: number, heightCm: number, qty: number, id: string): QuoteLine => {
    const product = products.find((p) => p.sku === sku)
    assert(!!product, sku)
    return computeLine({ id, product: product!, widthCm, heightCm, qty, unitPrice: product!.price, discountPct: 0 })
  }

  const customers: Customer[] = []
  const leads: Lead[] = []
  const interactions: Interaction[] = []
  const meta = new Map<string, Item>()
  let lostI = 0
  let cusSeq = 1
  let kh = 1
  let ld = 1
  let ix = 1

  const addIx = (customerId: string, type: Interaction['type'], content: string, employeeId: string, at: string) => {
    interactions.push({ id: `ix-${ix++}`, customerId, type, content, employeeId, at })
  }

  plan.forEach((item, index) => {
    const preset = item.customerId ? featuredProfile[item.customerId] : undefined
    const id = item.customerId ?? `cus-${String(cusSeq++).padStart(3, '0')}`
    const offset = item.customerId === FEATURED.ha ? -12
      : item.customerId === FEATURED.duc ? -16
        : item.customerId === FEATURED.abc ? -25
          : item.customerId === FEATURED.mai ? -4
            : item.customerId === FEATURED.huy ? -40
              : item.stage === 'won' ? -(item.age! + 18)
                : item.stale ? -(12 + (index % 8))
                  : -(2 + (index % 10))
    const name = preset?.name ?? personName()
    const address = preset?.address ?? `${20 + (index % 70)} ${STREETS[index % STREETS.length]}`
    const createdAt = atDay(offset, 9, index % 40)
    const steps = [...new Set(trail(item.stage))]
    const history = steps.map((stage, i) => ({
      stage,
      at: atDay(Math.min(0, offset + i * 2), 10, i),
      by: item.sale ?? FEATURED.admin,
    }))
    const stageEnteredAt = history[history.length - 1].at
    const customer: Customer = {
      id,
      code: `KH-${String(kh++).padStart(3, '0')}`,
      name,
      phone: preset?.phone ?? makePhone(),
      email: preset?.email ?? mail(name, kh),
      address,
      source: preset?.source ?? sourceBag[index % sourceBag.length],
      group: preset?.group ?? groups[index % groups.length],
      saleId: item.sale,
      branchId: preset?.branchId ?? branchOf(address),
      status: statusFor(item.stage),
      createdAt,
      tags: preset?.tags ?? (index % 11 === 0 ? ['VIP'] : []),
      notes: preset ? [{ id: `nt-${id}`, text: preset.note, authorId: item.sale ?? FEATURED.anh, at: createdAt }] : [],
    }
    const lead: Lead = {
      id: `lead-${id}`,
      code: `LD-${String(ld++).padStart(3, '0')}`,
      customerId: id,
      saleId: item.sale,
      stage: item.stage,
      expectedValue: item.customerId === FEATURED.huy ? 36000000 : item.customerId === FEATURED.abc ? 28000000 : 5000000 + between(0, 30) * 1000000,
      source: customer.source,
      createdAt,
      stageEnteredAt,
      lastCareAt: item.stale ? null : stageEnteredAt,
      failReason: item.stage === 'lost' ? reasons[lostI++] : null,
      history,
    }
    customers.push(customer)
    leads.push(lead)
    meta.set(lead.id, item)
    addIx(id, 'create', `Tạo khách từ nguồn ${customer.source}.`, item.sale ?? FEATURED.admin, createdAt)
    if (lead.lastCareAt) addIx(id, 'call', 'Đã gọi điện trao đổi nhu cầu rèm và hướng cửa.', item.sale ?? FEATURED.anh, lead.lastCareAt)
    if (preset) addIx(id, 'note', preset.note, item.sale ?? FEATURED.anh, createdAt)
    if (lead.failReason) addIx(id, 'status', `Dừng cơ hội: ${lead.failReason}.`, item.sale ?? FEATURED.anh, stageEnteredAt)
  })

  for (let i = 0; i < 10; i++) {
    const name = i === 8 ? 'Nguyễn Văn Khôi' : i === 9 ? 'Trần Thị Khôi' : personName()
    const address = `${30 + i} ${STREETS[(i + 3) % STREETS.length]}`
    const createdAt = atDay(-(3 + i), 11)
    customers.push({
      id: `cus-${String(cusSeq++).padStart(3, '0')}`,
      code: `KH-${String(kh++).padStart(3, '0')}`,
      name,
      phone: i >= 8 ? '0909555123' : makePhone(),
      email: mail(name, 200 + i),
      address,
      source: sourceBag[i % sourceBag.length],
      group: groups[i % groups.length],
      saleId: [B, N, L, T][i % 4],
      branchId: branchOf(address),
      status: 'new',
      createdAt,
      tags: [],
      notes: [],
    })
    addIx(customers[customers.length - 1].id, 'create', 'Thêm khách vào danh sách, chưa mở lead.', customers[customers.length - 1].saleId || FEATURED.anh, createdAt)
  }

  const curtainPool = products.filter((p) => p.stock >= 20 && p.unit === 'm2')
  const anyPool = products.filter((p) => p.stock >= 20)
  const quotations: DemoState['quotations'] = []
  let bg = 1
  let lineN = 1

  const pushQuote = (input: {
    customer: Customer
    saleId: string
    status: QuoteStatus
    createdAt: string
    expiresAt: string
    lines: QuoteLine[]
    fees: QuoteFee[]
    discountPct: number
    notes: string
    version: number
    groupId: string
    project: string
  }) => {
    const id = `quo-${input.customer.id}-v${input.version}`
    quotations.push({
      id,
      code: `BG-${String(bg++).padStart(3, '0')}`,
      customerId: input.customer.id,
      surveyId: null,
      projectName: input.project,
      saleId: input.saleId,
      createdAt: input.createdAt,
      expiresAt: input.expiresAt,
      status: input.status,
      discountPct: input.discountPct,
      notes: input.notes,
      version: input.version,
      groupId: input.groupId,
      lines: input.lines,
      fees: input.fees,
    })
    addIx(input.customer.id, 'quote', `${input.status === 'draft' ? 'Lưu nháp' : 'Cập nhật'} báo giá ${quotations[quotations.length - 1].code} — ${input.project}.`, input.saleId, input.createdAt)
    return quotations[quotations.length - 1]
  }

  for (const lead of leads) {
    const item = meta.get(lead.id)!
    const status = quoteStatusFor(item)
    if (!status) continue
    const customer = customers.find((c) => c.id === lead.customerId)!
    const preset = featuredProfile[customer.id]
    const project = preset?.project ?? (customer.group === 'Doanh nghiệp' ? `Văn phòng ${customer.name}` : `Nhà ${customer.name.split(' ').slice(-2).join(' ')}`)
    let lines: QuoteLine[] = []
    let fees = withFees({ labor: 900000, install: 1200000 })
    let discountPct = 0
    let notes = 'Báo giá theo số đo trao đổi.'
    let createdAt = atDay(-6, 15)
    let expiresAt = atDay(7, 18)
    if (customer.id === FEATURED.ha) {
      lines = [qline('RMV-BL-02', 320, 260, 1, `ln-${lineN++}`), qline('RMV-BL-02', 180, 240, 2, `ln-${lineN++}`)]
      fees = withFees({ labor: 800000, install: 1200000 })
      discountPct = 5
      notes = 'Đã gửi qua Zalo. Khách chưa phản hồi.'
      createdAt = atDay(-8, 16)
      expiresAt = atDay(3, 18)
    } else if (customer.id === FEATURED.abc) {
      lines = [qline('RCU-VP-01', 200, 180, 8, `ln-${lineN++}`), qline('RVP-01', 240, 200, 4, `ln-${lineN++}`)]
      fees = withFees({ labor: 2000000, install: 3500000, shipping: 800000 })
      notes = 'Khách duyệt phương án rèm văn phòng.'
      createdAt = atDay(-(item.age! + 5), 11)
      expiresAt = addDaysIso(createdAt, 15)
    } else if (customer.id === FEATURED.huy) {
      lines = [qline('RMV-BL-01', 400, 280, 2, `ln-${lineN++}`), qline('RMV-LV-01', 200, 250, 3, `ln-${lineN++}`), qline('RCU-CB-02', 150, 180, 4, `ln-${lineN++}`)]
      fees = withFees({ labor: 1500000, install: 2500000 })
      notes = 'Bản 2 sau khi khách xin giảm phí lắp.'
      createdAt = atDay(-(item.age! + 6), 10)
      expiresAt = addDaysIso(createdAt, 20)
    } else {
      const count = 1 + (lead.code.charCodeAt(lead.code.length - 1) % 3)
      for (let i = 0; i < count; i++) {
        const product = rand() < 0.85 ? pick(curtainPool) : pick(anyPool)
        const width = product.unit === 'mét' ? between(180, 420) : between(140, 360)
        const height = product.unit === 'm2' ? between(160, 280) : 0
        const qty = product.unit === 'm2' ? between(1, 3) : 1
        lines.push(computeLine({ id: `ln-${lineN++}`, product, widthCm: width, heightCm: height, qty, unitPrice: product.price, discountPct: 0 }))
      }
      fees = withFees({
        labor: 600000 + between(0, 8) * 100000,
        install: 500000 + between(0, 12) * 100000,
        shipping: between(0, 1) === 1 ? 300000 : 0,
      })
      if (status === 'sent') {
        createdAt = atDay(-5 - (bg % 4), 14)
        expiresAt = atDay(6, 18)
        notes = 'Đã gửi báo giá, đang chờ khách xác nhận.'
      } else if (status === 'expired') {
        createdAt = atDay(-20, 9)
        expiresAt = atDay(-2, 18)
        notes = 'Hết hạn giữ giá, chưa được gia hạn.'
      } else if (status === 'negotiating') {
        createdAt = atDay(-9, 13)
        expiresAt = atDay(5, 18)
        notes = 'Khách đang xin điều chỉnh phí lắp đặt.'
        discountPct = 3
      } else if (status === 'draft') {
        createdAt = atDay(-2, 17)
        expiresAt = atDay(12, 18)
        notes = 'Bản nháp sau khảo sát, chưa gửi khách.'
      } else {
        createdAt = atDay(-(item.age! + 4), 11)
        expiresAt = addDaysIso(createdAt, 15)
        notes = 'Khách đồng ý phương án và chốt đơn.'
      }
    }
    const version = customer.id === FEATURED.huy ? 2 : 1
    pushQuote({
      customer,
      saleId: lead.saleId || FEATURED.anh,
      status,
      createdAt,
      expiresAt,
      lines,
      fees,
      discountPct,
      notes,
      version,
      groupId: customer.id === FEATURED.huy ? 'grp-huy' : `grp-${customer.id}`,
      project,
    })
  }

  const huy = customers.find((c) => c.id === FEATURED.huy)!
  pushQuote({
    customer: huy,
    saleId: B,
    status: 'rejected',
    createdAt: atDay(-48, 9),
    expiresAt: atDay(-30, 18),
    lines: [qline('RMV-BL-01', 400, 280, 2, `ln-${lineN++}`), qline('RMV-LV-01', 200, 250, 3, `ln-${lineN++}`)],
    fees: withFees({ labor: 2000000, install: 4000000 }),
    discountPct: 0,
    notes: 'Bản 1 giá lắp cao, khách chưa duyệt. Đã làm bản 2.',
    version: 1,
    groupId: 'grp-huy',
    project: 'Biệt thự Bình Thạnh',
  })

  const surveys: Survey[] = []
  const stageSurvey = leads.filter((l) => ['wait_survey', 'surveyed', 'quoted', 'negotiating'].includes(l.stage))
  const wonExtra = leads.filter((l) => l.stage === 'won' && l.customerId !== FEATURED.abc && l.customerId !== FEATURED.huy).slice(0, 2)
  const wonPinned = [FEATURED.abc, FEATURED.huy].map((id) => leads.find((l) => l.customerId === id)!)
  const surveyLeads = [...stageSurvey, ...wonPinned, ...wonExtra]
  assert(surveyLeads.length === 15, `survey leads ${surveyLeads.length}`)
  surveyLeads.forEach((lead, i) => {
    const customer = customers.find((c) => c.id === lead.customerId)!
    const quote = quotations.filter((q) => q.customerId === customer.id).sort((a, b) => b.version - a.version)[0]
    const open = lead.stage === 'wait_survey'
    const scheduledAt = customer.id === FEATURED.mai ? atDay(1, 9, 30) : open ? atDay(2 + (i % 3), 9) : atDay(-((meta.get(lead.id)?.age ?? 8) + 2), 14)
    const areas: SurveyArea[] = open || !quote ? [] : quote.lines.map((line, idx) => ({
      id: `ar-${i}-${idx}`,
      room: customer.group === 'Doanh nghiệp' ? (idx === 0 ? 'Phòng họp' : 'Khu làm việc') : idx === 0 ? 'Phòng khách' : `Phòng ngủ ${idx}`,
      curtainType: line.name,
      widthCm: line.widthCm,
      heightCm: line.heightCm,
      qty: line.qty,
      fabric: line.fabric,
      color: line.color,
      accessory: 'Tay kéo, giá đỡ',
      note: '',
    }))
    const survey: Survey = {
      id: `sv-${customer.id}`,
      code: `KS-${String(i + 1).padStart(3, '0')}`,
      customerId: customer.id,
      address: customer.address,
      scheduledAt,
      surveyorId: FEATURED.phuc,
      saleId: lead.saleId || FEATURED.tuan,
      status: open ? 'scheduled' : 'done',
      notes: customer.id === FEATURED.mai ? 'Khách hẹn buổi sáng, ưu tiên đo phòng khách trước.' : open ? 'Đã hẹn, chưa đo.' : 'Đã đo tại công trình, khách xác nhận hướng mở.',
      projectName: quote?.projectName || featuredProfile[customer.id]?.project || `Công trình ${customer.name}`,
      buildingType: featuredProfile[customer.id]?.building || (customer.group === 'Doanh nghiệp' ? 'office' : 'house'),
      areas,
      photos: open ? [] : [
        { id: `ph-${i}-a`, name: 'Hướng cửa sổ', caption: 'Ảnh mẫu minh họa, không phải ảnh công trình thật' },
        { id: `ph-${i}-b`, name: 'Ô cửa cần may', caption: 'Ảnh mẫu minh họa, không phải ảnh công trình thật' },
      ],
    }
    surveys.push(survey)
    if (quote) quote.surveyId = survey.id
    addIx(customer.id, 'survey', `${open ? 'Hẹn khảo sát' : 'Đã khảo sát'} ${survey.projectName}.`, FEATURED.phuc, scheduledAt)
  })

  const orders: Order[] = []
  const payments: Payment[] = []
  let dh = 1
  let pt = 1
  const approved = quotations.filter((q) => q.status === 'approved')
  for (const quote of approved) {
    const lead = leads.find((l) => l.customerId === quote.customerId)!
    const item = meta.get(lead.id)!
    const status = item.orderStatus!
    const age = item.age!
    const closedAt = atDay(-age, 15)
    const totals = computeTotals(quote.lines, quote.fees, quote.discountPct)
    const flow: OrderStatus[] = status === 'cancelled'
      ? ['pending_confirm', 'cancelled']
      : (['pending_confirm', 'confirmed', 'wait_production', 'preparing', 'wait_delivery', 'shipping', 'installing', 'completed'] as OrderStatus[]).slice(0, (['pending_confirm', 'confirmed', 'wait_production', 'preparing', 'wait_delivery', 'shipping', 'installing', 'completed'] as OrderStatus[]).indexOf(status) + 1)
    const order: Order = {
      id: `ord-${quote.customerId}`,
      code: `DH-${String(dh++).padStart(3, '0')}`,
      customerId: quote.customerId,
      quotationId: quote.id,
      saleId: quote.saleId,
      assigneeId: ['installing', 'completed', 'shipping'].includes(status) ? FEATURED.phuc : quote.saleId,
      closedAt,
      status,
      notes: `Chuyển từ báo giá ${quote.code}. ${quote.notes}`,
      lines: structuredClone(quote.lines),
      fees: structuredClone(quote.fees),
      discountPct: quote.discountPct,
      dueDate: addDaysIso(closedAt, 14),
      stockDeducted: ['preparing', 'wait_delivery', 'shipping', 'installing', 'completed'].includes(status),
      history: flow.map((st, i) => ({
        at: atDay(-age - (flow.length - 1 - i), 15),
        by: quote.saleId,
        status: st,
        note: i === 0 ? `Tạo đơn từ ${quote.code}` : 'Cập nhật tiến độ',
      })),
    }
    orders.push(order)
    lead.expectedValue = totals.total
    lead.lastCareAt = closedAt
    addIx(order.customerId, 'order', `Chốt đơn ${order.code}, giá trị ${totals.total.toLocaleString('vi-VN')} đ.`, quote.saleId, closedAt)
    const amounts = splitPayments(totals.total, item.pay || 'none')
    const paidSum = amounts.reduce((s, n) => s + n, 0)
    amounts.forEach((amount, idx) => {
      assert(amount > 0, `payment ${order.code}`)
      const kind = idx === 0 ? 'deposit' : paidSum >= totals.total && idx === amounts.length - 1 ? 'final' : 'progress'
      const paidAt = notFuture(addDaysIso(closedAt, idx * 4))
      payments.push({
        id: `pay-${pt}`,
        code: `PT-${String(pt).padStart(3, '0')}`,
        orderId: order.id,
        customerId: order.customerId,
        amount,
        method: idx % 2 === 0 ? 'transfer' : 'cash',
        kind,
        paidAt,
        note: kind === 'deposit' ? 'Đặt cọc' : kind === 'final' ? 'Tất toán' : 'Thanh toán đợt tiếp',
        employeeId: FEATURED.ngoc,
      })
      addIx(order.customerId, 'payment', `Thu ${amount.toLocaleString('vi-VN')} đ cho ${order.code}.`, FEATURED.ngoc, paidAt)
      pt += 1
    })
  }

  for (const order of orders) {
    if (order.status !== 'completed' || order.customerId === FEATURED.huy) continue
    const paid = payments.filter((p) => p.orderId === order.id).reduce((s, p) => s + p.amount, 0)
    const total = computeTotals(order.lines, order.fees, order.discountPct).total
    if (paid >= total) {
      const customer = customers.find((c) => c.id === order.customerId)
      if (customer) customer.status = 'aftercare'
    }
  }

  const tasks: Task[] = []
  const namLeads = leads.filter((l) => l.saleId === N && !l.lastCareAt)
  const baoWon = leads.filter((l) => l.saleId === B && l.stage === 'won')
  const types: TaskType[] = ['call', 'message', 'send_quote', 'remind', 'survey', 'measure', 'confirm_order', 'collect', 'install_follow', 'aftercare']
  const taskAt = (i: number, offset: number, status: TaskStatus, assignee: string, customerId: string | null, extra?: Partial<Task>) => {
    const createdAt = atDay(Math.min(-1, offset - 2), 8)
    tasks.push({
      id: `task-${i + 1}`,
      code: `CV-${String(i + 1).padStart(3, '0')}`,
      title: extra?.title || `${types[i % types.length] === 'call' ? 'Gọi lại' : 'Theo dõi'} ${customers.find((c) => c.id === customerId)?.name || 'nội bộ'}`,
      description: extra?.description || 'Theo dõi tiến độ chăm sóc và ghi kết quả sau khi xử lý.',
      type: extra?.type || types[i % types.length],
      assigneeIds: extra?.assigneeIds || [assignee],
      assignerId: FEATURED.anh,
      customerId,
      quotationId: extra?.quotationId ?? null,
      orderId: extra?.orderId ?? null,
      startDate: createdAt,
      deadline: atDay(offset, 17),
      priority: extra?.priority || (offset < 0 ? 'high' : 'medium'),
      status,
      result: status === 'done' ? extra?.result || 'Đã xử lý và cập nhật lại tình trạng khách.' : '',
      repeat: extra?.repeat || 'none',
      completedAt: status === 'done' ? atDay(Math.min(0, offset), 18) : null,
      createdAt,
    })
  }

  const haQuote = quotations.find((q) => q.customerId === FEATURED.ha && q.status === 'sent')!
  const huyOrder = orders.find((o) => o.customerId === FEATURED.huy)!
  const abcOrder = orders.find((o) => o.customerId === FEATURED.abc)!
  taskAt(0, 0, 'todo', B, FEATURED.ha, { title: 'Nhắc chị Hà phản hồi báo giá', description: 'Báo giá Vinhomes đã gửi 8 ngày, nhắn Zalo hỏi phương án phòng ngủ.', type: 'remind', priority: 'high', quotationId: haQuote.id })
  taskAt(1, -5, 'todo', N, FEATURED.duc, { title: 'Gọi anh Đức — nhà phố Thủ Đức', description: 'Lead chưa liên hệ. Gọi lại buổi tối, xác nhận lịch đo.', type: 'call', priority: 'urgent' })
  taskAt(2, -8, 'todo', B, FEATURED.huy, { title: 'Thu công nợ biệt thự anh Huy', description: 'Đơn đã nghiệm thu, còn nợ quá hạn. Nhắc chuyển khoản.', type: 'collect', priority: 'urgent', orderId: huyOrder.id })
  taskAt(3, 1, 'doing', FEATURED.phuc, FEATURED.abc, { title: 'Theo dõi lắp văn phòng ABC', description: 'Lắp tầng 8, kiểm tra ray cửa phòng họp.', type: 'install_follow', priority: 'high', orderId: abcOrder.id, assigneeIds: [FEATURED.phuc, L] })
  taskAt(4, 1, 'todo', FEATURED.phuc, FEATURED.mai, { title: 'Khảo sát căn hộ Masteri', description: 'Đo phòng khách và 2 phòng ngủ, chụp hướng cửa.', type: 'survey', priority: 'high' })
  for (let i = 5; i < 15; i++) taskAt(i, -(2 + (i % 6)), 'todo', N, namLeads[i % namLeads.length]?.customerId ?? FEATURED.duc, { title: `Gọi lại lead tồn của Nam #${i - 4}`, type: 'call', priority: 'high' })
  for (let i = 15; i < 25; i++) taskAt(i, -(1 + (i % 9)), 'done', B, baoWon[i % baoWon.length]?.customerId ?? FEATURED.huy, { type: 'message', result: 'Khách đã phản hồi, tiếp tục theo dõi đơn.' })
  for (let i = 25; i < 33; i++) taskAt(i, i % 2 === 0 ? -1 : 2, i % 2 === 0 ? 'done' : 'todo', L, leads.filter((l) => l.saleId === L)[i % 6]?.customerId ?? FEATURED.abc, { type: 'send_quote' })
  for (let i = 33; i < 40; i++) taskAt(i, i === 39 ? 3 : i % 2 === 0 ? -2 : 1, i % 2 === 0 ? 'done' : 'doing', T, leads.filter((l) => l.saleId === T)[i % 5]?.customerId ?? FEATURED.mai, { type: i === 39 ? 'aftercare' : 'measure', repeat: i === 39 ? 'weekly' : 'none', title: i === 39 ? 'Chăm sóc định kỳ khách đã lắp' : undefined })

  const shipments: Shipment[] = []
  const installations: Installation[] = []
  let sc = 1
  let ic = 1
  const carriers = ['Nội bộ Minh Anh', 'GHN', 'Viettel Post']
  const shippingOrders = orders.filter((o) => o.status === 'shipping').sort((a, b) => a.closedAt.localeCompare(b.closedAt))
  for (const order of orders) {
    const customer = customers.find((c) => c.id === order.customerId)!
    if (['wait_delivery', 'shipping', 'installing', 'completed'].includes(order.status)) {
      const failed = shippingOrders[0]?.id === order.id
      const shipStatus = order.status === 'wait_delivery' ? 'pending' : order.status === 'shipping' ? (failed ? 'failed' : 'shipping') : 'delivered'
      shipments.push({
        id: `sh-${order.id}`,
        code: `VC-${String(sc++).padStart(3, '0')}`,
        orderId: order.id,
        address: customer.address,
        carrier: carriers[sc % carriers.length],
        trackingCode: `MA${order.code.replace('-', '')}`,
        assigneeId: FEATURED.hung,
        eta: addDaysIso(order.closedAt, 5),
        status: shipStatus,
      })
    }
    if (['confirmed', 'preparing', 'wait_delivery', 'shipping', 'installing', 'completed'].includes(order.status)) {
      const done = order.status === 'completed'
      installations.push({
        id: `in-${order.id}`,
        code: `LDAT-${String(ic++).padStart(3, '0')}`,
        orderId: order.id,
        team: ic % 2 === 0 ? 'Tổ kỹ thuật 1' : 'Tổ kỹ thuật 2',
        address: customer.address,
        scheduledAt: done ? addDaysIso(order.closedAt, 4) : order.status === 'installing' ? atDay(0, 14) : atDay(2 + (ic % 4), 8),
        status: done ? 'done' : order.status === 'installing' ? 'in_progress' : 'scheduled',
        acceptance: done ? 'Đã lắp đủ vị trí. Khách xác nhận không lệch mép và ray trượt êm.' : '',
        notes: done ? 'Nghiệm thu tại nhà.' : 'Mang theo máy khoan và ray dự phòng.',
        technicianId: FEATURED.phuc,
      })
    }
  }

  const stockMoves: DemoState['stockMoves'] = []
  let sm = 1
  const outQty = new Map<string, number>()
  for (const order of orders) {
    if (!order.stockDeducted) continue
    for (const line of order.lines) {
      const qty = lineQuantity(line.unit, line.areaM2, line.qty, line.widthCm)
      outQty.set(line.productId, (outQty.get(line.productId) || 0) + qty)
      stockMoves.push({
        id: `sm-${sm++}`,
        productId: line.productId,
        type: 'out',
        qty,
        note: `Xuất cho ${order.code}`,
        at: order.closedAt,
        employeeId: FEATURED.hung,
      })
    }
  }
  for (const product of products) {
    const out = outQty.get(product.id) || 0
    stockMoves.push({
      id: `sm-${sm++}`,
      productId: product.id,
      type: 'in',
      qty: product.stock + out,
      note: 'Nhập đầu kỳ',
      at: atDay(-88, 8),
      employeeId: FEATURED.hung,
    })
  }

  interactions.sort((a, b) => b.at.localeCompare(a.at))

  const state: DemoState = {
    version: SEED_VERSION,
    company: structuredClone(company),
    branches: structuredClone(branches),
    employees: structuredClone(employees),
    customers,
    leads,
    interactions,
    tasks,
    surveys,
    quotations,
    orders,
    payments,
    products,
    stockMoves,
    shipments,
    installations,
    suppliers: structuredClone(suppliers),
    integrations: structuredClone(integrations),
    kpiWeights: structuredClone(kpiWeights),
    sources: [...sources],
    groups: [...groups],
    categories: [...categories],
    pipeline: structuredClone(pipeline),
    session: { employeeId: FEATURED.admin, roleOverride: null },
  }

  assert(customers.length === 60, `customers ${customers.length}`)
  assert(leads.length === 50, `leads ${leads.length}`)
  assert(quotations.length === 30, `quotes ${quotations.length}`)
  assert(orders.length === 20, `orders ${orders.length}`)
  assert(payments.length === 30, `payments ${payments.length} (pt ${pt - 1})`)
  assert(tasks.length === 40, `tasks ${tasks.length}`)
  assert(surveys.length === 15, `surveys ${surveys.length}`)
  assert(installations.length === 15, `install ${installations.length}`)
  assert(products.length === 30, `products ${products.length}`)
  assert(suppliers.length === 5, 'suppliers')
  assert(employees.length === 9, 'employees')
  assert(new Set(customers.map((c) => c.id)).size === 60, 'dup customer id')
  assert(leads.filter((l) => l.saleId === B && l.stage === 'won').length === 10, 'bao won')
  const huyPaid = payments.filter((p) => p.orderId === huyOrder.id).reduce((s, p) => s + p.amount, 0)
  const huyTotal = computeTotals(huyOrder.lines, huyOrder.fees, huyOrder.discountPct).total
  assert(huyPaid < huyTotal, 'huy debt')
  assert(ymd(huyOrder.dueDate) < ymd(new Date()), 'huy overdue')
  for (const product of products) {
    const sum = stockMoves.filter((m) => m.productId === product.id).reduce((s, m) => s + (m.type === 'out' ? -m.qty : m.qty), 0)
    assert(sum === product.stock, `stock ${product.sku} ${sum} != ${product.stock}`)
  }
  const phones = new Map<string, number>()
  for (const c of customers) phones.set(c.phone, (phones.get(c.phone) || 0) + 1)
  assert([...phones.values()].filter((n) => n > 1).length === 1, 'dup phones')
  return state
}
