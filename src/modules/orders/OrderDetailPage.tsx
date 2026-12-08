import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { confirmDialog } from '@/components/feedback'
import { FilterCombobox, FilterSelect } from '@/components/filters'
import { Badge, Button, inputCls, PageHeader } from '@/components/ui'
import { useSession } from '@/hooks/useDemo'
import { orderMoney } from '@/services/calc'
import { repo } from '@/services/store'
import { toastResult } from '@/services/toast'
import type { OrderStatus } from '@/types'
import { fmtDateTime, vnd } from '@/utils/format'
import { ORDER_FLOW, ORDER_STATUS, PAY_METHOD, toneFor } from '@/utils/labels'

export function OrderDetailPage() {
  const { id = '' } = useParams()
  const { state, allow } = useSession()
  const order = state.orders.find((o) => o.id === id)
  const [note, setNote] = useState('')
  const [assignee, setAssignee] = useState(order?.assigneeId || '')
  const [amount, setAmount] = useState(0)
  const [method, setMethod] = useState<'cash' | 'transfer' | 'other'>('transfer')
  if (!order) return <p>Không thấy đơn hàng.</p>
  const customer = state.customers.find((c) => c.id === order.customerId)
  const money = orderMoney(order, state.payments)
  const pays = state.payments.filter((p) => p.orderId === order.id)
  const quote = state.quotations.find((q) => q.id === order.quotationId)
  const shipment = state.shipments.find((s) => s.orderId === order.id)
  const install = state.installations.find((s) => s.orderId === order.id)

  const change = async (status: OrderStatus) => {
    if (status === 'cancelled') {
      const ok = await confirmDialog({ title: 'Hủy đơn hàng?', body: 'Nếu đã trừ kho, hệ thống sẽ hoàn tồn. Tiền đã thu vẫn còn trong lịch sử.', danger: true, confirmLabel: 'Hủy đơn' })
      if (!ok) return
    }
    toastResult(repo.orders.setStatus(order.id, status), 'Đã cập nhật trạng thái đơn.')
  }

  return (
    <div>
      <PageHeader
        title={order.code}
        desc={`${customer?.name} · ${customer?.phone} · hạn thu ${fmtDateTime(order.dueDate)}`}
        actions={quote ? <Link className="text-sm text-brand" to={`/quotations/${quote.id}`}>Báo giá {quote.code}</Link> : undefined}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <Badge tone={toneFor(order.status)}>{ORDER_STATUS[order.status]}</Badge>
        <Badge>Doanh số {vnd(money.total)}</Badge>
        <Badge tone="green">Đã thu {vnd(money.paid)}</Badge>
        <Badge tone={money.debt > 0 ? 'amber' : 'green'}>Còn {vnd(money.debt)}</Badge>
      </div>
      <div className="mb-4 flex gap-2 overflow-x-auto">
        {ORDER_FLOW.map((status) => (
          <button key={status} type="button" disabled={!allow('order.write')} className={`shrink-0 rounded-xl px-3 py-2 text-xs ${order.status === status ? 'bg-brand text-white' : 'bg-white'}`} onClick={() => change(status)}>
            {ORDER_STATUS[status]}
          </button>
        ))}
        {allow('order.write') && order.status !== 'cancelled' && <Button variant="danger" onClick={() => change('cancelled')}>Hủy đơn</Button>}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-white p-4">
          <h2 className="font-semibold">Sản phẩm</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {order.lines.map((line) => (
              <li key={line.id} className="flex justify-between gap-3">
                <span>{line.name} · {line.widthCm}×{line.heightCm} cm · {line.qty} {line.unit}</span>
                <span>{vnd(line.amount)}</span>
              </li>
            ))}
          </ul>
          {order.fees.filter((f) => f.amount > 0).map((fee) => <p key={fee.key} className="mt-1 flex justify-between text-sm"><span>{fee.label}</span><span>{vnd(fee.amount)}</span></p>)}
        </section>
        <section className="rounded-2xl border border-line bg-white p-4">
          <h2 className="font-semibold">Thanh toán</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {pays.map((p) => <li key={p.id} className="flex justify-between"><Link to={`/receipts/${p.id}`}>{p.code}</Link><span>{vnd(p.amount)} · {PAY_METHOD[p.method]}</span></li>)}
            {pays.length === 0 && <li className="text-muted">Chưa thu tiền.</li>}
          </ul>
          {allow('payment.write') && money.debt > 0 && (
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <input className={inputCls} type="number" value={amount || ''} placeholder="Số tiền" onChange={(e) => setAmount(Number(e.target.value))} />
              <FilterSelect
                className="w-full"
                ariaLabel="Hình thức thu"
                value={method}
                onChange={(value) => setMethod(value as typeof method)}
                options={[
                  { value: 'transfer', label: 'Chuyển khoản' },
                  { value: 'cash', label: 'Tiền mặt' },
                  { value: 'other', label: 'Khác' },
                ]}
              />
              <Button onClick={() => toastResult(repo.payments.create({ orderId: order.id, amount, method, paidAt: new Date().toISOString(), note: '' }), 'Đã ghi nhận thanh toán.')}>Thu tiền</Button>
            </div>
          )}
        </section>
        <section className="rounded-2xl border border-line bg-white p-4 text-sm">
          <h2 className="font-semibold">Vận chuyển và lắp đặt</h2>
          <p className="mt-2">{shipment ? `${shipment.code} · ${shipment.carrier} · ${shipment.trackingCode}` : 'Chưa có vận đơn. Sẽ tạo khi đơn sang chờ giao.'}</p>
          <p>{install ? `${install.code} · ${install.team} · ${fmtDateTime(install.scheduledAt)}` : 'Chưa có lịch lắp.'}</p>
          {allow('order.write') && (
            <div className="mt-3 flex gap-2">
              <FilterCombobox
                className="w-full"
                ariaLabel="Người phụ trách đơn"
                value={assignee}
                onChange={setAssignee}
                searchPlaceholder="Tìm nhân viên…"
                options={state.employees.map((e) => ({ value: e.id, label: e.name }))}
              />
              <Button variant="outline" onClick={() => toastResult(repo.orders.setAssignee(order.id, assignee), 'Đã đổi người phụ trách.')}>Gán</Button>
            </div>
          )}
        </section>
        <section className="rounded-2xl border border-line bg-white p-4 text-sm">
          <h2 className="font-semibold">Lịch sử và ghi chú</h2>
          <p className="mt-2 whitespace-pre-wrap">{order.notes || 'Chưa có ghi chú.'}</p>
          <ul className="mt-2 space-y-1 text-xs text-muted">
            {order.history.map((h, i) => <li key={i}>{fmtDateTime(h.at)} · {ORDER_STATUS[h.status]} · {h.note}</li>)}
          </ul>
          {allow('order.write') && (
            <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (toastResult(repo.orders.addNote(order.id, note), 'Đã thêm ghi chú.')) setNote('') }}>
              <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ghi chú đơn" />
              <Button type="submit">Thêm</Button>
            </form>
          )}
        </section>
      </div>
    </div>
  )
}
