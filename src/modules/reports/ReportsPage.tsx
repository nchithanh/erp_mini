import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { FilterSelect } from '@/components/filters'
import { Button, Card, inputCls, PageHeader } from '@/components/ui'
import { useSession } from '@/hooks/useDemo'
import { dashboard, orderMoney, rankSales } from '@/services/calc'
import { atDay, downloadCsv, vnd, ymd } from '@/utils/format'

const REPORTS = [
  ['revenue', 'Doanh số theo thời gian'],
  ['sale', 'Doanh số theo sale'],
  ['source', 'Khách theo nguồn'],
  ['funnel', 'Tỷ lệ chuyển đổi'],
  ['quotes', 'Báo giá'],
  ['orders', 'Đơn hàng'],
  ['debt', 'Công nợ'],
  ['cash', 'Tiền thực thu'],
  ['kpi', 'Hiệu suất nhân viên'],
  ['tasks', 'Công việc'],
] as const

export function ReportsPage() {
  const { state, saleScope, allow } = useSession()
  const [kind, setKind] = useState<(typeof REPORTS)[number][0]>('revenue')
  const [from, setFrom] = useState(ymd(atDay(-89)))
  const [to, setTo] = useState(ymd(new Date()))
  const [saleId, setSaleId] = useState(saleScope || 'all')
  const [source, setSource] = useState('all')
  const filter = { from, to, saleId: saleScope || saleId, branchId: 'all', source }
  const dash = useMemo(() => dashboard(state, filter), [state, filter])
  const ranks = useMemo(() => rankSales(state, filter), [state, filter])

  const table = useMemo(() => {
    if (kind === 'revenue') return dash.revenueSeries.map((r) => [r.name, r.value])
    if (kind === 'sale' || kind === 'kpi') return ranks.map((r) => [r.name, r.revenue, r.orders, r.conversion, r.score])
    if (kind === 'source') return dash.bySource.map((r) => [r.name, r.value])
    if (kind === 'funnel') return dash.funnel.map((r) => [r.name, r.value])
    if (kind === 'quotes') return dash.quotePie.map((r) => [r.name, r.value])
    if (kind === 'cash') return dash.collectedSeries.map((r) => [r.name, r.value])
    if (kind === 'orders') return state.orders.filter((o) => o.status !== 'cancelled').map((o) => [o.code, state.customers.find((c) => c.id === o.customerId)?.name || '', orderMoney(o, state.payments).total])
    if (kind === 'debt') return state.orders.filter((o) => orderMoney(o, state.payments).debt > 0).map((o) => [o.code, state.customers.find((c) => c.id === o.customerId)?.name || '', orderMoney(o, state.payments).debt])
    const open = state.tasks.filter((t) => t.status !== 'done' && t.status !== 'cancelled').length
    const done = state.tasks.filter((t) => t.status === 'done').length
    const late = dash.kpis.overdue
    return [['Hoàn thành', done], ['Đang mở', open], ['Quá hạn', late]]
  }, [kind, dash, ranks, state])

  const chart = table.slice(0, 12).map((row) => ({ name: String(row[0]), value: Number(row[1]) || 0 }))

  return (
    <div>
      <PageHeader
        title="Báo cáo"
        desc="Số liệu lấy từ đơn hàng, phiếu thu, lead và công việc đang có trong demo."
        actions={allow('export') ? <Button variant="outline" onClick={() => downloadCsv(`bao-cao-${kind}.csv`, table.map((row) => row.map(String)))}>Xuất CSV</Button> : undefined}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <FilterSelect
          ariaLabel="Loại báo cáo"
          value={kind}
          onChange={(value) => setKind(value as typeof kind)}
          options={REPORTS.map(([id, label]) => ({ value: id, label }))}
        />
        <input type="date" className={inputCls + ' w-auto'} value={from} onChange={(e) => setFrom(e.target.value)} />
        <input type="date" className={inputCls + ' w-auto'} value={to} onChange={(e) => setTo(e.target.value)} />
        <FilterSelect
          ariaLabel="Lọc nhân viên"
          value={saleScope || saleId}
          disabled={!!saleScope}
          onChange={setSaleId}
          options={[
            { value: 'all', label: 'Mọi nhân viên' },
            ...state.employees.filter((e) => e.role === 'Sale' || e.role === 'SaleLeader').map((e) => ({ value: e.id, label: e.name })),
          ]}
        />
        <FilterSelect
          ariaLabel="Lọc nguồn"
          value={source}
          onChange={setSource}
          options={[{ value: 'all', label: 'Mọi nguồn' }, ...state.sources.map((s) => ({ value: s, label: s }))]}
        />
      </div>
      <Card>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart}>
              <CartesianGrid stroke="#eee" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis />
              <Tooltip formatter={(value) => Number(value ?? 0) > 1000 ? vnd(Number(value)) : String(value ?? '')} />
              <Bar dataKey="value" fill="#5d5cc4" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="min-w-full text-sm">
          <tbody>
            {table.map((row, index) => (
              <tr key={index} className="border-b border-line">
                {row.map((cell, i) => <td key={i} className="px-3 py-2">{typeof cell === 'number' && cell > 1000 ? vnd(cell) : String(cell)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
