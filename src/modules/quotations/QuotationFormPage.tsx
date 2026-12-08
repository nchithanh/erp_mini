import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { FilterCombobox, FilterSelect } from '@/components/filters'
import { Badge, Button, Field, inputCls, PageHeader } from '@/components/ui'
import { useSession } from '@/hooks/useDemo'
import { computeLine, computeTotals, emptyFees } from '@/services/calc'
import { quoteSchema, type QuoteFormValues } from '@/services/schemas'
import { repo } from '@/services/store'
import { toastResult } from '@/services/toast'
import type { QuoteStatus } from '@/types'
import { ymd, vnd } from '@/utils/format'
import { QUOTE_STATUS } from '@/utils/labels'

export function QuotationFormPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { state, me, allow } = useSession()
  const quote = id ? state.quotations.find((q) => q.id === id) : undefined
  const starter = state.products.find((p) => p.unit === 'm2' && p.status === 'active') || state.products[0]
  const form = useForm<QuoteFormValues>({
    resolver: zodResolver(quoteSchema),
    defaultValues: blank(params.get('customer') || state.customers[0]?.id || '', me.id, starter),
  })
  const lines = useFieldArray({ control: form.control, name: 'lines' })
  const fees = useFieldArray({ control: form.control, name: 'fees' })

  useEffect(() => {
    if (!quote) return
    form.reset({
      customerId: quote.customerId,
      projectName: quote.projectName,
      saleId: quote.saleId,
      expiresAt: ymd(quote.expiresAt),
      discountPct: quote.discountPct,
      notes: quote.notes,
      surveyId: quote.surveyId || '',
      lines: quote.lines.map((line) => ({
        productId: line.productId,
        widthCm: line.widthCm,
        heightCm: line.heightCm,
        qty: line.qty,
        unitPrice: line.unitPrice,
        discountPct: line.discountPct,
        fabric: line.fabric,
        color: line.color,
      })),
      fees: quote.fees,
    })
  }, [quote?.id])

  const watched = form.watch()
  const previewLines = watched.lines.map((line) => {
    const product = state.products.find((p) => p.id === line.productId)
    if (!product) return null
    return computeLine({ product, ...line, id: 'preview' })
  }).filter((line) => line !== null)
  const totals = computeTotals(previewLines, watched.fees || [], Number(watched.discountPct) || 0)
  const versions = quote ? state.quotations.filter((q) => q.groupId === quote.groupId) : []

  const submit = form.handleSubmit((values) => {
    const res = repo.quotations.save({
      id: quote?.id,
      ...values,
      surveyId: values.surveyId || null,
      expiresAt: values.expiresAt,
    })
    if (!res.ok) {
      toastResult(res, '')
      return
    }
    toastResult(res, quote ? 'Đã lưu báo giá.' : 'Đã tạo báo giá nháp.')
    if (!quote) navigate(`/quotations/${res.data}`)
  })

  const setStatus = (status: QuoteStatus) => {
    if (!quote) return
    toastResult(repo.quotations.setStatus(quote.id, status), 'Đã đổi trạng thái báo giá.')
  }

  return (
    <form onSubmit={submit}>
      <PageHeader
        title={quote ? quote.code : 'Báo giá mới'}
        desc={quote ? `${quote.projectName} · phiên bản ${quote.version}` : 'Bản nháp chưa tính doanh thu.'}
        actions={
          <>
            {quote && <Badge>{QUOTE_STATUS[quote.status]}</Badge>}
            {quote && <Link className="rounded-xl border border-line bg-white px-3 py-2 text-sm" to={`/quotations/${quote.id}/print`}>In / Lưu PDF</Link>}
            {quote && allow('quote.write') && <Button variant="outline" onClick={() => { const res = repo.quotations.duplicate(quote.id); if (res.ok) navigate(`/quotations/${res.data}`) }}>Nhân bản</Button>}
            {quote && allow('order.write') && <Button variant="outline" onClick={() => { const res = repo.quotations.convert(quote.id); if (res.ok) { toastResult(res, 'Đã tạo đơn hàng.'); navigate(`/orders/${res.data}`) } else toastResult(res, '') }}>Chuyển thành đơn</Button>}
            {allow('quote.write') && <Button type="submit">Lưu</Button>}
          </>
        }
      />
      {quote && (
        <div className="mb-3 flex flex-wrap gap-2">
          {(['draft', 'sent', 'negotiating', 'approved', 'rejected', 'expired'] as QuoteStatus[]).map((status) => (
            <Button key={status} variant={quote.status === status ? 'primary' : 'outline'} onClick={() => setStatus(status)}>{QUOTE_STATUS[status]}</Button>
          ))}
        </div>
      )}
      {versions.length > 1 && (
        <p className="mb-3 text-sm text-muted">
          Phiên bản: {versions.map((v) => <Link key={v.id} className="mr-2 text-brand" to={`/quotations/${v.id}`}>{v.code} v{v.version}</Link>)}
        </p>
      )}
      <div className="grid gap-3 rounded-2xl border border-line bg-white p-4 md:grid-cols-2">
        <Field label="Khách hàng" error={form.formState.errors.customerId?.message}>
          <FilterCombobox
            className="w-full"
            ariaLabel="Khách hàng"
            value={watched.customerId}
            onChange={(value) => form.setValue('customerId', value)}
            placeholder="Chọn khách"
            searchPlaceholder="Tìm khách…"
            options={state.customers.map((c) => ({ value: c.id, label: `${c.name} · ${c.phone}` }))}
          />
        </Field>
        <Field label="Công trình" error={form.formState.errors.projectName?.message}><input className={inputCls} {...form.register('projectName')} /></Field>
        <Field label="Sale">
          <FilterCombobox
            className="w-full"
            ariaLabel="Sale"
            value={watched.saleId}
            onChange={(value) => form.setValue('saleId', value)}
            searchPlaceholder="Tìm sale…"
            options={state.employees.filter((e) => e.role === 'Sale' || e.role === 'SaleLeader' || e.role === 'Manager').map((e) => ({ value: e.id, label: e.name }))}
          />
        </Field>
        <Field label="Hết hạn" error={form.formState.errors.expiresAt?.message}><input type="date" className={inputCls} {...form.register('expiresAt')} /></Field>
        <Field label="Khảo sát liên quan">
          <FilterSelect
            className="w-full"
            ariaLabel="Khảo sát liên quan"
            value={watched.surveyId || ''}
            onChange={(value) => form.setValue('surveyId', value)}
            placeholder="Không gắn"
            options={[
              { value: '', label: 'Không gắn' },
              ...state.surveys.filter((s) => s.customerId === watched.customerId).map((s) => ({ value: s.id, label: `${s.code} · ${s.projectName}` })),
            ]}
          />
        </Field>
        <Field label="Chiết khấu % trên tiền hàng"><input type="number" className={inputCls} {...form.register('discountPct', { valueAsNumber: true })} /></Field>
        <div className="md:col-span-2"><Field label="Ghi chú"><textarea className={inputCls} rows={2} {...form.register('notes')} /></Field></div>
      </div>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="min-w-[960px] w-full text-sm">
          <thead className="bg-brand-soft text-left">
            <tr>
              {['Sản phẩm', 'Vải / màu', 'Rộng cm', 'Cao cm', 'SL', 'Đơn giá', 'CK %', 'Thành tiền', ''].map((h) => <th key={h} className="px-2 py-2 font-medium">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {lines.fields.map((field, index) => {
              const line = watched.lines[index]
              const product = state.products.find((p) => p.id === line?.productId)
              const amount = product && line ? computeLine({ product, ...line, id: 'row' }).amount : 0
              return (
                <tr key={field.id} className="border-t border-line">
                  <td className="px-2 py-2">
                    <FilterCombobox
                      className="w-full min-w-[12rem]"
                      ariaLabel={`Sản phẩm dòng ${index + 1}`}
                      value={line?.productId || ''}
                      onChange={(value) => {
                        const next = state.products.find((p) => p.id === value)
                        form.setValue(`lines.${index}.productId`, value)
                        if (!next) return
                        form.setValue(`lines.${index}.unitPrice`, next.price)
                        form.setValue(`lines.${index}.fabric`, next.fabric)
                        form.setValue(`lines.${index}.color`, next.color)
                      }}
                      searchPlaceholder="Tìm sản phẩm…"
                      options={state.products.filter((p) => p.status === 'active').map((p) => ({ value: p.id, label: p.name }))}
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input className={inputCls} {...form.register(`lines.${index}.fabric`)} />
                    <input className={`${inputCls} mt-1`} {...form.register(`lines.${index}.color`)} />
                  </td>
                  <td className="px-2 py-2"><input type="number" className={inputCls} {...form.register(`lines.${index}.widthCm`, { valueAsNumber: true })} /></td>
                  <td className="px-2 py-2"><input type="number" className={inputCls} {...form.register(`lines.${index}.heightCm`, { valueAsNumber: true })} /></td>
                  <td className="px-2 py-2"><input type="number" className={inputCls} {...form.register(`lines.${index}.qty`, { valueAsNumber: true })} /></td>
                  <td className="px-2 py-2"><input type="number" className={inputCls} {...form.register(`lines.${index}.unitPrice`, { valueAsNumber: true })} /></td>
                  <td className="px-2 py-2"><input type="number" className={inputCls} {...form.register(`lines.${index}.discountPct`, { valueAsNumber: true })} /></td>
                  <td className="px-2 py-2 whitespace-nowrap">{vnd(amount)}</td>
                  <td className="px-2 py-2"><button type="button" className="text-red-600" onClick={() => lines.remove(index)}>Xóa</button></td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {form.formState.errors.lines?.message && <p className="px-3 py-2 text-xs text-red-600">{form.formState.errors.lines.message}</p>}
        <div className="p-3">
          <Button variant="outline" onClick={() => {
            const product = state.products.find((p) => p.status === 'active' && p.unit === 'm2') || state.products[0]
            lines.append({ productId: product.id, widthCm: 200, heightCm: product.unit === 'm2' ? 240 : 0, qty: 1, unitPrice: product.price, discountPct: 0, fabric: product.fabric, color: product.color })
          }}>Thêm dòng</Button>
        </div>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-line bg-white p-4">
          <h2 className="mb-2 font-semibold">Chi phí phát sinh</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {fees.fields.map((fee, index) => (
              <label key={fee.id} className="text-sm">{fee.label}
                <input type="number" className={inputCls} {...form.register(`fees.${index}.amount`, { valueAsNumber: true })} />
              </label>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4 text-sm">
          <h2 className="mb-2 font-semibold">Tạm tính</h2>
          <Row label="Tiền hàng" value={vnd(totals.goods)} />
          <Row label="Chiết khấu" value={vnd(totals.discount)} />
          <Row label="Phí phát sinh" value={vnd(totals.fees)} />
          <Row label="Tổng thanh toán" value={vnd(totals.total)} />
          <p className="mt-2 text-xs text-muted">Rèm tính theo m² = rộng × cao × số lượng. Thanh ray tính theo mét dài.</p>
        </div>
      </div>
    </form>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return <p className="flex justify-between border-b border-line py-1"><span>{label}</span><span className="font-medium">{value}</span></p>
}

function blank(customerId: string, saleId: string, product?: { id: string; price: number; fabric: string; color: string; unit: string }): QuoteFormValues {
  const later = new Date()
  later.setDate(later.getDate() + 15)
  return {
    customerId,
    projectName: '',
    saleId,
    expiresAt: ymd(later),
    discountPct: 0,
    notes: '',
    surveyId: '',
    lines: [{
      productId: product?.id || '',
      widthCm: 200,
      heightCm: product?.unit === 'mét' ? 0 : 240,
      qty: 1,
      unitPrice: product?.price || 0,
      discountPct: 0,
      fabric: product?.fabric || '',
      color: product?.color || '',
    }],
    fees: emptyFees(),
  }
}
