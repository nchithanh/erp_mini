import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, Button, Card, Empty, inputCls, Modal, PageHeader, Tabs } from '@/components/ui'
import { CustomerForm } from '@/modules/customers/CustomerForm'
import { useSession } from '@/hooks/useDemo'
import { customerLtv, orderMoney } from '@/services/calc'
import { repo } from '@/services/store'
import { toastResult } from '@/services/toast'
import { fmtDateTime, vnd } from '@/utils/format'
import { CUSTOMER_STATUS, ORDER_STATUS, QUOTE_STATUS, TASK_STATUS, toneFor } from '@/utils/labels'

export function CustomerDetailPage() {
  const { id = '' } = useParams()
  const { state, allow } = useSession()
  const customer = state.customers.find((c) => c.id === id)
  const [tab, setTab] = useState('overview')
  const [edit, setEdit] = useState(false)
  const [note, setNote] = useState('')
  if (!customer) return <Empty text="Không tìm thấy khách hàng." />
  const sale = state.employees.find((e) => e.id === customer.saleId)
  const leads = state.leads.filter((l) => l.customerId === customer.id)
  const quotes = state.quotations.filter((q) => q.customerId === customer.id)
  const orders = state.orders.filter((o) => o.customerId === customer.id)
  const tasks = state.tasks.filter((t) => t.customerId === customer.id)
  const payments = state.payments.filter((p) => p.customerId === customer.id)
  const timeline = state.interactions.filter((i) => i.customerId === customer.id)
  const debt = orders.reduce((s, o) => s + orderMoney(o, state.payments).debt, 0)

  return (
    <div>
      <PageHeader
        title={customer.name}
        desc={`${customer.code} · ${customer.phone} · ${customer.address}`}
        actions={
          <>
            <Button variant="outline" onClick={() => setEdit(true)}>Sửa</Button>
            {allow('quote.write') && <Link to={`/quotations/new?customer=${customer.id}`} className="inline-flex items-center rounded-xl bg-brand px-3 py-2 text-sm text-white">Tạo báo giá</Link>}
            <Link to={`/tasks?customer=${customer.id}`} className="inline-flex items-center rounded-xl border border-line bg-white px-3 py-2 text-sm">Tạo việc</Link>
            {customer.status === 'won' && allow('customer.write') && (
              <Button variant="outline" onClick={() => toastResult(repo.customers.setStatus(customer.id, 'aftercare'), 'Đã chuyển sang chăm sóc sau bán.')}>Chăm sóc sau bán</Button>
            )}
          </>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <Badge tone={toneFor(customer.status)}>{CUSTOMER_STATUS[customer.status]}</Badge>
        <Badge>{customer.source}</Badge>
        <Badge>{customer.group}</Badge>
        {customer.tags.map((tag) => <Badge key={tag} tone="brand">{tag}</Badge>)}
      </div>
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Card><p className="text-xs text-muted">Sale</p><p className="font-medium">{sale?.name || 'Chưa gán'}</p></Card>
        <Card><p className="text-xs text-muted">Giá trị đơn</p><p className="font-medium">{vnd(customerLtv(customer.id, state.orders, state.payments))}</p></Card>
        <Card><p className="text-xs text-muted">Công nợ</p><p className="font-medium">{vnd(debt)}</p></Card>
        <Card><p className="text-xs text-muted">Lead mở</p><p className="font-medium">{leads.filter((l) => l.stage !== 'won' && l.stage !== 'lost').length}</p></Card>
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { id: 'overview', label: 'Tổng quan' },
          { id: 'timeline', label: 'Tương tác' },
          { id: 'tasks', label: 'Công việc' },
          { id: 'quotes', label: 'Báo giá' },
          { id: 'orders', label: 'Đơn hàng' },
          { id: 'payments', label: 'Thanh toán' },
          { id: 'notes', label: 'Ghi chú' },
        ]}
      />
      <div className="mt-4">
        {tab === 'overview' && (
          <Card>
            <h2 className="font-semibold">Dòng thời gian gần nhất</h2>
            <Timeline items={timeline.slice(0, 8)} employees={state.employees} />
          </Card>
        )}
        {tab === 'timeline' && <Card><Timeline items={timeline} employees={state.employees} /></Card>}
        {tab === 'tasks' && (
          <ul className="space-y-2">
            {tasks.length === 0 && <Empty text="Chưa có công việc." />}
            {tasks.map((t) => (
              <li key={t.id} className="rounded-2xl border border-line bg-white px-3 py-2 text-sm">
                <span className="font-medium">{t.title}</span> · {TASK_STATUS[t.status]} · hạn {fmtDateTime(t.deadline)}
              </li>
            ))}
          </ul>
        )}
        {tab === 'quotes' && (
          <ul className="space-y-2">
            {quotes.length === 0 && <Empty text="Chưa có báo giá." />}
            {quotes.map((q) => (
              <li key={q.id}><Link className="block rounded-2xl border border-line bg-white px-3 py-2 text-sm" to={`/quotations/${q.id}`}>{q.code} · phiên bản {q.version} · {QUOTE_STATUS[q.status]} · {q.projectName}</Link></li>
            ))}
          </ul>
        )}
        {tab === 'orders' && (
          <ul className="space-y-2">
            {orders.length === 0 && <Empty text="Chưa có đơn hàng." />}
            {orders.map((o) => <li key={o.id}><Link className="block rounded-2xl border border-line bg-white px-3 py-2 text-sm" to={`/orders/${o.id}`}>{o.code} · {ORDER_STATUS[o.status]} · {vnd(orderMoney(o, state.payments).total)}</Link></li>)}
          </ul>
        )}
        {tab === 'payments' && (
          <ul className="space-y-2">
            {payments.length === 0 && <Empty text="Chưa có phiếu thu." />}
            {payments.map((p) => <li key={p.id} className="rounded-2xl border border-line bg-white px-3 py-2 text-sm">{p.code} · {vnd(p.amount)} · {fmtDateTime(p.paidAt)} · {p.note}</li>)}
          </ul>
        )}
        {tab === 'notes' && (
          <Card>
            {allow('customer.write') && (
              <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (toastResult(repo.customers.addNote(customer.id, note), 'Đã lưu ghi chú.')) setNote('') }}>
                <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ghi chú chăm sóc" />
                <Button type="submit">Thêm</Button>
              </form>
            )}
            {customer.notes.length === 0 && <p className="text-sm text-muted">Chưa có ghi chú.</p>}
            <ul className="space-y-2">
              {customer.notes.map((n) => (
                <li key={n.id} className="text-sm">
                  <p>{n.text}</p>
                  <p className="text-xs text-muted">{state.employees.find((e) => e.id === n.authorId)?.name} · {fmtDateTime(n.at)}</p>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
      <Modal open={edit} title="Sửa khách hàng" onClose={() => setEdit(false)} wide>
        <CustomerForm customer={customer} onDone={() => setEdit(false)} />
      </Modal>
    </div>
  )
}

function Timeline({ items, employees }: { items: { id: string; content: string; at: string; employeeId: string; type: string }[]; employees: { id: string; name: string }[] }) {
  if (items.length === 0) return <p className="text-sm text-muted">Chưa có hoạt động.</p>
  return (
    <ol className="mt-3 space-y-3 border-l border-line pl-4">
      {items.map((item) => (
        <li key={item.id}>
          <p className="text-sm">{item.content}</p>
          <p className="text-xs text-muted">{employees.find((e) => e.id === item.employeeId)?.name || 'Hệ thống'} · {fmtDateTime(item.at)} · {item.type}</p>
        </li>
      ))}
    </ol>
  )
}
