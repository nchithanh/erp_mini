import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/ui'
import { FEATURED } from '@/data/catalog'
import { useDemo } from '@/hooks/useDemo'

export function GuidePage() {
  const state = useDemo()
  const haQuote = state.quotations.find((q) => q.customerId === FEATURED.ha && q.status === 'sent')
  const huyOrder = state.orders.find((o) => o.customerId === FEATURED.huy)
  const cards = [
    ['Tổng quan quản lý', 'KPI, doanh số và việc quá hạn.', '/'],
    ['Hồ sơ chị Hà', 'Đã gửi báo giá, khách chưa phản hồi.', `/customers/${FEATURED.ha}`],
    ['Pipeline', 'Kéo lead, xem Nam còn nhiều lead chưa gọi.', '/leads'],
    ['Việc của Trần Quốc Bảo', 'Đổi sang tài khoản Sale ở góc phải, rồi mở Việc của tôi.', '/my-tasks'],
    ['Lịch khảo sát Masteri', 'Chị Mai đang chờ đo.', '/surveys'],
    ['Báo giá chờ phản hồi', haQuote ? haQuote.code : 'Báo giá của chị Hà', haQuote ? `/quotations/${haQuote.id}` : '/quotations'],
    ['Đơn đang lắp', 'Văn phòng Công ty ABC.', `/orders/${state.orders.find((o) => o.customerId === FEATURED.abc)?.id || ''}`],
    ['Công nợ anh Huy', 'Đơn hoàn thành nhưng còn nợ.', huyOrder ? `/orders/${huyOrder.id}` : '/payments'],
    ['KPI sale', 'So sánh Bảo và Nam.', `/employees/${FEATURED.bao}`],
  ]
  return (
    <div>
      <PageHeader title="Hướng dẫn demo" desc="Dùng các lối tắt này khi trình diễn cho khách. Đổi tài khoản Admin, Quản lý, Sale hoặc Kế toán ở menu góc phải. Nút Reset demo data trả dữ liệu về bộ mẫu." />
      <div className="grid gap-3 md:grid-cols-2">
        {cards.map(([title, desc, href]) => (
          <Link key={title} to={href} className="rounded-2xl border border-line bg-white p-4 hover:border-brand">
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-muted">{desc}</p>
          </Link>
        ))}
      </div>
      <section className="mt-4 rounded-2xl border border-line bg-white p-4 text-sm">
        <h2 className="font-semibold">Tài khoản gợi ý</h2>
        <ul className="mt-2 space-y-1">
          <li>Phan Thanh Tùng — Admin, thấy mọi module.</li>
          <li>Nguyễn Minh Anh — Quản lý.</li>
          <li>Trần Quốc Bảo — Sale chốt tốt. Phạm Minh Tuấn giữ vai trò Sale; có thể đổi anh ấy thành trưởng nhóm trong Cấu hình.</li>
          <li>Lê Hoàng Nam — nhiều lead chưa chăm.</li>
          <li>Võ Thị Ngọc — Kế toán, ghi nhận thu tiền.</li>
          <li>Trần Văn Hùng — kho. Nguyễn Văn Phúc — kỹ thuật, lịch khảo sát và lắp đặt.</li>
        </ul>
      </section>
    </div>
  )
}
