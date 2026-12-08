import { Link } from 'react-router-dom'
import { useMemo, useState } from 'react'
import { confirmDialog } from '@/components/feedback'
import { FilterSelect } from '@/components/filters'
import { Badge, DataTable, inputCls, PageHeader } from '@/components/ui'
import { useSession } from '@/hooks/useDemo'
import { computeTotals } from '@/services/calc'
import { repo } from '@/services/store'
import { toastResult } from '@/services/toast'
import { fmtDate, vnd } from '@/utils/format'
import { QUOTE_STATUS, toneFor } from '@/utils/labels'

export function QuotationsPage() {
  const { state, saleScope, allow } = useSession()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('all')
  const [sale, setSale] = useState(saleScope || 'all')
  const rows = useMemo(() => state.quotations.filter((quote) => {
    if (saleScope && quote.saleId !== saleScope) return false
    if (sale !== 'all' && quote.saleId !== sale) return false
    if (status !== 'all' && quote.status !== status) return false
    const name = state.customers.find((c) => c.id === quote.customerId)?.name || ''
    return `${quote.code} ${name} ${quote.projectName}`.toLowerCase().includes(q.trim().toLowerCase())
  }), [state, q, status, sale, saleScope])

  return (
    <div>
      <PageHeader title="Báo giá" desc="Chiết khấu tính trên tiền hàng. Phí lắp đặt và vận chuyển cộng sau chiết khấu. Chỉ đơn hàng mới ghi doanh số." actions={allow('quote.write') ? <Link to="/quotations/new" className="inline-flex items-center rounded-xl bg-brand px-3 py-2 text-sm text-white">Tạo báo giá</Link> : undefined} />
      <div className="mb-3 flex flex-wrap gap-2">
        <input className={inputCls + ' max-w-xs'} placeholder="Tìm mã, khách, công trình" value={q} onChange={(e) => setQ(e.target.value)} />
        <FilterSelect
          ariaLabel="Lọc trạng thái báo giá"
          value={status}
          onChange={setStatus}
          options={[{ value: 'all', label: 'Mọi trạng thái' }, ...Object.entries(QUOTE_STATUS).map(([id, label]) => ({ value: id, label }))]}
        />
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
      </div>
      <DataTable
        rows={rows}
        resetKey={`${q}|${status}|${sale}`}
        rowKey={(quote) => quote.id}
        cols={[
          { key: 'code', header: 'Mã', sort: (quote) => quote.code, render: (quote) => <Link className="font-medium text-brand" to={`/quotations/${quote.id}`}>{quote.code}</Link> },
          { key: 'ver', header: 'Bản', sort: (quote) => quote.version, render: (quote) => `v${quote.version}` },
          { key: 'cus', header: 'Khách', render: (quote) => state.customers.find((c) => c.id === quote.customerId)?.name },
          { key: 'project', header: 'Công trình', sort: (quote) => quote.projectName, render: (quote) => quote.projectName },
          { key: 'sale', header: 'Sale', render: (quote) => state.employees.find((e) => e.id === quote.saleId)?.name },
          { key: 'status', header: 'Trạng thái', render: (quote) => <Badge tone={toneFor(quote.status)}>{QUOTE_STATUS[quote.status]}</Badge> },
          { key: 'total', header: 'Tổng', sort: (quote) => computeTotals(quote.lines, quote.fees, quote.discountPct).total, render: (quote) => vnd(computeTotals(quote.lines, quote.fees, quote.discountPct).total) },
          { key: 'exp', header: 'Hết hạn', sort: (quote) => quote.expiresAt, render: (quote) => fmtDate(quote.expiresAt) },
          {
            key: 'act',
            header: '',
            render: (quote) => allow('quote.write') ? (
              <span className="flex gap-2">
                <button type="button" className="text-brand" onClick={() => { const res = repo.quotations.duplicate(quote.id); if (res.ok) toastResult(res, 'Đã nhân bản báo giá.') }}>Nhân bản</button>
                {quote.status === 'draft' && (
                  <button type="button" className="text-red-600" onClick={async () => { if (await confirmDialog({ title: 'Xóa báo giá nháp?', body: quote.code, danger: true, confirmLabel: 'Xóa' })) toastResult(repo.quotations.remove(quote.id), 'Đã xóa.') }}>Xóa</button>
                )}
              </span>
            ) : null,
          },
        ]}
      />
    </div>
  )
}
