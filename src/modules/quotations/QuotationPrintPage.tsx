import { Link, useParams } from 'react-router-dom'
import { Button } from '@/components/ui'
import { useDemo } from '@/hooks/useDemo'
import { computeTotals } from '@/services/calc'
import { fmtDate, vnd } from '@/utils/format'

export function QuotationPrintPage() {
  const { id = '' } = useParams()
  const state = useDemo()
  const quote = state.quotations.find((q) => q.id === id)
  if (!quote) return <p className="p-8">Không thấy báo giá.</p>
  const customer = state.customers.find((c) => c.id === quote.customerId)
  const sale = state.employees.find((e) => e.id === quote.saleId)
  const totals = computeTotals(quote.lines, quote.fees, quote.discountPct)
  return (
    <div className="mx-auto max-w-4xl bg-white p-8 text-sm text-ink">
      <div className="no-print mb-4 flex gap-2">
        <Button onClick={() => window.print()}>In / Lưu PDF</Button>
        <Link to={`/quotations/${quote.id}`} className="rounded-xl border border-line px-3 py-2">Quay lại</Link>
      </div>
      <header className="flex items-start justify-between border-b border-line pb-4">
        <div>
          <p className="text-lg font-semibold">{state.company.name}</p>
          <p>{state.company.address}</p>
          <p>{state.company.phone} · {state.company.email}</p>
          <p>MST {state.company.taxCode}</p>
        </div>
        <div className="text-right">
          <h1 className="text-2xl font-semibold">BÁO GIÁ</h1>
          <p>{quote.code} · phiên bản {quote.version}</p>
          <p>Ngày {fmtDate(quote.createdAt)}</p>
          <p>Hiệu lực đến {fmtDate(quote.expiresAt)}</p>
        </div>
      </header>
      <section className="mt-4 grid grid-cols-2 gap-4">
        <p><span className="text-muted">Khách hàng: </span>{customer?.name}<br />{customer?.phone}<br />{customer?.address}</p>
        <p><span className="text-muted">Công trình: </span>{quote.projectName}<br /><span className="text-muted">Kinh doanh: </span>{sale?.name}</p>
      </section>
      <table className="mt-4 w-full border-collapse">
        <thead>
          <tr className="border-y border-line text-left">
            <th className="py-2">Hạng mục</th>
            <th>KT (cm)</th>
            <th>SL</th>
            <th>Đơn giá</th>
            <th className="text-right">Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          {quote.lines.map((line) => (
            <tr key={line.id} className="border-b border-line">
              <td className="py-2">{line.name}<br /><span className="text-xs text-muted">{line.fabric} · {line.color}</span></td>
              <td>{line.widthCm} × {line.heightCm}</td>
              <td>{line.qty} {line.unit}</td>
              <td>{vnd(line.unitPrice)}</td>
              <td className="text-right">{vnd(line.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 ml-auto w-72">
        <p className="flex justify-between"><span>Tiền hàng</span><span>{vnd(totals.goods)}</span></p>
        <p className="flex justify-between"><span>Chiết khấu {quote.discountPct}%</span><span>{vnd(totals.discount)}</span></p>
        {quote.fees.filter((f) => f.amount > 0).map((fee) => <p key={fee.key} className="flex justify-between"><span>{fee.label}</span><span>{vnd(fee.amount)}</span></p>)}
        <p className="mt-2 flex justify-between text-base font-semibold"><span>Tổng thanh toán</span><span>{vnd(totals.total)}</span></p>
      </div>
      {quote.notes && <p className="mt-4">Ghi chú: {quote.notes}</p>}
      <div className="mt-10 grid grid-cols-2 text-center">
        <p>Khách hàng<br />{customer?.name}</p>
        <p>Người lập<br />{sale?.name}</p>
      </div>
      <p className="mt-8 text-xs text-muted">Báo giá này chưa phải hóa đơn và chưa ghi nhận doanh thu. Chọn “Lưu dưới dạng PDF” trong hộp thoại in của trình duyệt.</p>
    </div>
  )
}
