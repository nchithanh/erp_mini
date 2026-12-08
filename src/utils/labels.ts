import type { CustomerStatus, InstallStatus, OrderStatus, PayMethod, Priority, QuoteStatus, ShipStatus, SurveyStatus, TaskStatus, TaskType } from '@/types'

export const ROLE_LABEL: Record<string, string> = {
  Admin: 'Quản trị',
  Manager: 'Quản lý',
  SaleLeader: 'Trưởng nhóm kinh doanh',
  Sale: 'Nhân viên kinh doanh',
  Accountant: 'Kế toán',
  Warehouse: 'Thủ kho',
  Technician: 'Kỹ thuật',
}

export const CUSTOMER_STATUS: Record<CustomerStatus, string> = {
  new: 'Mới',
  consulting: 'Đang tư vấn',
  quoted: 'Đã báo giá',
  won: 'Đã chốt',
  lost: 'Thất bại',
  aftercare: 'Chăm sóc sau bán',
}

export const QUOTE_STATUS: Record<QuoteStatus, string> = {
  draft: 'Nháp',
  sent: 'Đã gửi',
  negotiating: 'Đang thương lượng',
  approved: 'Đã duyệt',
  rejected: 'Từ chối',
  expired: 'Hết hạn',
}

export const ORDER_STATUS: Record<OrderStatus, string> = {
  pending_confirm: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  wait_production: 'Chờ sản xuất / chuẩn bị',
  preparing: 'Đang chuẩn bị',
  wait_delivery: 'Chờ giao hàng',
  shipping: 'Đang vận chuyển',
  installing: 'Đang lắp đặt',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
}

export const ORDER_FLOW: OrderStatus[] = [
  'pending_confirm',
  'confirmed',
  'wait_production',
  'preparing',
  'wait_delivery',
  'shipping',
  'installing',
  'completed',
]

export const TASK_STATUS: Record<TaskStatus, string> = {
  todo: 'Cần làm',
  doing: 'Đang làm',
  done: 'Hoàn thành',
  cancelled: 'Đã hủy',
}

export const TASK_TYPE: Record<TaskType, string> = {
  call: 'Gọi điện tư vấn',
  message: 'Nhắn tin chăm sóc',
  send_quote: 'Gửi báo giá',
  remind: 'Nhắc khách phản hồi',
  survey: 'Khảo sát tại nhà',
  measure: 'Đo kích thước',
  confirm_order: 'Xác nhận đơn',
  collect: 'Thu tiền',
  install_follow: 'Theo dõi lắp đặt',
  aftercare: 'Chăm sóc sau bán',
}

export const PRIORITY: Record<Priority, string> = {
  low: 'Thấp',
  medium: 'Trung bình',
  high: 'Cao',
  urgent: 'Khẩn',
}

export const SURVEY_STATUS: Record<SurveyStatus, string> = {
  scheduled: 'Đã hẹn',
  done: 'Đã khảo sát',
  cancelled: 'Đã hủy',
  rescheduled: 'Dời lịch',
}

export const SHIP_STATUS: Record<ShipStatus, string> = {
  pending: 'Chờ giao',
  shipping: 'Đang giao',
  delivered: 'Đã giao',
  failed: 'Giao thất bại',
  returned: 'Đã hoàn trả',
}

export const INSTALL_STATUS: Record<InstallStatus, string> = {
  scheduled: 'Đã lên lịch',
  in_progress: 'Đang lắp',
  done: 'Nghiệm thu',
  cancelled: 'Đã hủy',
}

export const PAY_METHOD: Record<PayMethod, string> = {
  cash: 'Tiền mặt',
  transfer: 'Chuyển khoản',
  other: 'Khác',
}

export const BUILDING: Record<string, string> = {
  house: 'Nhà ở',
  apartment: 'Căn hộ',
  office: 'Văn phòng',
  hotel: 'Khách sạn',
}

export const REPEAT: Record<string, string> = {
  none: 'Không lặp',
  daily: 'Hằng ngày',
  weekly: 'Hằng tuần',
  monthly: 'Hằng tháng',
}

export function toneFor(kind: string): 'gray' | 'brand' | 'green' | 'amber' | 'red' {
  if (['won', 'approved', 'completed', 'done', 'delivered', 'final', 'active'].includes(kind)) return 'green'
  if (['lost', 'rejected', 'cancelled', 'failed', 'returned', 'urgent'].includes(kind)) return 'red'
  if (['expired', 'overdue', 'high', 'pending_config', 'rescheduled'].includes(kind)) return 'amber'
  if (['quoted', 'negotiating', 'sent', 'installing', 'shipping', 'doing', 'in_progress', 'consulting'].includes(kind)) return 'brand'
  return 'gray'
}
