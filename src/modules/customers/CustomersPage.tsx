import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { confirmDialog } from '@/components/feedback'
import { FilterCombobox, FilterSelect } from '@/components/filters'
import { Badge, Button, DataTable, inputCls, Modal, PageHeader } from '@/components/ui'
import { CustomerForm } from '@/modules/customers/CustomerForm'
import { useSession } from '@/hooks/useDemo'
import { customerLtv, findDuplicatePhones } from '@/services/calc'
import { repo } from '@/services/store'
import { toastResult } from '@/services/toast'
import { readTable } from '@/utils/csv'
import { downloadCsv, fmtDate, vnd } from '@/utils/format'
import { CUSTOMER_STATUS, toneFor } from '@/utils/labels'

export function CustomersPage() {
  const { state, saleScope, allow } = useSession()
  const [q, setQ] = useState('')
  const [source, setSource] = useState('all')
  const [status, setStatus] = useState('all')
  const [sale, setSale] = useState(saleScope || 'all')
  const [open, setOpen] = useState(false)
  const [assignId, setAssignId] = useState<string | null>(null)
  const [saleId, setSaleId] = useState('')
  const duplicates = findDuplicatePhones(state.customers)
  const dupIds = new Set(duplicates.flatMap(([, ids]) => ids))

  const rows = useMemo(() => {
    return state.customers.filter((c) => {
      if (saleScope && c.saleId !== saleScope) return false
      if (sale !== 'all' && c.saleId !== sale) return false
      if (source !== 'all' && c.source !== source) return false
      if (status !== 'all' && c.status !== status) return false
      const blob = `${c.name} ${c.phone} ${c.code} ${c.email}`.toLowerCase()
      return blob.includes(q.trim().toLowerCase())
    })
  }, [state.customers, q, source, status, sale, saleScope])

  const exportCsv = () => {
    downloadCsv('khach-hang-rem-minh-anh.csv', [
      ['Mã', 'Họ tên', 'Điện thoại', 'Email', 'Địa chỉ', 'Nguồn', 'Nhóm', 'Sale', 'Trạng thái', 'Ngày tạo', 'Giá trị'],
      ...rows.map((c) => [
        c.code,
        c.name,
        c.phone,
        c.email,
        c.address,
        c.source,
        c.group,
        state.employees.find((e) => e.id === c.saleId)?.name || '',
        CUSTOMER_STATUS[c.status],
        fmtDate(c.createdAt),
        customerLtv(c.id, state.orders, state.payments),
      ]),
    ])
    toastResult({ ok: true }, 'Đã xuất CSV.')
  }

  const onImport = async (file?: File) => {
    if (!file) return
    const table = await readTable(file)
    if (table.length < 2) {
      toastResult({ ok: false, error: 'File không có dòng dữ liệu.' }, '')
      return
    }
    const header = table[0].map((h) => h.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase())
    const idx = (names: string[]) => header.findIndex((h) => names.includes(h))
    const iName = idx(['ho ten', 'ten', 'name', 'họ tên'])
    const iPhone = idx(['so dien thoai', 'dien thoai', 'phone', 'sdt'])
    const iEmail = idx(['email'])
    const iAddress = idx(['dia chi', 'address'])
    const iSource = idx(['nguon', 'source'])
    const parsed = table.slice(1).map((row) => ({
      name: row[iName >= 0 ? iName : 0] || '',
      phone: row[iPhone >= 0 ? iPhone : 1] || '',
      email: row[iEmail >= 0 ? iEmail : 2] || '',
      address: row[iAddress >= 0 ? iAddress : 3] || '',
      source: row[iSource >= 0 ? iSource : 4] || '',
    }))
    const res = repo.customers.importRows(parsed)
    if (res.ok) toastResult({ ok: true }, `Đã thêm ${res.data.added} khách, bỏ qua ${res.data.skipped}.`)
    else toastResult(res, '')
  }

  return (
    <div>
      <PageHeader
        title="Khách hàng"
        desc="Danh sách khách của Công ty Rèm Cửa Minh Anh. Xóa chỉ được khi khách chưa có đơn."
        actions={
          <>
            {allow('export') && <Button variant="outline" onClick={exportCsv}>Xuất CSV</Button>}
            {allow('customer.write') && (
              <label className="inline-flex cursor-pointer items-center rounded-xl border border-line bg-white px-3 py-2 text-sm">
                Nhập CSV/Excel
                <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={(e) => { void onImport(e.target.files?.[0]); e.currentTarget.value = '' }} />
              </label>
            )}
            {allow('customer.write') && <Button onClick={() => setOpen(true)}>Thêm khách</Button>}
          </>
        }
      />
      {duplicates.length > 0 && (
        <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Có {duplicates.length} số điện thoại bị trùng. Lọc nhanh bằng ô tìm kiếm với số đó.
        </p>
      )}
      <div className="mb-3 flex flex-wrap gap-2">
        <input className={inputCls + ' max-w-xs'} placeholder="Tìm tên, điện thoại, mã" value={q} onChange={(e) => setQ(e.target.value)} />
        <FilterSelect
          ariaLabel="Lọc nguồn"
          value={source}
          onChange={setSource}
          options={[{ value: 'all', label: 'Mọi nguồn' }, ...state.sources.map((s) => ({ value: s, label: s }))]}
        />
        <FilterSelect
          ariaLabel="Lọc trạng thái khách"
          value={status}
          onChange={setStatus}
          options={[{ value: 'all', label: 'Mọi trạng thái' }, ...Object.entries(CUSTOMER_STATUS).map(([id, label]) => ({ value: id, label }))]}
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
        resetKey={`${q}|${source}|${status}|${sale}`}
        rowKey={(c) => c.id}
        cols={[
          { key: 'code', header: 'Mã', sort: (c) => c.code, render: (c) => <Link className="font-medium text-brand" to={`/customers/${c.id}`}>{c.code}</Link> },
          { key: 'name', header: 'Khách hàng', sort: (c) => c.name, render: (c) => <span>{c.name}{dupIds.has(c.id) && <Badge tone="amber">Trùng SĐT</Badge>}</span> },
          { key: 'phone', header: 'Điện thoại', sort: (c) => c.phone, render: (c) => c.phone },
          { key: 'source', header: 'Nguồn', sort: (c) => c.source, render: (c) => c.source },
          { key: 'sale', header: 'Sale', sort: (c) => c.saleId || '', render: (c) => state.employees.find((e) => e.id === c.saleId)?.name || 'Chưa gán' },
          { key: 'status', header: 'Trạng thái', sort: (c) => c.status, render: (c) => <Badge tone={toneFor(c.status)}>{CUSTOMER_STATUS[c.status]}</Badge> },
          { key: 'ltv', header: 'Giá trị đơn', sort: (c) => customerLtv(c.id, state.orders, state.payments), render: (c) => vnd(customerLtv(c.id, state.orders, state.payments)) },
          { key: 'created', header: 'Ngày tạo', sort: (c) => c.createdAt, render: (c) => fmtDate(c.createdAt) },
          {
            key: 'act',
            header: '',
            render: (c) => (
              <span className="flex gap-2">
                {allow('customer.assign') && <button type="button" className="text-brand" onClick={() => { setAssignId(c.id); setSaleId(c.saleId || '') }}>Phân công</button>}
                {allow('customer.delete') && (
                  <button
                    type="button"
                    className="text-red-600"
                    onClick={async () => {
                      const ok = await confirmDialog({ title: `Xóa ${c.name}?`, body: 'Lead, báo giá chưa thành đơn và công việc của khách cũng bị xóa.', danger: true, confirmLabel: 'Xóa' })
                      if (ok) toastResult(repo.customers.remove(c.id), 'Đã xóa khách hàng.')
                    }}
                  >
                    Xóa
                  </button>
                )}
              </span>
            ),
          },
        ]}
      />
      <Modal open={open} title="Thêm khách hàng" onClose={() => setOpen(false)}>
        <CustomerForm onDone={() => setOpen(false)} />
      </Modal>
      <Modal open={!!assignId} title="Phân công sale" onClose={() => setAssignId(null)}>
        <FilterCombobox
          ariaLabel="Sale phụ trách"
          className="w-full"
          value={saleId}
          onChange={setSaleId}
          placeholder="Chưa phân công"
          searchPlaceholder="Tìm sale…"
          options={[
            { value: '', label: 'Chưa phân công' },
            ...state.employees.filter((e) => e.role === 'Sale' || e.role === 'SaleLeader').map((e) => ({ value: e.id, label: e.name })),
          ]}
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setAssignId(null)}>Đóng</Button>
          <Button onClick={() => { if (assignId && toastResult(repo.customers.assign(assignId, saleId || null), 'Đã chuyển sale phụ trách.')) setAssignId(null) }}>Lưu</Button>
        </div>
      </Modal>
    </div>
  )
}
