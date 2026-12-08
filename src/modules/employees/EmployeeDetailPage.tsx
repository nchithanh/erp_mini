import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { KpiCard, PageHeader, Tabs } from '@/components/ui'
import { useDemo } from '@/hooks/useDemo'
import { saleMetrics } from '@/services/calc'
import { vnd, ymd } from '@/utils/format'
import { ROLE_LABEL } from '@/utils/labels'

function period(kind: 'month' | 'quarter' | 'year') {
  const now = new Date()
  const to = ymd(now)
  if (kind === 'month') return { from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to }
  if (kind === 'quarter') return { from: ymd(new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1)), to }
  return { from: ymd(new Date(now.getFullYear(), 0, 1)), to }
}

export function EmployeeDetailPage() {
  const { id = '' } = useParams()
  const state = useDemo()
  const [kind, setKind] = useState<'month' | 'quarter' | 'year'>('quarter')
  const employee = state.employees.find((e) => e.id === id)
  if (!employee) return <p>Không thấy nhân viên.</p>
  const range = period(kind)
  const kpi = saleMetrics(state, employee.id, range.from, range.to)
  const weights = state.kpiWeights
  const manager = state.employees.find((e) => e.id === employee.managerId)
  return (
    <div>
      <PageHeader title={employee.name} desc={`${employee.department} · ${ROLE_LABEL[employee.role]} · quản lý trực tiếp: ${manager?.name || '—'} · ${employee.phone}`} />
      <Tabs value={kind} onChange={(value) => setKind(value as typeof kind)} items={[{ id: 'month', label: 'Tháng này' }, { id: 'quarter', label: 'Quý này' }, { id: 'year', label: 'Năm nay' }]} />
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard label="Lead được giao" value={String(kpi.leads)} />
        <KpiCard label="Đã liên hệ" value={String(kpi.contacted)} />
        <KpiCard label="Đã tư vấn" value={String(kpi.consulting)} />
        <KpiCard label="Lịch khảo sát" value={String(kpi.surveys)} />
        <KpiCard label="Báo giá đã gửi" value={String(kpi.quotes)} />
        <KpiCard label="Đơn chốt" value={String(kpi.orders)} />
        <KpiCard label="Doanh số" value={vnd(kpi.revenue)} />
        <KpiCard label="Thực thu" value={vnd(kpi.collected)} />
        <KpiCard label="Tỷ lệ chốt" value={`${kpi.conversion}%`} />
        <KpiCard label="Việc hoàn thành" value={`${kpi.taskRate}%`} />
      </div>
      <section className="mt-4 rounded-2xl border border-line bg-white p-4 text-sm">
        <h2 className="font-semibold">Cách tính điểm</h2>
        <p className="mt-2 text-muted">Điểm = doanh số chuẩn hóa × {weights.revenue}% + tỷ lệ chốt × {weights.conversion}% + tỷ lệ lead đã chăm sóc × {weights.care}% + tỷ lệ việc hoàn thành × {weights.tasks}%. Doanh số chuẩn hóa = doanh số của người này / doanh số cao nhất trong cùng kỳ.</p>
        <p className="mt-2">Điểm hiện tại: <strong>{kpi.score}</strong>. Chăm sóc: {kpi.care}% lead trong kỳ có lần liên hệ.</p>
        <Link className="mt-3 inline-block text-brand" to="/settings">Chỉnh trọng số</Link>
      </section>
    </div>
  )
}
