import { useState } from 'react'
import { FilterSelect } from '@/components/filters'
import { Button, inputCls, PageHeader, Tabs } from '@/components/ui'
import { useSession } from '@/hooks/useDemo'
import { ROLE_MATRIX } from '@/services/permissions'
import { repo, resetDemo } from '@/services/store'
import { toastResult } from '@/services/toast'
import type { LeadStage, Role } from '@/types'
import { ROLE_LABEL } from '@/utils/labels'
import { confirmDialog } from '@/components/feedback'

export function SettingsPage() {
  const { state, allow } = useSession()
  const [tab, setTab] = useState('company')
  return (
    <div>
      <PageHeader title="Cấu hình" desc="Phân quyền trên giao diện chỉ để trình diễn. Không thay cho kiểm soát phía máy chủ." actions={<Button variant="outline" onClick={async () => { if (await confirmDialog({ title: 'Khôi phục dữ liệu demo?', body: 'Mọi chỉnh sửa sẽ mất.', danger: true, confirmLabel: 'Khôi phục' })) { resetDemo(); toastResult({ ok: true }, 'Đã khôi phục dữ liệu gốc.') } }}>Reset demo data</Button>} />
      <Tabs value={tab} onChange={setTab} items={[
        { id: 'company', label: 'Doanh nghiệp' },
        { id: 'users', label: 'Người dùng' },
        { id: 'roles', label: 'Vai trò' },
        { id: 'catalog', label: 'Danh mục' },
        { id: 'pipeline', label: 'Pipeline' },
        { id: 'kpi', label: 'KPI' },
      ]} />
      <div className="mt-4">
        {tab === 'company' && <CompanyForm />}
        {tab === 'users' && (
          <div className="space-y-2">
            {state.employees.map((e) => <UserRow key={e.id} id={e.id} />)}
          </div>
        )}
        {tab === 'roles' && (
          <div className="overflow-x-auto rounded-2xl border border-line bg-white">
            <table className="min-w-full text-sm">
              <thead><tr>{['Module', ...Object.keys(ROLE_LABEL)].map((h) => <th key={h} className="px-2 py-2 text-left">{h === 'Module' ? h : ROLE_LABEL[h]}</th>)}</tr></thead>
              <tbody>
                {ROLE_MATRIX.map((row) => (
                  <tr key={row.module} className="border-t border-line">
                    <td className="px-2 py-2">{row.module}</td>
                    {(Object.keys(ROLE_LABEL) as Role[]).map((role) => <td key={role} className="px-2 py-2">{row.roles.includes(role) ? 'Có' : '—'}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {tab === 'catalog' && <Catalogs />}
        {tab === 'pipeline' && <Pipeline />}
        {tab === 'kpi' && <Weights />}
      </div>
      {!allow('settings.write') && <p className="mt-3 text-sm text-muted">Tài khoản này chỉ xem cấu hình.</p>}
    </div>
  )
}

function CompanyForm() {
  const { state, allow } = useSession()
  const [form, setForm] = useState(state.company)
  return (
    <div className="grid max-w-xl gap-2">
      {(['name', 'taxCode', 'phone', 'email', 'address', 'slogan'] as const).map((key) => (
        <input key={key} className={inputCls} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
      ))}
      {allow('settings.write') && <Button onClick={() => toastResult(repo.settings.updateCompany(form), 'Đã lưu thông tin doanh nghiệp.')}>Lưu</Button>}
    </div>
  )
}

function UserRow({ id }: { id: string }) {
  const { state, allow } = useSession()
  const employee = state.employees.find((e) => e.id === id)!
  return (
    <div className="grid gap-2 rounded-2xl border border-line bg-white p-3 md:grid-cols-4">
      <p className="text-sm font-medium">{employee.name}<br /><span className="text-xs text-muted">{employee.email}</span></p>
      <FilterSelect
        className="w-full"
        ariaLabel={`Vai trò ${employee.name}`}
        disabled={!allow('employee.write')}
        value={employee.role}
        onChange={(role) => toastResult(repo.employees.update(id, { role: role as Role }), 'Đã đổi vai trò.')}
        options={(Object.keys(ROLE_LABEL) as Role[]).map((role) => ({ value: role, label: ROLE_LABEL[role] }))}
      />
      <FilterSelect
        className="w-full"
        ariaLabel={`Chi nhánh ${employee.name}`}
        disabled={!allow('employee.write')}
        value={employee.branchId}
        onChange={(branchId) => toastResult(repo.employees.update(id, { branchId }), 'Đã đổi chi nhánh.')}
        options={state.branches.map((b) => ({ value: b.id, label: b.name }))}
      />
      <FilterSelect
        className="w-full"
        ariaLabel={`Trạng thái ${employee.name}`}
        disabled={!allow('employee.write')}
        value={employee.status}
        onChange={(status) => toastResult(repo.employees.update(id, { status: status as 'active' | 'inactive' }), 'Đã cập nhật trạng thái.')}
        options={[
          { value: 'active', label: 'Đang làm' },
          { value: 'inactive', label: 'Ngừng' },
        ]}
      />
    </div>
  )
}

function Catalogs() {
  const { state, allow } = useSession()
  const [source, setSource] = useState('')
  const [category, setCategory] = useState('')
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="rounded-2xl border border-line bg-white p-4">
        <h2 className="font-semibold">Nguồn khách</h2>
        <ul className="mt-2 space-y-1 text-sm">{state.sources.map((item) => <li key={item} className="flex justify-between">{item}{allow('settings.write') && <button type="button" className="text-red-600" onClick={() => toastResult(repo.settings.removeSource(item), 'Đã xóa nguồn.')}>Xóa</button>}</li>)}</ul>
        {allow('settings.write') && <div className="mt-2 flex gap-2"><input className={inputCls} value={source} onChange={(e) => setSource(e.target.value)} /><Button onClick={() => { if (toastResult(repo.settings.addSource(source), 'Đã thêm nguồn.')) setSource('') }}>Thêm</Button></div>}
      </section>
      <section className="rounded-2xl border border-line bg-white p-4">
        <h2 className="font-semibold">Danh mục sản phẩm</h2>
        <ul className="mt-2 space-y-1 text-sm">{state.categories.map((item) => <li key={item} className="flex justify-between">{item}{allow('settings.write') && <button type="button" className="text-red-600" onClick={() => toastResult(repo.settings.removeCategory(item), 'Đã xóa danh mục.')}>Xóa</button>}</li>)}</ul>
        {allow('settings.write') && <div className="mt-2 flex gap-2"><input className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)} /><Button onClick={() => { if (toastResult(repo.settings.addCategory(category), 'Đã thêm danh mục.')) setCategory('') }}>Thêm</Button></div>}
      </section>
    </div>
  )
}

function Pipeline() {
  const { state, allow } = useSession()
  const [labels, setLabels] = useState(Object.fromEntries(state.pipeline.map((p) => [p.id, p.label])))
  return (
    <div className="max-w-lg space-y-2">
      {state.pipeline.map((stage) => (
        <label key={stage.id} className="block text-sm">{stage.id}
          <input className={inputCls} value={labels[stage.id]} onChange={(e) => setLabels({ ...labels, [stage.id]: e.target.value })} />
        </label>
      ))}
      {allow('settings.write') && <Button onClick={() => { for (const stage of state.pipeline) repo.settings.setStageLabel(stage.id as LeadStage, labels[stage.id]); toastResult({ ok: true }, 'Đã lưu tên giai đoạn.') }}>Lưu pipeline</Button>}
    </div>
  )
}

function Weights() {
  const { state, allow } = useSession()
  const [form, setForm] = useState(state.kpiWeights)
  const sum = form.revenue + form.conversion + form.care + form.tasks
  return (
    <div className="max-w-md space-y-2">
      {([['revenue', 'Doanh số'], ['conversion', 'Tỷ lệ chuyển đổi'], ['care', 'Chăm sóc khách'], ['tasks', 'Hoàn thành việc']] as const).map(([key, label]) => (
        <label key={key} className="block text-sm">{label} (%)
          <input type="number" className={inputCls} value={form[key]} onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })} />
        </label>
      ))}
      <p className="text-sm">Tổng: {sum}%</p>
      {allow('settings.write') && <Button onClick={() => toastResult(repo.settings.setWeights(form), 'Đã lưu trọng số KPI.')}>Lưu trọng số</Button>}
    </div>
  )
}
