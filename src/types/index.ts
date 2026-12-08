export type Role =
  | 'Admin'
  | 'Manager'
  | 'SaleLeader'
  | 'Sale'
  | 'Accountant'
  | 'Warehouse'
  | 'Technician'

export type LeadStage =
  | 'new'
  | 'not_contacted'
  | 'contacted'
  | 'consulting'
  | 'wait_survey'
  | 'surveyed'
  | 'quoted'
  | 'negotiating'
  | 'won'
  | 'lost'

export type CustomerStatus = 'new' | 'consulting' | 'quoted' | 'won' | 'lost' | 'aftercare'

export type TaskType =
  | 'call'
  | 'message'
  | 'send_quote'
  | 'remind'
  | 'survey'
  | 'measure'
  | 'confirm_order'
  | 'collect'
  | 'install_follow'
  | 'aftercare'

export type TaskStatus = 'todo' | 'doing' | 'done' | 'cancelled'
export type Priority = 'low' | 'medium' | 'high' | 'urgent'
export type Repeat = 'none' | 'daily' | 'weekly' | 'monthly'

export type QuoteStatus = 'draft' | 'sent' | 'negotiating' | 'approved' | 'rejected' | 'expired'

export type OrderStatus =
  | 'pending_confirm'
  | 'confirmed'
  | 'wait_production'
  | 'preparing'
  | 'wait_delivery'
  | 'shipping'
  | 'installing'
  | 'completed'
  | 'cancelled'

export type PayMethod = 'cash' | 'transfer' | 'other'
export type PayKind = 'deposit' | 'progress' | 'final'
export type ShipStatus = 'pending' | 'shipping' | 'delivered' | 'failed' | 'returned'
export type InstallStatus = 'scheduled' | 'in_progress' | 'done' | 'cancelled'
export type SurveyStatus = 'scheduled' | 'done' | 'cancelled' | 'rescheduled'
export type BuildingType = 'house' | 'apartment' | 'office' | 'hotel'
export type Unit = 'm2' | 'mét' | 'cái' | 'bộ'
export type StockMoveType = 'in' | 'out' | 'adjust'
export type InteractionType =
  | 'create'
  | 'call'
  | 'message'
  | 'survey'
  | 'quote'
  | 'status'
  | 'order'
  | 'payment'
  | 'assign'
  | 'note'
  | 'task'

export type FeeKey =
  | 'fabric'
  | 'accessory'
  | 'rail'
  | 'motor'
  | 'labor'
  | 'shipping'
  | 'install'
  | 'other'

export interface Branch {
  id: string
  name: string
}

export interface Employee {
  id: string
  name: string
  phone: string
  email: string
  department: string
  role: Role
  managerId: string | null
  branchId: string
  status: 'active' | 'inactive'
}

export interface Note {
  id: string
  text: string
  authorId: string
  at: string
}

export interface Customer {
  id: string
  code: string
  name: string
  phone: string
  email: string
  address: string
  source: string
  group: string
  saleId: string | null
  branchId: string
  status: CustomerStatus
  createdAt: string
  notes: Note[]
  tags: string[]
}

export interface Lead {
  id: string
  code: string
  customerId: string
  saleId: string | null
  stage: LeadStage
  expectedValue: number
  source: string
  createdAt: string
  stageEnteredAt: string
  lastCareAt: string | null
  failReason: string | null
  history: { stage: LeadStage; at: string; by: string }[]
}

export interface Interaction {
  id: string
  customerId: string
  type: InteractionType
  content: string
  employeeId: string
  at: string
}

export interface Task {
  id: string
  code: string
  title: string
  description: string
  type: TaskType
  assigneeIds: string[]
  assignerId: string
  customerId: string | null
  quotationId: string | null
  orderId: string | null
  startDate: string
  deadline: string
  priority: Priority
  status: TaskStatus
  result: string
  repeat: Repeat
  completedAt: string | null
  createdAt: string
}

export interface SurveyArea {
  id: string
  room: string
  curtainType: string
  widthCm: number
  heightCm: number
  qty: number
  fabric: string
  color: string
  accessory: string
  note: string
}

export interface SurveyPhoto {
  id: string
  name: string
  caption: string
  dataUrl?: string
}

export interface Survey {
  id: string
  code: string
  customerId: string
  address: string
  scheduledAt: string
  surveyorId: string
  saleId: string
  status: SurveyStatus
  notes: string
  projectName: string
  buildingType: BuildingType
  areas: SurveyArea[]
  photos: SurveyPhoto[]
}

export interface QuoteLine {
  id: string
  productId: string
  name: string
  fabric: string
  color: string
  unit: Unit
  widthCm: number
  heightCm: number
  qty: number
  areaM2: number
  unitPrice: number
  discountPct: number
  amount: number
}

export interface QuoteFee {
  key: FeeKey
  label: string
  amount: number
}

export interface Quotation {
  id: string
  code: string
  customerId: string
  surveyId: string | null
  projectName: string
  saleId: string
  createdAt: string
  expiresAt: string
  status: QuoteStatus
  discountPct: number
  notes: string
  version: number
  groupId: string
  lines: QuoteLine[]
  fees: QuoteFee[]
}

export interface Order {
  id: string
  code: string
  customerId: string
  quotationId: string | null
  saleId: string
  assigneeId: string | null
  closedAt: string
  status: OrderStatus
  notes: string
  lines: QuoteLine[]
  fees: QuoteFee[]
  discountPct: number
  dueDate: string
  stockDeducted: boolean
  history: { at: string; by: string; status: OrderStatus; note: string }[]
}

export interface Payment {
  id: string
  code: string
  orderId: string
  customerId: string
  amount: number
  method: PayMethod
  kind: PayKind
  paidAt: string
  note: string
  employeeId: string
}

export interface Product {
  id: string
  sku: string
  name: string
  category: string
  supplierId: string
  unit: Unit
  cost: number
  price: number
  stock: number
  threshold: number
  status: 'active' | 'inactive'
  fabric: string
  color: string
}

export interface StockMove {
  id: string
  productId: string
  type: StockMoveType
  qty: number
  note: string
  at: string
  employeeId: string
}

export interface Shipment {
  id: string
  code: string
  orderId: string
  address: string
  carrier: string
  trackingCode: string
  assigneeId: string
  eta: string
  status: ShipStatus
}

export interface Installation {
  id: string
  code: string
  orderId: string
  team: string
  address: string
  scheduledAt: string
  status: InstallStatus
  acceptance: string
  notes: string
  technicianId: string
}

export interface Supplier {
  id: string
  name: string
  phone: string
  category: string
  address: string
}

export type ChannelId = 'Facebook' | 'TikTok' | 'Shopee' | 'Zalo' | 'Website' | 'Pancake'
export type ChannelStatus = 'demo' | 'disconnected' | 'pending_config'

export interface IntegrationConfig {
  id: string
  channel: ChannelId
  status: ChannelStatus
  apiKey: string
  webhook: string
  note: string
  fieldMap: { source: string; target: string }[]
  logs: { at: string; message: string; level: 'info' | 'warn' }[]
}

export interface KpiWeights {
  revenue: number
  conversion: number
  care: number
  tasks: number
}

export interface CompanyProfile {
  name: string
  taxCode: string
  phone: string
  email: string
  address: string
  slogan: string
}

export interface DemoState {
  version: number
  company: CompanyProfile
  branches: Branch[]
  employees: Employee[]
  customers: Customer[]
  leads: Lead[]
  interactions: Interaction[]
  tasks: Task[]
  surveys: Survey[]
  quotations: Quotation[]
  orders: Order[]
  payments: Payment[]
  products: Product[]
  stockMoves: StockMove[]
  shipments: Shipment[]
  installations: Installation[]
  suppliers: Supplier[]
  integrations: IntegrationConfig[]
  kpiWeights: KpiWeights
  sources: string[]
  groups: string[]
  categories: string[]
  pipeline: { id: LeadStage; label: string }[]
  session: { employeeId: string; roleOverride: Role | null }
}

export interface CustomerInput {
  name: string
  phone: string
  email: string
  address: string
  source: string
  group: string
  saleId: string | null
  branchId: string
  status: CustomerStatus
  tags: string[]
}

export interface Totals {
  goods: number
  discount: number
  fees: number
  total: number
}
