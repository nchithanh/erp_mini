import type { Role } from '@/types'

export type ModuleId =
  | 'dashboard'
  | 'customers'
  | 'leads'
  | 'tasks'
  | 'mytasks'
  | 'surveys'
  | 'quotes'
  | 'orders'
  | 'inventory'
  | 'shipping'
  | 'payments'
  | 'employees'
  | 'reports'
  | 'integrations'
  | 'settings'
  | 'guide'

export type Action =
  | 'customer.write'
  | 'customer.delete'
  | 'customer.assign'
  | 'lead.write'
  | 'task.write'
  | 'survey.write'
  | 'quote.write'
  | 'order.write'
  | 'payment.write'
  | 'stock.write'
  | 'shipment.write'
  | 'install.write'
  | 'settings.write'
  | 'employee.write'
  | 'integration.write'
  | 'export'

const MODULES: Record<Role, ModuleId[]> = {
  Admin: ['dashboard', 'customers', 'leads', 'tasks', 'mytasks', 'surveys', 'quotes', 'orders', 'inventory', 'shipping', 'payments', 'employees', 'reports', 'integrations', 'settings', 'guide'],
  Manager: ['dashboard', 'customers', 'leads', 'tasks', 'mytasks', 'surveys', 'quotes', 'orders', 'inventory', 'shipping', 'payments', 'employees', 'reports', 'integrations', 'settings', 'guide'],
  SaleLeader: ['dashboard', 'customers', 'leads', 'tasks', 'mytasks', 'surveys', 'quotes', 'orders', 'shipping', 'payments', 'employees', 'reports', 'guide'],
  Sale: ['dashboard', 'customers', 'leads', 'tasks', 'mytasks', 'surveys', 'quotes', 'orders', 'shipping', 'employees', 'reports', 'guide'],
  Accountant: ['dashboard', 'customers', 'orders', 'payments', 'reports', 'guide'],
  Warehouse: ['dashboard', 'orders', 'inventory', 'shipping', 'guide'],
  Technician: ['dashboard', 'tasks', 'mytasks', 'surveys', 'shipping', 'guide'],
}

const ACTIONS: Record<Role, Action[] | '*'> = {
  Admin: '*',
  Manager: ['customer.write', 'customer.delete', 'customer.assign', 'lead.write', 'task.write', 'survey.write', 'quote.write', 'order.write', 'payment.write', 'stock.write', 'shipment.write', 'install.write', 'settings.write', 'employee.write', 'export'],
  SaleLeader: ['customer.write', 'customer.assign', 'lead.write', 'task.write', 'survey.write', 'quote.write', 'order.write', 'shipment.write', 'export'],
  Sale: ['customer.write', 'lead.write', 'task.write', 'survey.write', 'quote.write', 'order.write', 'export'],
  Accountant: ['payment.write', 'export'],
  Warehouse: ['stock.write', 'shipment.write'],
  Technician: ['task.write', 'survey.write', 'install.write'],
}

export function canModule(role: Role, module: ModuleId) {
  return MODULES[role].includes(module)
}

export function can(role: Role, action: Action) {
  const list = ACTIONS[role]
  return list === '*' || list.includes(action)
}

export const ROLE_MATRIX: { module: string; roles: Role[] }[] = [
  { module: 'Tổng quan', roles: ['Admin', 'Manager', 'SaleLeader', 'Sale', 'Accountant', 'Warehouse', 'Technician'] },
  { module: 'Khách hàng', roles: ['Admin', 'Manager', 'SaleLeader', 'Sale', 'Accountant'] },
  { module: 'Pipeline', roles: ['Admin', 'Manager', 'SaleLeader', 'Sale'] },
  { module: 'Công việc', roles: ['Admin', 'Manager', 'SaleLeader', 'Sale', 'Technician'] },
  { module: 'Khảo sát', roles: ['Admin', 'Manager', 'SaleLeader', 'Sale', 'Technician'] },
  { module: 'Báo giá', roles: ['Admin', 'Manager', 'SaleLeader', 'Sale'] },
  { module: 'Đơn hàng', roles: ['Admin', 'Manager', 'SaleLeader', 'Sale', 'Accountant', 'Warehouse'] },
  { module: 'Kho', roles: ['Admin', 'Manager', 'Warehouse'] },
  { module: 'Giao hàng & lắp đặt', roles: ['Admin', 'Manager', 'SaleLeader', 'Sale', 'Warehouse', 'Technician'] },
  { module: 'Thanh toán', roles: ['Admin', 'Manager', 'SaleLeader', 'Accountant'] },
  { module: 'Nhân viên & KPI', roles: ['Admin', 'Manager', 'SaleLeader', 'Sale'] },
  { module: 'Báo cáo', roles: ['Admin', 'Manager', 'SaleLeader', 'Sale', 'Accountant'] },
  { module: 'Kênh bán', roles: ['Admin', 'Manager'] },
  { module: 'Cấu hình', roles: ['Admin', 'Manager'] },
]
