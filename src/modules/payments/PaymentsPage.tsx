import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { confirmDialog } from '@/components/feedback'
import { FilterCombobox, FilterSelect } from '@/components/filters'
import { Badge, Button, DataTable, Field, inputCls, KpiCard, Modal, PageHeader } from '@/components/ui'
import { useSession } from '@/hooks/useDemo'
import { orderMoney } from '@/services/calc'
import { paymentSchema, type PaymentFormValues } from '@/services/schemas'
import { repo } from '@/services/store'
import { toastResult } from '@/services/toast'
import { downloadCsv, fmtDate, todayYmd, vnd, ymd } from '@/utils/format'
import { PAY_METHOD } from '@/utils/labels'

export function PaymentsPage() {
  const { state, allow } = useSession()
  const [open, setOpen] = useState(false)
  const [onlyOver, setOnlyOver] = useState(false)
  const rows = state.orders.filter((o) => o.status !== 'cancelled').map((order) => ({ order, money: orderMoney(order, state.payments), customer: state.customers.find((c) => c.id === order.customerId) }))
  const shown = rows.filter((r) => !onlyOver || (r.money.debt > 0 && ymd(r.order.dueDate) < todayYmd()))
  const booked = rows.reduce((s, r) => s + r.money.total, 0)
  const paid = rows.reduce((s, r) => s + r.money.paid, 0)
  const debt = rows.reduce((s, r) => s + r.money.debt, 0)

  const byCustomer = useMemo(() => {
    const map = new Map<string, number>()
    for (const row of rows) map.set(row.order.customerId, (map.get(row.order.customerId) || 0) + row.money.debt)
    return [...map.entries()].filter(([, value]) => value > 0).map(([id, value]) => ({ name: state.customers.find((c) => c.id === id)?.name || '', value }))
  }, [rows, state.customers])

  return (
    <div>
      <PageHeader
        title="Thanh toán và công nợ"
        desc="Doanh số đơn và tiền thực thu được tính riêng. Báo giá không làm tăng doanh thu."
        actions={
          <>
            {allow('export') && <Button variant="outline" onClick={() => downloadCsv('cong-no.csv', [['Đơn', 'Khách', 'Doanh số', 'Đã thu', 'Còn lại', 'Hạn'], ...shown.map((r) => [r.order.code, r.customer?.name || '', r.money.total, r.money.paid, r.money.debt, fmtDate(r.order.dueDate)])])}>Xuất CSV</Button>}
            {allow('payment.write') && <Button onClick={() => setOpen(true)}>Ghi nhận thu</Button>}
          </>
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <KpiCard label="Doanh số đơn chưa hủy" value={vnd(booked)} />
        <KpiCard label="Đã thu" value={vnd(paid)} />
        <KpiCard label="Công nợ còn" value={vnd(debt)} />
      </div>
      <div className="mb-3"><Button variant={onlyOver ? 'primary' : 'outline'} onClick={() => setOnlyOver(!onlyOver)}>Chỉ công nợ quá hạn</Button></div>
      <DataTable
        rows={shown}
        resetKey={String(onlyOver)}
        rowKey={(r) => r.order.id}
        cols={[
          { key: 'code', header: 'Đơn', sort: (r) => r.order.code, render: (r) => <Link className="text-brand" to={`/orders/${r.order.id}`}>{r.order.code}</Link> },
          { key: 'cus', header: 'Khách', sort: (r) => r.customer?.name || '', render: (r) => r.customer?.name },
          { key: 'total', header: 'Doanh số', sort: (r) => r.money.total, render: (r) => vnd(r.money.total) },
          { key: 'paid', header: 'Đã thu', sort: (r) => r.money.paid, render: (r) => vnd(r.money.paid) },
          { key: 'debt', header: 'Còn lại', sort: (r) => r.money.debt, render: (r) => vnd(r.money.debt) },
          { key: 'due', header: 'Hạn', sort: (r) => r.order.dueDate, render: (r) => ymd(r.order.dueDate) < todayYmd() && r.money.debt > 0 ? <Badge tone="red">{fmtDate(r.order.dueDate)}</Badge> : fmtDate(r.order.dueDate) },
        ]}
      />
      <h2 className="mt-6 mb-2 font-semibold">Công nợ theo khách</h2>
      <ul className="mb-6 space-y-1 text-sm">{byCustomer.map((row) => <li key={row.name} className="flex justify-between rounded-xl bg-white px-3 py-2"><span>{row.name}</span><span>{vnd(row.value)}</span></li>)}</ul>
      <h2 className="mb-2 font-semibold">Lịch sử phiếu thu</h2>
      <DataTable
        rows={state.payments}
        rowKey={(p) => p.id}
        cols={[
          { key: 'code', header: 'Phiếu', render: (p) => <Link className="text-brand" to={`/receipts/${p.id}`}>{p.code}</Link> },
          { key: 'order', header: 'Đơn', render: (p) => state.orders.find((o) => o.id === p.orderId)?.code },
          { key: 'amount', header: 'Số tiền', sort: (p) => p.amount, render: (p) => vnd(p.amount) },
          { key: 'method', header: 'Hình thức', render: (p) => PAY_METHOD[p.method] },
          { key: 'at', header: 'Ngày', sort: (p) => p.paidAt, render: (p) => fmtDate(p.paidAt) },
          { key: 'act', header: '', render: (p) => allow('payment.write') ? <button type="button" className="text-red-600" onClick={async () => { if (await confirmDialog({ title: `Xóa ${p.code}?`, body: 'Công nợ của đơn sẽ tăng lại đúng số đã xóa.', danger: true, confirmLabel: 'Xóa' })) toastResult(repo.payments.remove(p.id), 'Đã xóa phiếu thu.') }}>Xóa</button> : null },
        ]}
      />
      <Modal open={open} title="Ghi nhận thanh toán" onClose={() => setOpen(false)}>
        <PayForm onDone={() => setOpen(false)} />
      </Modal>
    </div>
  )
}

function PayForm({ onDone }: { onDone: () => void }) {
  const { state } = useSession()
  const openOrders = state.orders.filter((o) => o.status !== 'cancelled' && orderMoney(o, state.payments).debt > 0)
  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { orderId: openOrders[0]?.id || '', amount: 0, method: 'transfer', paidAt: todayYmd(), note: '' },
  })
  const submit = form.handleSubmit((values) => {
    const res = repo.payments.create(values)
    if (toastResult(res, 'Đã ghi nhận thanh toán.')) onDone()
  })
  return (
    <form className="space-y-3" onSubmit={submit}>
      <Field label="Đơn hàng" error={form.formState.errors.orderId?.message}>
        <FilterCombobox
          className="w-full"
          ariaLabel="Đơn hàng"
          value={form.watch('orderId')}
          onChange={(value) => form.setValue('orderId', value)}
          placeholder="Chọn đơn còn nợ"
          searchPlaceholder="Tìm đơn…"
          options={openOrders.map((o) => ({ value: o.id, label: `${o.code} · còn ${vnd(orderMoney(o, state.payments).debt)}` }))}
        />
      </Field>
      <Field label="Số tiền" error={form.formState.errors.amount?.message}><input type="number" className={inputCls} {...form.register('amount', { valueAsNumber: true })} /></Field>
      <Field label="Hình thức">
        <FilterSelect
          className="w-full"
          ariaLabel="Hình thức thanh toán"
          value={form.watch('method')}
          onChange={(value) => form.setValue('method', value as PaymentFormValues['method'])}
          options={[
            { value: 'transfer', label: 'Chuyển khoản' },
            { value: 'cash', label: 'Tiền mặt' },
            { value: 'other', label: 'Khác' },
          ]}
        />
      </Field>
      <Field label="Ngày thu"><input type="date" className={inputCls} {...form.register('paidAt')} /></Field>
      <Field label="Ghi chú"><input className={inputCls} {...form.register('note')} /></Field>
      <Button type="submit">Lưu phiếu thu</Button>
    </form>
  )
}
