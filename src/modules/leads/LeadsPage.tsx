import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FilterCombobox, FilterSelect } from '@/components/filters'
import { Badge, Button, DataTable, inputCls, Modal, PageHeader, Tabs } from '@/components/ui'
import { useSession } from '@/hooks/useDemo'
import { repo } from '@/services/store'
import { toastResult } from '@/services/toast'
import type { LeadStage } from '@/types'
import { daysBetween, fmtDateTime, vnd } from '@/utils/format'

export function LeadsPage() {
  const { state, saleScope, allow, me } = useSession()
  const [view, setView] = useState('kanban')
  const [sale, setSale] = useState(saleScope || 'all')
  const [source, setSource] = useState('all')
  const [stage, setStage] = useState('all')
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'old' | 'new'>('old')
  const [customerId, setCustomerId] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [src, setSrc] = useState(state.sources[0] || 'Facebook')
  const [value, setValue] = useState(15000000)
  const [lost, setLost] = useState<{ id: string; reason: string } | null>(null)
  const [editId, setEditId] = useState<string | null>(null)

  const leads = useMemo(() => state.leads.filter((l) => {
    if (saleScope && l.saleId !== saleScope) return false
    if (sale !== 'all' && l.saleId !== sale) return false
    if (source !== 'all' && l.source !== source) return false
    if (stage !== 'all' && l.stage !== stage) return false
    return true
  }), [state.leads, sale, source, stage, saleScope])

  const customer = (id: string) => state.customers.find((c) => c.id === id)
  const move = (id: string, next: LeadStage) => {
    if (next === 'lost') {
      setLost({ id, reason: '' })
      return
    }
    toastResult(repo.leads.move(id, next), 'Đã chuyển giai đoạn.')
  }

  const create = () => {
    const res = mode === 'old'
      ? repo.leads.create({ customerId, expectedValue: value })
      : repo.leads.create({
          expectedValue: value,
          customer: {
            name,
            phone,
            email: '',
            address: address || 'Chưa cập nhật địa chỉ',
            source: src,
            group: state.groups[0] || 'Cá nhân',
            saleId: me.id,
            branchId: me.branchId,
            status: 'new',
            tags: ['Khách mới'],
          },
        })
    if (toastResult(res, 'Đã tạo lead.')) setOpen(false)
  }

  return (
    <div>
      <PageHeader
        title="Pipeline kinh doanh"
        desc="Kéo thẻ sang cột khác hoặc chọn giai đoạn trên thẻ. Lead quá 5 ngày chưa chăm sóc được đánh dấu."
        actions={allow('lead.write') ? <Button onClick={() => setOpen(true)}>Thêm lead</Button> : undefined}
      />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Tabs value={view} onChange={setView} items={[{ id: 'kanban', label: 'Kanban' }, { id: 'table', label: 'Bảng' }, { id: 'sale', label: 'Theo sale' }]} />
        <FilterSelect
          ariaLabel="Lọc sale"
          value={saleScope || sale}
          disabled={!!saleScope}
          onChange={setSale}
          options={[
            { value: 'all', label: 'Mọi sale' },
            ...state.employees.filter((e) => e.role === 'Sale' || e.role === 'SaleLeader').map((e) => ({ value: e.id, label: e.name })),
          ]}
        />
        <FilterSelect
          ariaLabel="Lọc nguồn"
          value={source}
          onChange={setSource}
          options={[{ value: 'all', label: 'Mọi nguồn' }, ...state.sources.map((s) => ({ value: s, label: s }))]}
        />
        <FilterSelect
          ariaLabel="Lọc giai đoạn"
          value={stage}
          onChange={setStage}
          options={[{ value: 'all', label: 'Mọi giai đoạn' }, ...state.pipeline.map((p) => ({ value: p.id, label: p.label }))]}
        />
      </div>
      {view === 'kanban' && (
        <div className="flex gap-3 overflow-x-auto pb-3">
          {state.pipeline.filter((p) => stage === 'all' || p.id === stage).map((col) => (
            <div
              key={col.id}
              className="w-72 shrink-0 rounded-2xl bg-brand-soft/70 p-2"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const id = e.dataTransfer.getData('text/plain')
                if (id) move(id, col.id)
              }}
            >
              <p className="mb-2 px-1 text-sm font-semibold">{col.label} <span className="text-muted">{leads.filter((l) => l.stage === col.id).length}</span></p>
              <div className="space-y-2">
                {leads.filter((l) => l.stage === col.id).map((lead) => {
                  const person = customer(lead.customerId)
                  const stale = lead.stage !== 'won' && lead.stage !== 'lost' && daysBetween(lead.lastCareAt || lead.createdAt) >= 5
                  const days = daysBetween(lead.stageEnteredAt)
                  return (
                    <article key={lead.id} draggable className={`cursor-grab rounded-xl border bg-white p-3 text-sm ${stale ? 'border-amber-300' : 'border-line'}`}>
                      <p className="font-medium">{person?.name}</p>
                      <p className="text-xs text-muted">{person?.phone} · {lead.source}</p>
                      <p className="mt-1">{vnd(lead.expectedValue)}</p>
                      <p className="text-xs text-muted">{state.employees.find((e) => e.id === lead.saleId)?.name || 'Chưa gán'} · {days} ngày ở giai đoạn này</p>
                      {stale && <Badge tone="amber">Lâu chưa chăm</Badge>}
                      {lead.failReason && <p className="mt-1 text-xs text-red-700">{lead.failReason}</p>}
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Link className="text-brand" to={`/customers/${lead.customerId}`}>Hồ sơ</Link>
                        {allow('lead.write') && <button type="button" className="text-brand" onClick={() => toastResult(repo.leads.touch(lead.id, 'Đã gọi điện chăm sóc.', 'call'), 'Đã ghi nhận cuộc gọi.')}>Gọi</button>}
                        {allow('lead.write') && <button type="button" className="text-brand" onClick={() => setEditId(lead.id)}>Sửa</button>}
                      </div>
                      <FilterSelect
                        className="mt-2 w-full min-w-0"
                        ariaLabel={`Giai đoạn ${person?.name || 'lead'}`}
                        value={lead.stage}
                        onChange={(next) => move(lead.id, next as LeadStage)}
                        options={state.pipeline.map((p) => ({ value: p.id, label: p.label }))}
                      />
                    </article>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
      {view === 'table' && (
        <DataTable
          rows={leads}
          resetKey={`${sale}|${source}|${stage}`}
          rowKey={(l) => l.id}
          cols={[
            { key: 'code', header: 'Mã', sort: (l) => l.code, render: (l) => l.code },
            { key: 'name', header: 'Khách', sort: (l) => customer(l.customerId)?.name || '', render: (l) => <Link className="text-brand" to={`/customers/${l.customerId}`}>{customer(l.customerId)?.name}</Link> },
            { key: 'stage', header: 'Giai đoạn', sort: (l) => l.stage, render: (l) => state.pipeline.find((p) => p.id === l.stage)?.label },
            { key: 'sale', header: 'Sale', render: (l) => state.employees.find((e) => e.id === l.saleId)?.name || '—' },
            { key: 'value', header: 'Giá trị', sort: (l) => l.expectedValue, render: (l) => vnd(l.expectedValue) },
            { key: 'days', header: 'Số ngày', sort: (l) => daysBetween(l.stageEnteredAt), render: (l) => String(daysBetween(l.stageEnteredAt)) },
            { key: 'care', header: 'Chăm sóc gần nhất', render: (l) => (l.lastCareAt ? fmtDateTime(l.lastCareAt) : 'Chưa') },
          ]}
        />
      )}
      {view === 'sale' && (
        <div className="grid gap-3 lg:grid-cols-2">
          {state.employees.filter((e) => e.role === 'Sale' || e.role === 'SaleLeader').map((emp) => (
            <section key={emp.id} className="rounded-2xl border border-line bg-white p-3">
              <h2 className="font-semibold">{emp.name}</h2>
              <ul className="mt-2 space-y-1 text-sm">
                {leads.filter((l) => l.saleId === emp.id).map((l) => (
                  <li key={l.id}>{customer(l.customerId)?.name} · {state.pipeline.find((p) => p.id === l.stage)?.label}</li>
                ))}
                {leads.filter((l) => l.saleId === emp.id).length === 0 && <li className="text-muted">Không có lead trong bộ lọc.</li>}
              </ul>
            </section>
          ))}
        </div>
      )}
      <Modal open={open} title="Thêm lead" onClose={() => setOpen(false)}>
        <Tabs value={mode} onChange={(id) => setMode(id as 'old' | 'new')} items={[{ id: 'old', label: 'Khách có sẵn' }, { id: 'new', label: 'Khách mới' }]} />
        <div className="mt-3 space-y-3">
          {mode === 'old' ? (
            <FilterCombobox
              className="w-full"
              ariaLabel="Chọn khách"
              value={customerId}
              onChange={setCustomerId}
              placeholder="Chọn khách"
              searchPlaceholder="Tìm khách…"
              options={state.customers.filter((c) => !saleScope || c.saleId === saleScope).map((c) => ({ value: c.id, label: `${c.name} · ${c.phone}` }))}
            />
          ) : (
            <>
              <input className={inputCls} placeholder="Họ tên" value={name} onChange={(e) => setName(e.target.value)} />
              <input className={inputCls} placeholder="Số điện thoại" value={phone} onChange={(e) => setPhone(e.target.value)} />
              <input className={inputCls} placeholder="Địa chỉ" value={address} onChange={(e) => setAddress(e.target.value)} />
              <FilterSelect
                className="w-full"
                ariaLabel="Nguồn lead"
                value={src}
                onChange={setSrc}
                options={state.sources.map((s) => ({ value: s, label: s }))}
              />
            </>
          )}
          <input className={inputCls} type="number" value={value} onChange={(e) => setValue(Number(e.target.value))} />
          <Button onClick={create}>Tạo lead</Button>
        </div>
      </Modal>
      <Modal open={!!lost} title="Lý do thất bại" onClose={() => setLost(null)}>
        <textarea className={inputCls} rows={3} value={lost?.reason || ''} onChange={(e) => setLost(lost ? { ...lost, reason: e.target.value } : lost)} />
        <Button className="mt-3" onClick={() => { if (lost && toastResult(repo.leads.move(lost.id, 'lost', lost.reason), 'Đã ghi nhận thất bại.')) setLost(null) }}>Lưu</Button>
      </Modal>
      <Modal open={!!editId} title="Sửa lead" onClose={() => setEditId(null)}>
        {editId && <LeadEdit id={editId} onDone={() => setEditId(null)} />}
      </Modal>
    </div>
  )
}

function LeadEdit({ id, onDone }: { id: string; onDone: () => void }) {
  const { state } = useSession()
  const lead = state.leads.find((l) => l.id === id)
  const [value, setValue] = useState(lead?.expectedValue || 0)
  const [saleId, setSaleId] = useState(lead?.saleId || '')
  const [source, setSource] = useState(lead?.source || '')
  if (!lead) return null
  return (
    <div className="space-y-3">
      <label className="block text-sm">Giá trị cơ hội<input className={inputCls} type="number" value={value} onChange={(e) => setValue(Number(e.target.value))} /></label>
      <label className="block text-sm">Nguồn
        <FilterSelect className="mt-1 w-full" ariaLabel="Nguồn" value={source} onChange={setSource} options={state.sources.map((s) => ({ value: s, label: s }))} />
      </label>
      <label className="block text-sm">Sale
        <FilterCombobox
          className="mt-1 w-full"
          ariaLabel="Sale"
          value={saleId}
          onChange={setSaleId}
          placeholder="Chưa gán"
          searchPlaceholder="Tìm sale…"
          options={[
            { value: '', label: 'Chưa gán' },
            ...state.employees.filter((e) => e.role === 'Sale' || e.role === 'SaleLeader').map((e) => ({ value: e.id, label: e.name })),
          ]}
        />
      </label>
      <div>
        <p className="mb-1 text-sm font-medium">Lịch sử chuyển giai đoạn</p>
        <ul className="space-y-1 text-xs text-muted">
          {lead.history.map((h, i) => <li key={i}>{state.pipeline.find((p) => p.id === h.stage)?.label} · {fmtDateTime(h.at)}</li>)}
        </ul>
      </div>
      <Button onClick={() => { if (toastResult(repo.leads.update(id, { expectedValue: value, saleId: saleId || null, source }), 'Đã cập nhật lead.')) onDone() }}>Lưu</Button>
    </div>
  )
}
