import { Link, useParams } from 'react-router-dom'
import { Button } from '@/components/ui'
import { useDemo } from '@/hooks/useDemo'
import { fmtDateTime, vnd } from '@/utils/format'
import { PAY_METHOD } from '@/utils/labels'

export function ReceiptPage() {
  const { id = '' } = useParams()
  const state = useDemo()
  const payment = state.payments.find((p) => p.id === id)
  if (!payment) return <p className="p-8">Không thấy phiếu thu.</p>
  const order = state.orders.find((o) => o.id === payment.orderId)
  const customer = state.customers.find((c) => c.id === payment.customerId)
  const staff = state.employees.find((e) => e.id === payment.employeeId)
  return (
    <div className="mx-auto max-w-xl bg-white p-8 text-sm">
      <div className="no-print mb-4 flex gap-2">
        <Button onClick={() => window.print()}>In phiếu thu</Button>
        <Link to="/payments" className="rounded-xl border border-line px-3 py-2">Quay lại</Link>
      </div>
      <h1 className="text-xl font-semibold">PHIẾU THU</h1>
      <p className="mt-1">{state.company.name}</p>
      <p>{payment.code} · {fmtDateTime(payment.paidAt)}</p>
      <div className="mt-4 space-y-1">
        <p>Khách hàng: {customer?.name}</p>
        <p>Đơn hàng: {order?.code}</p>
        <p>Số tiền: {vnd(payment.amount)}</p>
        <p>Hình thức: {PAY_METHOD[payment.method]}</p>
        <p>Nội dung: {payment.note}</p>
        <p>Người lập: {staff?.name}</p>
      </div>
      <p className="mt-8 text-xs text-muted">Phiếu demo in từ trình duyệt, không phải chứng từ kế toán.</p>
    </div>
  )
}
