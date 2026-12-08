import { Component, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ConfirmHost, ToastHost } from '@/components/feedback'
import { Button } from '@/components/ui'
import { Shell } from '@/components/layout/Shell'
import { useSession } from '@/hooks/useDemo'
import { CustomerDetailPage } from '@/modules/customers/CustomerDetailPage'
import { CustomersPage } from '@/modules/customers/CustomersPage'
import { DashboardPage } from '@/modules/dashboard/DashboardPage'
import { EmployeeDetailPage } from '@/modules/employees/EmployeeDetailPage'
import { EmployeesPage } from '@/modules/employees/EmployeesPage'
import { GuidePage } from '@/modules/guide/GuidePage'
import { IntegrationsPage } from '@/modules/integrations/IntegrationsPage'
import { InventoryPage } from '@/modules/inventory/InventoryPage'
import { LeadsPage } from '@/modules/leads/LeadsPage'
import { OrderDetailPage } from '@/modules/orders/OrderDetailPage'
import { OrdersPage } from '@/modules/orders/OrdersPage'
import { PaymentsPage } from '@/modules/payments/PaymentsPage'
import { ReceiptPage } from '@/modules/payments/ReceiptPage'
import { QuotationFormPage } from '@/modules/quotations/QuotationFormPage'
import { QuotationPrintPage } from '@/modules/quotations/QuotationPrintPage'
import { QuotationsPage } from '@/modules/quotations/QuotationsPage'
import { ReportsPage } from '@/modules/reports/ReportsPage'
import { SettingsPage } from '@/modules/settings/SettingsPage'
import { ShippingPage } from '@/modules/shipping/ShippingPage'
import { SurveysPage } from '@/modules/surveys/SurveysPage'
import { TasksPage } from '@/modules/tasks/TasksPage'
import { canModule, type ModuleId } from '@/services/permissions'
import { STORAGE_KEY } from '@/services/store'
import { ROUTER_BASENAME, appHomeHref } from '@/utils/base'

class Boundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null }
  static getDerivedStateFromError(error: Error) {
    return { error: error.message }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="mx-auto max-w-lg p-8">
        <h1 className="text-xl font-semibold">Ứng dụng gặp lỗi</h1>
        <p className="mt-2 text-sm text-muted">{this.state.error}</p>
        <Button
          className="mt-4"
          onClick={() => {
            localStorage.removeItem(STORAGE_KEY)
            location.href = appHomeHref()
          }}
        >
          Khôi phục dữ liệu demo
        </Button>
      </div>
    )
  }
}

function Guard({ module, children }: { module: ModuleId; children: ReactNode }) {
  const { role } = useSession()
  if (!canModule(role, module)) return <Navigate to="/" replace />
  return children
}

export function App() {
  return (
    <Boundary>
      <ConfirmHost>
        <BrowserRouter basename={ROUTER_BASENAME}>
          <Routes>
            <Route path="/quotations/:id/print" element={<QuotationPrintPage />} />
            <Route path="/receipts/:id" element={<ReceiptPage />} />
            <Route element={<Shell />}>
              <Route index element={<Guard module="dashboard"><DashboardPage /></Guard>} />
              <Route path="customers" element={<Guard module="customers"><CustomersPage /></Guard>} />
              <Route path="customers/:id" element={<Guard module="customers"><CustomerDetailPage /></Guard>} />
              <Route path="leads" element={<Guard module="leads"><LeadsPage /></Guard>} />
              <Route path="tasks" element={<Guard module="tasks"><TasksPage mine={false} /></Guard>} />
              <Route path="my-tasks" element={<Guard module="mytasks"><TasksPage mine /></Guard>} />
              <Route path="surveys" element={<Guard module="surveys"><SurveysPage /></Guard>} />
              <Route path="quotations" element={<Guard module="quotes"><QuotationsPage /></Guard>} />
              <Route path="quotations/new" element={<Guard module="quotes"><QuotationFormPage /></Guard>} />
              <Route path="quotations/:id" element={<Guard module="quotes"><QuotationFormPage /></Guard>} />
              <Route path="orders" element={<Guard module="orders"><OrdersPage /></Guard>} />
              <Route path="orders/:id" element={<Guard module="orders"><OrderDetailPage /></Guard>} />
              <Route path="inventory" element={<Guard module="inventory"><InventoryPage /></Guard>} />
              <Route path="shipping" element={<Guard module="shipping"><ShippingPage /></Guard>} />
              <Route path="payments" element={<Guard module="payments"><PaymentsPage /></Guard>} />
              <Route path="employees" element={<Guard module="employees"><EmployeesPage /></Guard>} />
              <Route path="employees/:id" element={<Guard module="employees"><EmployeeDetailPage /></Guard>} />
              <Route path="reports" element={<Guard module="reports"><ReportsPage /></Guard>} />
              <Route path="integrations" element={<Guard module="integrations"><IntegrationsPage /></Guard>} />
              <Route path="settings" element={<Guard module="settings"><SettingsPage /></Guard>} />
              <Route path="guide" element={<Guard module="guide"><GuidePage /></Guard>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
          <ToastHost />
        </BrowserRouter>
      </ConfirmHost>
    </Boundary>
  )
}
