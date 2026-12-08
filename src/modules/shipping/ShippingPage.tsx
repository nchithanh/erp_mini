import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FilterCombobox, FilterSelect } from '@/components/filters'
import { Badge, Button, inputCls, Modal, PageHeader, Tabs } from '@/components/ui'
import { useSession } from '@/hooks/useDemo'
import { repo } from '@/services/store'
import { toastResult } from '@/services/toast'
import type { Installation, InstallStatus, Shipment, ShipStatus } from '@/types'
import { fmtDateTime } from '@/utils/format'
import { INSTALL_STATUS, SHIP_STATUS, toneFor } from '@/utils/labels'

export function ShippingPage() {
  const { state, allow } = useSession()
  const [tab, setTab] = useState('ship')
  const [ship, setShip] = useState<Shipment | null>(null)
  const [job, setJob] = useState<Installation | null>(null)
  return (
    <div>
      <PageHeader title="Giao hàng và lắp đặt" desc="Vận đơn nội bộ và lịch tổ kỹ thuật. Không kết nối hãng vận chuyển." />
      <Tabs value={tab} onChange={setTab} items={[{ id: 'ship', label: 'Vận chuyển' }, { id: 'install', label: 'Lắp đặt' }]} />
      {tab === 'ship' && (
        <ul className="mt-4 space-y-2">
          {state.shipments.map((row) => {
            const order = state.orders.find((o) => o.id === row.orderId)
            const customer = state.customers.find((c) => c.id === order?.customerId)
            return (
              <li key={row.id} className="rounded-2xl border border-line bg-white p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">{row.code} · {customer?.name}</p>
                    <p className="text-muted">{row.address}</p>
                    <p>{row.carrier} · {row.trackingCode} · dự kiến {fmtDateTime(row.eta)}</p>
                    <p>Phụ trách: {state.employees.find((e) => e.id === row.assigneeId)?.name}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={toneFor(row.status)}>{SHIP_STATUS[row.status]}</Badge>
                    {order && <Link className="text-brand" to={`/orders/${order.id}`}>{order.code}</Link>}
                    {allow('shipment.write') && <Button variant="outline" onClick={() => setShip(row)}>Cập nhật</Button>}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {tab === 'install' && (
        <ul className="mt-4 space-y-2">
          {state.installations.map((row) => {
            const order = state.orders.find((o) => o.id === row.orderId)
            const customer = state.customers.find((c) => c.id === order?.customerId)
            return (
              <li key={row.id} className="rounded-2xl border border-line bg-white p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">{row.code} · {customer?.name}</p>
                    <p>{row.team} · {fmtDateTime(row.scheduledAt)}</p>
                    <p className="text-muted">{row.address}</p>
                    {row.acceptance && <p>Nghiệm thu: {row.acceptance}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={toneFor(row.status)}>{INSTALL_STATUS[row.status]}</Badge>
                    {allow('install.write') && <Button variant="outline" onClick={() => setJob(row)}>Cập nhật</Button>}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <Modal open={!!ship} title="Cập nhật vận đơn" onClose={() => setShip(null)}>
        {ship && <ShipForm row={ship} onDone={() => setShip(null)} />}
      </Modal>
      <Modal open={!!job} title="Cập nhật lắp đặt" onClose={() => setJob(null)}>
        {job && <InstallForm row={job} onDone={() => setJob(null)} />}
      </Modal>
    </div>
  )
}

function ShipForm({ row, onDone }: { row: Shipment; onDone: () => void }) {
  const { state } = useSession()
  const [form, setForm] = useState(row)
  return (
    <div className="space-y-2">
      <input className={inputCls} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
      <input className={inputCls} value={form.carrier} onChange={(e) => setForm({ ...form, carrier: e.target.value })} />
      <input className={inputCls} value={form.trackingCode} onChange={(e) => setForm({ ...form, trackingCode: e.target.value })} />
      <FilterSelect className="w-full" ariaLabel="Trạng thái vận đơn" value={form.status} onChange={(status) => setForm({ ...form, status: status as ShipStatus })} options={Object.entries(SHIP_STATUS).map(([id, label]) => ({ value: id, label }))} />
      <FilterCombobox className="w-full" ariaLabel="Người phụ trách giao" value={form.assigneeId} onChange={(assigneeId) => setForm({ ...form, assigneeId })} searchPlaceholder="Tìm nhân viên…" options={state.employees.map((e) => ({ value: e.id, label: e.name }))} />
      <Button onClick={() => { if (toastResult(repo.shipping.saveShipment(form), 'Đã cập nhật vận đơn.')) onDone() }}>Lưu</Button>
    </div>
  )
}

function InstallForm({ row, onDone }: { row: Installation; onDone: () => void }) {
  const [form, setForm] = useState(row)
  return (
    <div className="space-y-2">
      <input className={inputCls} value={form.team} onChange={(e) => setForm({ ...form, team: e.target.value })} />
      <input className={inputCls} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
      <FilterSelect className="w-full" ariaLabel="Trạng thái lắp đặt" value={form.status} onChange={(status) => setForm({ ...form, status: status as InstallStatus })} options={Object.entries(INSTALL_STATUS).map(([id, label]) => ({ value: id, label }))} />
      <textarea className={inputCls} rows={3} placeholder="Biên bản nghiệm thu" value={form.acceptance} onChange={(e) => setForm({ ...form, acceptance: e.target.value })} />
      <textarea className={inputCls} rows={2} placeholder="Ghi chú" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
      <Button onClick={() => { if (toastResult(repo.shipping.saveInstallation(form), 'Đã cập nhật lịch lắp.')) onDone() }}>Lưu</Button>
    </div>
  )
}
