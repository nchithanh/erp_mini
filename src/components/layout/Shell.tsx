import {
  BarChart3,
  Bell,
  CalendarRange,
  CheckSquare,
  Compass,
  FileText,
  LayoutDashboard,
  Menu,
  Package,
  Plug,
  Receipt,
  Ruler,
  Settings,
  ShoppingBag,
  Truck,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { FilterSelect } from '@/components/filters'
import { confirmDialog } from '@/components/feedback'
import { Button } from '@/components/ui'
import { FEATURED } from '@/data/catalog'
import { useSession } from '@/hooks/useDemo'
import { alerts, globalSearch } from '@/services/calc'
import { canModule, type ModuleId } from '@/services/permissions'
import { repo, resetDemo } from '@/services/store'
import { toastResult } from '@/services/toast'
import type { Role } from '@/types'
import { cn } from '@/utils/cn'
import { initials } from '@/utils/format'
import { ROLE_LABEL } from '@/utils/labels'

const NAV: { to: string; label: string; module: ModuleId; icon: typeof Users; end?: boolean }[] = [
  { to: '/', label: 'Tổng quan', module: 'dashboard', icon: LayoutDashboard, end: true },
  { to: '/customers', label: 'Khách hàng', module: 'customers', icon: Users },
  { to: '/leads', label: 'Pipeline', module: 'leads', icon: Compass },
  { to: '/tasks', label: 'Công việc', module: 'tasks', icon: CheckSquare },
  { to: '/my-tasks', label: 'Việc của tôi', module: 'mytasks', icon: CalendarRange },
  { to: '/surveys', label: 'Khảo sát', module: 'surveys', icon: Ruler },
  { to: '/quotations', label: 'Báo giá', module: 'quotes', icon: FileText },
  { to: '/orders', label: 'Đơn hàng', module: 'orders', icon: ShoppingBag },
  { to: '/inventory', label: 'Kho & sản phẩm', module: 'inventory', icon: Package },
  { to: '/shipping', label: 'Giao hàng & lắp đặt', module: 'shipping', icon: Truck },
  { to: '/payments', label: 'Thanh toán', module: 'payments', icon: Receipt },
  { to: '/employees', label: 'Nhân viên & KPI', module: 'employees', icon: UserRound },
  { to: '/reports', label: 'Báo cáo', module: 'reports', icon: BarChart3 },
  { to: '/integrations', label: 'Kênh bán', module: 'integrations', icon: Plug },
  { to: '/settings', label: 'Cấu hình', module: 'settings', icon: Settings },
  { to: '/guide', label: 'Hướng dẫn demo', module: 'guide', icon: Compass },
]

const QUICK = [
  { id: FEATURED.admin, label: 'Admin' },
  { id: FEATURED.anh, label: 'Quản lý' },
  { id: FEATURED.bao, label: 'Sale' },
  { id: FEATURED.ngoc, label: 'Kế toán' },
]

const ROLES: Role[] = ['Admin', 'Manager', 'SaleLeader', 'Sale', 'Accountant', 'Warehouse', 'Technician']

export function Shell() {
  const { state, me, role } = useSession()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [menu, setMenu] = useState<'none' | 'bell' | 'user'>('none')
  const location = useLocation()
  const navigate = useNavigate()
  const items = NAV.filter((item) => canModule(role, item.module))
  const found = useMemo(() => globalSearch(state, query), [state, query])
  const notice = useMemo(() => alerts(state), [state])
  const current = items.find((item) => (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)))

  useEffect(() => {
    document.title = current ? `${current.label} · Dolphin Curtain CRM` : 'Dolphin Curtain CRM'
    setOpen(false)
    setMenu('none')
    setQuery('')
  }, [location.pathname])

  const reset = async () => {
    const ok = await confirmDialog({
      title: 'Khôi phục dữ liệu demo?',
      body: 'Mọi khách, đơn và phiếu thu bạn vừa thêm sẽ trở về bộ dữ liệu mẫu ban đầu.',
      danger: true,
      confirmLabel: 'Khôi phục',
    })
    if (!ok) return
    resetDemo()
    toastResult({ ok: true }, 'Đã khôi phục dữ liệu demo.')
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className={cn('fixed inset-0 z-30 bg-black/30 lg:hidden', open ? 'block' : 'hidden')} onClick={() => setOpen(false)} />
      <aside className={cn('fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-line bg-white transition-transform lg:translate-x-0', open ? 'translate-x-0' : '-translate-x-full')}>
        <div className="flex items-center gap-3 border-b border-line px-4 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-lg font-semibold text-white">D</div>
          <div>
            <p className="text-sm font-semibold">Dolphin Curtain</p>
            <p className="text-xs text-muted">Rèm Cửa Minh Anh</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-auto p-3" aria-label="Điều hướng chính">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setOpen(false)}
              className={({ isActive }) => cn('flex items-center gap-2 rounded-xl px-3 py-2 text-sm', isActive ? 'bg-brand font-medium text-white' : 'text-ink hover:bg-brand-soft')}
            >
              <item.icon size={16} />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-white/95 px-4 py-3 backdrop-blur">
          <button type="button" className="rounded-xl p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Mở menu">
            <Menu size={18} />
          </button>
          <div className="relative min-w-0 flex-1">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm khách, số điện thoại, báo giá, đơn hàng"
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm outline-none focus:border-brand"
              aria-label="Tìm kiếm toàn hệ thống"
            />
            {query.trim().length >= 2 && (
              <div className="absolute top-11 z-20 w-full rounded-2xl border border-line bg-white p-2 shadow-lg">
                {found.length === 0 && <p className="px-2 py-3 text-sm text-muted">Không thấy kết quả.</p>}
                {found.map((item) => (
                  <button key={item.href + item.label} type="button" className="block w-full rounded-xl px-2 py-2 text-left hover:bg-brand-soft" onClick={() => navigate(item.href)}>
                    <span className="block text-sm font-medium">{item.label}</span>
                    <span className="text-xs text-muted">{item.hint}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="relative">
            <button type="button" className="relative rounded-xl p-2 hover:bg-brand-soft" aria-label="Thông báo" onClick={() => setMenu(menu === 'bell' ? 'none' : 'bell')}>
              <Bell size={18} />
              {notice.total > 0 && <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-red-500" />}
            </button>
            {menu === 'bell' && (
              <div className="absolute right-0 z-20 mt-2 w-80 rounded-2xl border border-line bg-white p-3 shadow-xl">
                <p className="mb-2 text-sm font-semibold">Cần xử lý</p>
                <NoticeRow label="Việc quá hạn" count={notice.overdue.length} onClick={() => navigate('/tasks')} />
                <NoticeRow label="Lead lâu chưa chăm" count={notice.stale.length} onClick={() => navigate('/leads')} />
                <NoticeRow label="Công nợ quá hạn" count={notice.debt.length} onClick={() => navigate('/payments')} />
                <NoticeRow label="Tồn kho thấp" count={notice.low.length} onClick={() => navigate('/inventory')} />
              </div>
            )}
          </div>
          <div className="relative">
            <button type="button" className="flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-brand-soft" onClick={() => setMenu(menu === 'user' ? 'none' : 'user')}>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand">{initials(me.name)}</span>
              <span className="hidden text-left sm:block">
                <span className="block text-sm font-medium">{me.name}</span>
                <span className="block text-xs text-muted">{ROLE_LABEL[role]}</span>
              </span>
            </button>
            {menu === 'user' && (
              <div className="absolute right-0 z-20 mt-2 w-72 rounded-2xl border border-line bg-white p-3 shadow-xl">
                <p className="px-1 text-xs font-medium text-muted">Tài khoản demo</p>
                {QUICK.map((account) => (
                  <button key={account.id} type="button" className="mt-1 block w-full rounded-xl px-2 py-1.5 text-left text-sm hover:bg-brand-soft" onClick={() => toastResult(repo.session.switchTo(account.id), `Đang xem với ${account.label}.`)}>
                    {account.label}
                  </button>
                ))}
                <label className="mt-3 block px-1 text-xs text-muted">
                  Xem thử vai trò
                  <FilterSelect
                    className="mt-1 w-full"
                    ariaLabel="Xem thử vai trò"
                    value={state.session.roleOverride || ''}
                    onChange={(value) => repo.session.previewRole((value || null) as Role | null)}
                    options={[
                      { value: '', label: 'Theo tài khoản' },
                      ...ROLES.map((item) => ({ value: item, label: ROLE_LABEL[item] })),
                    ]}
                  />
                </label>
                <p className="mt-2 px-1 text-xs text-muted">Phân quyền trên giao diện, không phải bảo mật máy chủ.</p>
                <Button variant="outline" className="mt-3 w-full" onClick={reset}>
                  Reset demo data
                </Button>
              </div>
            )}
          </div>
        </header>
        {state.session.roleOverride && (
          <p className="bg-amber-50 px-4 py-2 text-sm text-amber-900">Đang xem thử vai trò {ROLE_LABEL[role]}. Dữ liệu vẫn thuộc tài khoản {me.name}.</p>
        )}
        <main className="px-4 py-5 lg:px-6">
          <p className="mb-3 text-xs text-muted">{current?.label || 'Dolphin Curtain CRM'}</p>
          <Outlet />
        </main>
      </div>
      <button type="button" className="fixed top-3 left-3 z-40 hidden" aria-label="Đóng" onClick={() => setOpen(false)}>
        <X size={16} />
      </button>
    </div>
  )
}

function NoticeRow({ label, count, onClick }: { label: string; count: number; onClick: () => void }) {
  return (
    <button type="button" className="flex w-full items-center justify-between rounded-xl px-2 py-2 text-sm hover:bg-brand-soft" onClick={onClick}>
      <span>{label}</span>
      <span className="font-medium">{count}</span>
    </button>
  )
}
