import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FilterSelect } from '@/components/filters'
import { DataTable, PageHeader, Tabs } from '@/components/ui'
import { useSession } from '@/hooks/useDemo'
import { rankSales } from '@/services/calc'
import { fmtDate, vnd, ymd } from '@/utils/format'
import { ROLE_LABEL } from '@/utils/labels'

function period(kind: 'month' | 'quarter' | 'year') {
  const now = new Date()
  const to = ymd(now)
  if (kind === 'month') return { from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to }
  if (kind === 'quarter') return { from: ymd(new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1)), to }
  return { from: ymd(new Date(now.getFullYear(), 0, 1)), to }
}

export function EmployeesPage() {
  const { state, saleScope } = useSession()
  const [kind, setKind] = useState<'month' | 'quarter' | 'year'>('quarter')
  const [sortBy, setSortBy] = useState<'score' | 'revenue' | 'orders' | 'conversion' | 'taskRate'>('revenue')
  const range = period(kind)
  const ranked = rankSales(state, { ...range, saleId: saleScope || 'all' }).sort((a, b) => b[sortBy] - a[sortBy])
  const people = state.employees.filter((e) => !saleScope || e.id === saleScope)

  return (
    <div>
      <PageHeader title="Nhân viên và KPI" desc={`Điểm lấy từ lead, đơn, tiền thu và việc trong kỳ. Trọng số: doanh số ${state.kpiWeights.revenue}%, chốt ${state.kpiWeights.conversion}%, chăm sóc ${state.kpiWeights.care}%, việc ${state.kpiWeights.tasks}%.`} />
      <div className="mb-3 flex flex-wrap gap-2">
        <Tabs value={kind} onChange={(id) => setKind(id as typeof kind)} items={[{ id: 'month', label: 'Tháng' }, { id: 'quarter', label: 'Quý' }, { id: 'year', label: 'Năm' }]} />
        <FilterSelect
          ariaLabel="Xếp hạng KPI"
          value={sortBy}
          onChange={(value) => setSortBy(value as typeof sortBy)}
          options={[
            { value: 'revenue', label: 'Xếp theo doanh số' },
            { value: 'orders', label: 'Xếp theo số đơn' },
            { value: 'conversion', label: 'Xếp theo tỷ lệ chốt' },
            { value: 'taskRate', label: 'Xếp theo việc hoàn thành' },
            { value: 'score', label: 'Xếp theo điểm KPI' },
          ]}
        />
      </div>
      <p className="mb-2 text-xs text-muted">Kỳ {fmtDate(range.from)} – {fmtDate(range.to)}. Điểm doanh số được so với sale cao nhất trong kỳ.</p>
      <DataTable
        rows={ranked}
        resetKey={kind + sortBy}
        rowKey={(r) => r.id}
        cols={[
          { key: 'name', header: 'Nhân viên', render: (r) => <Link className="text-brand" to={`/employees/${r.id}`}>{r.name}</Link> },
          { key: 'leads', header: 'Lead', sort: (r) => r.leads, render: (r) => String(r.leads) },
          { key: 'orders', header: 'Đơn', sort: (r) => r.orders, render: (r) => String(r.orders) },
          { key: 'revenue', header: 'Doanh số', sort: (r) => r.revenue, render: (r) => vnd(r.revenue) },
          { key: 'collected', header: 'Thực thu', sort: (r) => r.collected, render: (r) => vnd(r.collected) },
          { key: 'conversion', header: 'Chốt', sort: (r) => r.conversion, render: (r) => `${r.conversion}%` },
          { key: 'care', header: 'Đã chăm', sort: (r) => r.care, render: (r) => `${r.care}%` },
          { key: 'task', header: 'Việc xong', sort: (r) => r.taskRate, render: (r) => `${r.taskRate}%` },
          { key: 'score', header: 'Điểm', sort: (r) => r.score, render: (r) => String(r.score) },
        ]}
      />
      <h2 className="mt-6 mb-2 font-semibold">Danh sách nhân sự</h2>
      <DataTable
        rows={people}
        rowKey={(e) => e.id}
        cols={[
          { key: 'name', header: 'Họ tên', sort: (e) => e.name, render: (e) => <Link className="text-brand" to={`/employees/${e.id}`}>{e.name}</Link> },
          { key: 'phone', header: 'Điện thoại', render: (e) => e.phone },
          { key: 'dept', header: 'Bộ phận', render: (e) => e.department },
          { key: 'role', header: 'Vai trò', render: (e) => ROLE_LABEL[e.role] },
          { key: 'mgr', header: 'Quản lý', render: (e) => state.employees.find((m) => m.id === e.managerId)?.name || '—' },
          { key: 'status', header: 'Trạng thái', render: (e) => (e.status === 'active' ? 'Đang làm' : 'Ngừng') },
        ]}
      />
    </div>
  )
}
