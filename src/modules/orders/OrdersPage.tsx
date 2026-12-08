import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FilterCombobox, FilterSelect } from '@/components/filters'
import { Badge, Button, DataTable, inputCls, Modal, PageHeader } from '@/components/ui'
import { useSession } from '@/hooks/useDemo'
import { emptyFees, orderMoney } from '@/services/calc'
import { repo } from '@/services/store'
import { toastResult } from '@/services/toast'
import { fmtDate, vnd } from '@/utils/format'
import { ORDER_STATUS, toneFor } from '@/utils/labels'

export function OrdersPage() {
  const { state, saleScope, allow, me } = useSession()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('all')
  const [open, setOpen] = useState(false)
  const [customerId, setCustomerId] = useState(state.customers[0]?.id || '')
  const [productId, setProductId] = useState(state.products.find((p) => p.unit === 'm2')?.id || state.products[0]?.id || '')
  const [width, setWidth] = useState(200)
  const [height, setHeight] = useState(240)
  const [qty, setQty] = useState(1)
  const [note, setNote] = useState('')
  const rows = useMemo(() => state.orders.filter((order) => {
    if (saleScope && order.saleId !== saleScope) return false
    if (status !== 'all' && order.status !== status) return false
    const name = state.customers.find((c) => c.id === order.customerId)?.name || ''
    return `${order.code} ${name}`.toLowerCase().includes(q.trim().toLowerCase())
  }), [state, q, status, saleScope])

  const create = () => {
    const product = state.products.find((p) => p.id === productId)
    if (!product) return
    const res = repo.orders.create({
      customerId,
      saleId: me.id,
      projectNote: note,
      discountPct: 0,
      lines: [{ productId, widthCm: width, heightCm: height, qty, unitPrice: product.price, discountPct: 0, fabric: product.fabric, color: product.color }],
      fees: emptyFees().map((fee) => fee.key === 'install' ? { ...fee, amount: 800000 } : fee),
    })
    if (toastResult(res, 'Đã tạo đơn hàng.')) setOpen(false)
  }

  return (
    <div>
      <PageHeader title="Đơn hàng" desc="Doanh số ghi nhận khi có đơn, không ghi khi chỉ có báo giá." actions={allow('order.write') ? <Button onClick={() => setOpen(true)}>Tạo đơn</Button> : undefined} />
      <div className="mb-3 flex flex-wrap gap-2">
        <input className={inputCls + ' max-w-xs'} placeholder="Tìm mã hoặc khách" value={q} onChange={(e) => setQ(e.target.value)} />
        <FilterSelect
          ariaLabel="Lọc trạng thái đơn"
          value={status}
          onChange={setStatus}
          options={[{ value: 'all', label: 'Mọi trạng thái' }, ...Object.entries(ORDER_STATUS).map(([id, label]) => ({ value: id, label }))]}
        />
      </div>
      <DataTable
        rows={rows}
        resetKey={`${q}|${status}`}
        rowKey={(o) => o.id}
        cols={[
          { key: 'code', header: 'Mã', sort: (o) => o.code, render: (o) => <Link className="font-medium text-brand" to={`/orders/${o.id}`}>{o.code}</Link> },
          { key: 'cus', header: 'Khách', render: (o) => state.customers.find((c) => c.id === o.customerId)?.name },
          { key: 'sale', header: 'Sale', render: (o) => state.employees.find((e) => e.id === o.saleId)?.name },
          { key: 'date', header: 'Ngày chốt', sort: (o) => o.closedAt, render: (o) => fmtDate(o.closedAt) },
          { key: 'total', header: 'Giá trị', sort: (o) => orderMoney(o, state.payments).total, render: (o) => vnd(orderMoney(o, state.payments).total) },
          { key: 'paid', header: 'Đã thu', sort: (o) => orderMoney(o, state.payments).paid, render: (o) => vnd(orderMoney(o, state.payments).paid) },
          { key: 'debt', header: 'Còn thu', sort: (o) => orderMoney(o, state.payments).debt, render: (o) => vnd(orderMoney(o, state.payments).debt) },
          { key: 'status', header: 'Trạng thái', render: (o) => <Badge tone={toneFor(o.status)}>{ORDER_STATUS[o.status]}</Badge> },
        ]}
      />
      <Modal open={open} title="Tạo đơn trực tiếp" onClose={() => setOpen(false)}>
        <div className="space-y-3">
          <FilterCombobox
            ariaLabel="Khách hàng"
            className="w-full"
            value={customerId}
            onChange={setCustomerId}
            placeholder="Chọn khách"
            searchPlaceholder="Tìm khách…"
            options={state.customers.map((c) => ({ value: c.id, label: `${c.name} · ${c.phone}` }))}
          />
          <FilterCombobox
            ariaLabel="Sản phẩm"
            className="w-full"
            value={productId}
            onChange={setProductId}
            placeholder="Chọn sản phẩm"
            searchPlaceholder="Tìm sản phẩm…"
            options={state.products.map((p) => ({ value: p.id, label: p.name }))}
          />
          <div className="grid grid-cols-3 gap-2">
            <input className={inputCls} type="number" value={width} onChange={(e) => setWidth(Number(e.target.value))} />
            <input className={inputCls} type="number" value={height} onChange={(e) => setHeight(Number(e.target.value))} />
            <input className={inputCls} type="number" value={qty} onChange={(e) => setQty(Number(e.target.value))} />
          </div>
          <textarea className={inputCls} placeholder="Ghi chú công trình" value={note} onChange={(e) => setNote(e.target.value)} />
          <Button onClick={create}>Lưu đơn</Button>
        </div>
      </Modal>
    </div>
  )
}
