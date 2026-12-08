import { useMemo, useState } from 'react'
import { FilterCombobox, FilterSelect } from '@/components/filters'
import { Badge, Button, DataTable, inputCls, Modal, PageHeader } from '@/components/ui'
import { useSession } from '@/hooks/useDemo'
import { lowStock } from '@/services/calc'
import { repo } from '@/services/store'
import { toastResult } from '@/services/toast'
import type { Product, Unit } from '@/types'
import { fmtDateTime, vnd } from '@/utils/format'

export function InventoryPage() {
  const { state, allow } = useSession()
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('all')
  const [onlyLow, setOnlyLow] = useState(false)
  const [product, setProduct] = useState<Product | null>(null)
  const [move, setMove] = useState<Product | null>(null)
  const lows = lowStock(state)
  const rows = useMemo(() => state.products.filter((p) => {
    if (category !== 'all' && p.category !== category) return false
    if (onlyLow && p.stock > p.threshold) return false
    return `${p.sku} ${p.name}`.toLowerCase().includes(q.trim().toLowerCase())
  }), [state.products, q, category, onlyLow])

  return (
    <div>
      <PageHeader title="Kho và sản phẩm" desc="Quản lý danh mục rèm, ray, động cơ và phụ kiện. Không mô phỏng xưởng sản xuất." actions={allow('stock.write') ? <Button onClick={() => setProduct(emptyProduct(state))}>Thêm sản phẩm</Button> : undefined} />
      {lows.length > 0 && <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{lows.length} mặt hàng đang dưới ngưỡng: {lows.map((p) => p.name).join(', ')}.</p>}
      <div className="mb-3 flex flex-wrap gap-2">
        <input className={inputCls + ' max-w-xs'} placeholder="Tìm SKU hoặc tên" value={q} onChange={(e) => setQ(e.target.value)} />
        <FilterSelect
          ariaLabel="Lọc danh mục"
          value={category}
          onChange={setCategory}
          options={[{ value: 'all', label: 'Mọi danh mục' }, ...state.categories.map((c) => ({ value: c, label: c }))]}
        />
        <Button variant={onlyLow ? 'primary' : 'outline'} onClick={() => setOnlyLow(!onlyLow)}>Tồn thấp</Button>
      </div>
      <DataTable
        rows={rows}
        resetKey={`${q}|${category}|${onlyLow}`}
        rowKey={(p) => p.id}
        cols={[
          { key: 'sku', header: 'SKU', sort: (p) => p.sku, render: (p) => p.sku },
          { key: 'name', header: 'Sản phẩm', sort: (p) => p.name, render: (p) => p.name },
          { key: 'cat', header: 'Danh mục', sort: (p) => p.category, render: (p) => p.category },
          { key: 'sup', header: 'Nhà cung cấp', render: (p) => state.suppliers.find((s) => s.id === p.supplierId)?.name },
          { key: 'price', header: 'Giá bán', sort: (p) => p.price, render: (p) => vnd(p.price) },
          { key: 'stock', header: 'Tồn', sort: (p) => p.stock, render: (p) => p.stock <= p.threshold ? <Badge tone="amber">{p.stock} {p.unit}</Badge> : `${p.stock} ${p.unit}` },
          { key: 'act', header: '', render: (p) => allow('stock.write') ? <span className="flex gap-2"><button type="button" className="text-brand" onClick={() => setMove(p)}>Nhập xuất</button><button type="button" className="text-brand" onClick={() => setProduct(p)}>Sửa</button></span> : null },
        ]}
      />
      <h2 className="mt-6 mb-2 font-semibold">Lịch sử nhập xuất</h2>
      <DataTable
        rows={state.stockMoves}
        pageSize={8}
        rowKey={(m) => m.id}
        cols={[
          { key: 'at', header: 'Thời điểm', sort: (m) => m.at, render: (m) => fmtDateTime(m.at) },
          { key: 'sku', header: 'Sản phẩm', render: (m) => state.products.find((p) => p.id === m.productId)?.name },
          { key: 'type', header: 'Loại', render: (m) => m.type === 'in' ? 'Nhập' : m.type === 'out' ? 'Xuất' : 'Điều chỉnh' },
          { key: 'qty', header: 'Số lượng', sort: (m) => m.qty, render: (m) => String(m.qty) },
          { key: 'note', header: 'Ghi chú', render: (m) => m.note },
        ]}
      />
      <Modal open={!!product} title={product?.sku ? 'Sửa sản phẩm' : 'Thêm sản phẩm'} onClose={() => setProduct(null)}>
        {product && <ProductForm product={product} onDone={() => setProduct(null)} />}
      </Modal>
      <Modal open={!!move} title="Nhập / xuất / điều chỉnh" onClose={() => setMove(null)}>
        {move && <MoveForm product={move} onDone={() => setMove(null)} />}
      </Modal>
    </div>
  )
}

function emptyProduct(state: { categories: string[]; suppliers: { id: string }[] }): Product {
  return { id: '', sku: '', name: '', category: state.categories[0] || 'Rèm vải', supplierId: state.suppliers[0]?.id || '', unit: 'm2', cost: 0, price: 0, stock: 0, threshold: 5, status: 'active', fabric: '', color: '' }
}

function ProductForm({ product, onDone }: { product: Product; onDone: () => void }) {
  const { state } = useSession()
  const [form, setForm] = useState(product)
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <input className={inputCls} placeholder="SKU" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
      <input className={inputCls} placeholder="Tên" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <FilterSelect className="w-full" ariaLabel="Danh mục" value={form.category} onChange={(category) => setForm({ ...form, category })} options={state.categories.map((c) => ({ value: c, label: c }))} />
      <FilterCombobox className="w-full" ariaLabel="Nhà cung cấp" value={form.supplierId} onChange={(supplierId) => setForm({ ...form, supplierId })} searchPlaceholder="Tìm NCC…" options={state.suppliers.map((s) => ({ value: s.id, label: s.name }))} />
      <FilterSelect className="w-full" ariaLabel="Đơn vị" value={form.unit} onChange={(unit) => setForm({ ...form, unit: unit as Unit })} options={[{ value: 'm2', label: 'm2' }, { value: 'mét', label: 'mét' }, { value: 'cái', label: 'cái' }, { value: 'bộ', label: 'bộ' }]} />
      <input className={inputCls} type="number" placeholder="Giá nhập" value={form.cost} onChange={(e) => setForm({ ...form, cost: Number(e.target.value) })} />
      <input className={inputCls} type="number" placeholder="Giá bán" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} />
      <input className={inputCls} type="number" placeholder="Ngưỡng cảnh báo" value={form.threshold} onChange={(e) => setForm({ ...form, threshold: Number(e.target.value) })} />
      {!product.id && <input className={inputCls} type="number" placeholder="Tồn đầu" value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} />}
      <Button className="sm:col-span-2" onClick={() => { const res = repo.products.save(form.id ? form : { ...form, id: undefined }); if (toastResult(res, 'Đã lưu sản phẩm.')) onDone() }}>Lưu</Button>
    </div>
  )
}

function MoveForm({ product, onDone }: { product: Product; onDone: () => void }) {
  const [type, setType] = useState<'in' | 'out' | 'adjust'>('in')
  const [qty, setQty] = useState(1)
  const [note, setNote] = useState('')
  return (
    <div className="space-y-2">
      <p className="text-sm">{product.name} · tồn {product.stock} {product.unit}</p>
      <FilterSelect
        className="w-full"
        ariaLabel="Loại phiếu kho"
        value={type}
        onChange={(value) => setType(value as typeof type)}
        options={[
          { value: 'in', label: 'Nhập kho' },
          { value: 'out', label: 'Xuất kho' },
          { value: 'adjust', label: 'Điều chỉnh về số tồn' },
        ]}
      />
      <input className={inputCls} type="number" value={qty} onChange={(e) => setQty(Number(e.target.value))} />
      <input className={inputCls} placeholder="Ghi chú" value={note} onChange={(e) => setNote(e.target.value)} />
      <Button onClick={() => { if (toastResult(repo.stock.move({ productId: product.id, type, qty, note }), 'Đã cập nhật tồn kho.')) onDone() }}>Ghi nhận</Button>
    </div>
  )
}
