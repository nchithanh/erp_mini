import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { FilterSelect } from '@/components/filters'
import { Card, KpiCard, PageHeader } from '@/components/ui'
import { useSession } from '@/hooks/useDemo'
import { dashboard, type DashFilter } from '@/services/calc'
import { atDay, fmtDate, vnd, ymd } from '@/utils/format'
import { ORDER_STATUS, TASK_TYPE } from '@/utils/labels'

const COLORS = ['#5d5cc4', '#4948a4', '#8b8cc8', '#c4c3e6', '#6b7280', '#b08900']

function presetRange(id: string) {
  const to = ymd(new Date())
  if (id === 'month') {
    const now = new Date()
    return { from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to }
  }
  if (id === 'quarter') {
    const now = new Date()
    const start = Math.floor(now.getMonth() / 3) * 3
    return { from: ymd(new Date(now.getFullYear(), start, 1)), to }
  }
  const days = id === '7' ? 6 : id === '30' ? 29 : 89
  return { from: ymd(atDay(-days)), to }
}

export function DashboardPage() {
  const { state, saleScope } = useSession()
  const [preset, setPreset] = useState('90')
  const initial = presetRange('90')
  const [filter, setFilter] = useState<DashFilter>({ ...initial, saleId: saleScope || 'all', branchId: 'all', source: 'all' })
  const effective = { ...filter, saleId: saleScope || filter.saleId }
  const data = useMemo(() => dashboard(state, effective), [state, effective])
  const line = useMemo(() => {
    const keys = new Set([...data.revenueSeries.map((d) => d.name), ...data.collectedSeries.map((d) => d.name)])
    return [...keys].sort().map((name) => ({
      name,
      doanhSo: data.revenueSeries.find((d) => d.name === name)?.value || 0,
      thucThu: data.collectedSeries.find((d) => d.name === name)?.value || 0,
    }))
  }, [data])

  const applyPreset = (id: string) => {
    setPreset(id)
    setFilter({ ...filter, ...presetRange(id) })
  }

  return (
    <div>
      <PageHeader title="Tổng quan" desc="Doanh số tính trên đơn hàng đã tạo trong kỳ. Thực thu là tiền đã ghi nhận. Báo giá chưa chốt không tính doanh thu." />
      <div className="mb-4 flex flex-wrap gap-2">
        {[
          ['7', '7 ngày'],
          ['30', '30 ngày'],
          ['90', '90 ngày'],
          ['month', 'Tháng này'],
          ['quarter', 'Quý này'],
        ].map(([id, label]) => (
          <button key={id} type="button" onClick={() => applyPreset(id)} className={`rounded-xl px-3 py-1.5 text-sm ${preset === id ? 'bg-brand text-white' : 'bg-white text-ink'}`}>
            {label}
          </button>
        ))}
        <FilterSelect
          ariaLabel="Lọc nhân viên"
          value={effective.saleId}
          disabled={!!saleScope}
          onChange={(saleId) => setFilter({ ...filter, saleId })}
          options={[
            { value: 'all', label: 'Mọi nhân viên' },
            ...state.employees.filter((e) => e.role === 'Sale' || e.role === 'SaleLeader').map((e) => ({ value: e.id, label: e.name })),
          ]}
        />
        <FilterSelect
          ariaLabel="Lọc chi nhánh"
          value={filter.branchId}
          onChange={(branchId) => setFilter({ ...filter, branchId })}
          options={[
            { value: 'all', label: 'Mọi chi nhánh' },
            ...state.branches.map((b) => ({ value: b.id, label: b.name })),
          ]}
        />
        <FilterSelect
          ariaLabel="Lọc nguồn"
          value={filter.source}
          onChange={(source) => setFilter({ ...filter, source })}
          options={[
            { value: 'all', label: 'Mọi nguồn' },
            ...state.sources.map((s) => ({ value: s, label: s })),
          ]}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard label="Tổng khách hàng" value={String(data.kpis.customers)} hint="Theo bộ lọc nhân viên, chi nhánh, nguồn" />
        <KpiCard label="Khách mới trong kỳ" value={String(data.kpis.newCustomers)} />
        <KpiCard label="Đang tư vấn" value={String(data.kpis.consulting)} />
        <KpiCard label="Báo giá đã gửi" value={String(data.kpis.quotesSent)} />
        <KpiCard label="Đơn đã tạo" value={String(data.kpis.ordersWon)} />
        <KpiCard label="Doanh số đơn hàng" value={vnd(data.kpis.revenue)} />
        <KpiCard label="Thực thu" value={vnd(data.kpis.collected)} />
        <KpiCard label="Công nợ còn lại" value={vnd(data.kpis.debt)} hint="Snapshot các đơn chưa hủy" />
        <KpiCard label="Tỷ lệ chốt lead" value={`${data.kpis.conversion}%`} hint="Lead chốt / lead tạo trong kỳ" />
        <KpiCard label="Việc quá hạn" value={String(data.kpis.overdue)} />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold">Doanh số và thực thu</h2>
          <div className="h-64">
            {line.length === 0 ? <p className="text-sm text-muted">Không có số trong kỳ này.</p> : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={line}>
                  <CartesianGrid stroke="#eee" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(value) => vnd(Number(value ?? 0))} />
                  <Legend />
                  <Line type="monotone" dataKey="doanhSo" name="Doanh số" stroke="#5d5cc4" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="thucThu" name="Thực thu" stroke="#4948a4" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Doanh số theo sale</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.bySale}>
                <CartesianGrid stroke="#eee" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value) => vnd(Number(value ?? 0))} />
                <Bar dataKey="value" name="Doanh số" fill="#5d5cc4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Khách mới theo nguồn</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.bySource} dataKey="value" nameKey="name" outerRadius={90}>
                  {data.bySource.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Lead theo giai đoạn</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.funnel}>
                <CartesianGrid stroke="#eee" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-25} textAnchor="end" height={70} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="value" name="Lead" fill="#8b8cc8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Điểm KPI nhân viên</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.scores}>
                <CartesianGrid stroke="#eee" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" name="Điểm" fill="#4948a4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Báo giá trong kỳ</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.quotePie} dataKey="value" nameKey="name" outerRadius={90}>
                  {data.quotePie.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-2 font-semibold">Việc cần xử lý hôm nay</h2>
          <List empty="Không có việc đến hạn hôm nay." rows={data.todayTasks.map((t) => ({ href: '/tasks', title: t.title, meta: TASK_TYPE[t.type] }))} />
        </Card>
        <Card>
          <h2 className="mb-2 font-semibold">Khách chưa được chăm sóc</h2>
          <List empty="Không có lead bị bỏ quên." rows={data.stale.map((l) => {
            const name = state.customers.find((c) => c.id === l.customerId)?.name || 'Khách'
            return { href: `/customers/${l.customerId}`, title: name, meta: state.pipeline.find((p) => p.id === l.stage)?.label || '' }
          })} />
        </Card>
        <Card>
          <h2 className="mb-2 font-semibold">Báo giá chờ phản hồi</h2>
          <List empty="Không có báo giá đang chờ." rows={data.waitingQuotes.map((q) => ({ href: `/quotations/${q.id}`, title: q.code, meta: q.projectName }))} />
        </Card>
        <Card>
          <h2 className="mb-2 font-semibold">Đơn sắp đến hạn</h2>
          <List empty="Không có đơn đến hạn trong 7 ngày." rows={data.dueOrders.map((o) => ({ href: `/orders/${o.id}`, title: o.code, meta: `${ORDER_STATUS[o.status]} · hạn ${fmtDate(o.dueDate)}` }))} />
        </Card>
        <Card>
          <h2 className="mb-2 font-semibold">Công nợ đến hạn</h2>
          <List empty="Không có công nợ quá hạn." rows={data.dueDebts.map((o) => ({ href: `/orders/${o.id}`, title: o.code, meta: fmtDate(o.dueDate) }))} />
        </Card>
        <Card>
          <h2 className="mb-2 font-semibold">Hoạt động gần đây</h2>
          <List empty="Chưa có hoạt động." rows={data.recent.map((i) => ({ href: `/customers/${i.customerId}`, title: i.content, meta: fmtDate(i.at) }))} />
        </Card>
      </div>
    </div>
  )
}

function List({ rows, empty }: { rows: { href: string; title: string; meta: string }[]; empty: string }) {
  if (rows.length === 0) return <p className="text-sm text-muted">{empty}</p>
  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.href + row.title}>
          <Link to={row.href} className="block rounded-xl px-2 py-1.5 hover:bg-brand-soft">
            <span className="block text-sm font-medium">{row.title}</span>
            <span className="text-xs text-muted">{row.meta}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
