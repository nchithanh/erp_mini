import { z } from 'zod'

const phone = z.string().trim().regex(/^0\d{8,10}$/, 'Số điện thoại chưa đúng')

export const customerSchema = z.object({
  name: z.string().trim().min(2, 'Nhập họ tên'),
  phone,
  email: z.string().trim().refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Email chưa đúng'),
  address: z.string().trim().min(3, 'Nhập địa chỉ'),
  source: z.string().min(1, 'Chọn nguồn'),
  group: z.string().min(1, 'Chọn nhóm'),
  saleId: z.string(),
  branchId: z.string().min(1, 'Chọn chi nhánh'),
  status: z.enum(['new', 'consulting', 'quoted', 'won', 'lost', 'aftercare']),
  tags: z.array(z.string()),
})

export const taskSchema = z.object({
  title: z.string().trim().min(3, 'Nhập tiêu đề'),
  description: z.string().trim(),
  type: z.enum(['call', 'message', 'send_quote', 'remind', 'survey', 'measure', 'confirm_order', 'collect', 'install_follow', 'aftercare']),
  assigneeIds: z.array(z.string()).min(1, 'Chọn người thực hiện'),
  customerId: z.string(),
  startDate: z.string().min(1, 'Chọn ngày bắt đầu'),
  deadline: z.string().min(1, 'Chọn hạn'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  repeat: z.enum(['none', 'daily', 'weekly', 'monthly']),
})

export const paymentSchema = z.object({
  orderId: z.string().min(1, 'Chọn đơn hàng'),
  amount: z.number({ invalid_type_error: 'Nhập số tiền' }).positive('Số tiền phải lớn hơn 0'),
  method: z.enum(['cash', 'transfer', 'other']),
  paidAt: z.string().min(1, 'Chọn ngày thu'),
  note: z.string(),
})

export const quoteLineSchema = z.object({
  productId: z.string().min(1, 'Chọn sản phẩm'),
  widthCm: z.number().positive('Nhập kích thước'),
  heightCm: z.number().min(0),
  qty: z.number().positive('Số lượng phải lớn hơn 0'),
  unitPrice: z.number().min(0),
  discountPct: z.number().min(0).max(100),
  fabric: z.string(),
  color: z.string(),
})

export const quoteSchema = z.object({
  customerId: z.string().min(1, 'Chọn khách hàng'),
  projectName: z.string().trim().min(2, 'Nhập tên công trình'),
  saleId: z.string().min(1, 'Chọn nhân viên'),
  expiresAt: z.string().min(1, 'Chọn ngày hết hạn'),
  discountPct: z.number().min(0).max(100),
  notes: z.string(),
  surveyId: z.string(),
  lines: z.array(quoteLineSchema).min(1, 'Thêm ít nhất một dòng'),
  fees: z.array(z.object({
    key: z.enum(['fabric', 'accessory', 'rail', 'motor', 'labor', 'shipping', 'install', 'other']),
    label: z.string(),
    amount: z.number().min(0),
  })),
})

export type CustomerFormValues = z.infer<typeof customerSchema>
export type TaskFormValues = z.infer<typeof taskSchema>
export type PaymentFormValues = z.infer<typeof paymentSchema>
export type QuoteFormValues = z.infer<typeof quoteSchema>
