import { useState } from 'react'
import { Badge, Button, inputCls, PageHeader } from '@/components/ui'
import { useSession } from '@/hooks/useDemo'
import { getChannelAdapter } from '@/services/adapters/integration'
import { repo } from '@/services/store'
import { toastResult } from '@/services/toast'
import type { IntegrationConfig } from '@/types'
import { fmtDateTime } from '@/utils/format'

const STATUS_LABEL = { demo: 'Demo', disconnected: 'Chưa kết nối', pending_config: 'Đang chờ cấu hình' }

export function IntegrationsPage() {
  const { state, allow } = useSession()
  const [current, setCurrent] = useState(state.integrations[0]?.id || '')
  const row = state.integrations.find((item) => item.id === current) || state.integrations[0]
  return (
    <div>
      <PageHeader title="Kênh bán hàng" desc="Màn hình cấu hình để backend nối sau. Demo không gọi OAuth, không gọi API bên thứ ba và không báo đã kết nối thành công." />
      <div className="grid gap-3 md:grid-cols-3">
        {state.integrations.map((item) => {
          const adapter = getChannelAdapter(item.channel)
          return (
            <button key={item.id} type="button" onClick={() => setCurrent(item.id)} className={`rounded-2xl border bg-white p-4 text-left ${item.id === row?.id ? 'border-brand' : 'border-line'}`}>
              <p className="font-semibold">{item.channel}</p>
              <Badge tone={item.status === 'demo' ? 'brand' : item.status === 'pending_config' ? 'amber' : 'gray'}>{STATUS_LABEL[adapter.getStatus(item)]}</Badge>
              <p className="mt-2 text-xs text-muted">{adapter.describe()}</p>
            </button>
          )
        })}
      </div>
      {row && <Config key={row.id} row={row} canSave={allow('integration.write')} />}
    </div>
  )
}

function Config({ row, canSave }: { row: IntegrationConfig; canSave: boolean }) {
  const [apiKey, setApiKey] = useState(row.apiKey)
  const [webhook, setWebhook] = useState(row.webhook)
  const [note, setNote] = useState(row.note)
  const [fieldMap, setFieldMap] = useState(row.fieldMap)
  return (
    <section className="mt-4 rounded-2xl border border-line bg-white p-4">
      <h2 className="font-semibold">{row.channel}</h2>
      <p className="mt-1 text-sm text-muted">{getChannelAdapter(row.channel).describe()}</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <label className="text-sm">API key (placeholder)
          <input className={inputCls} value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="Chưa dùng để gọi API" />
        </label>
        <label className="text-sm">Webhook (placeholder)
          <input className={inputCls} value={webhook} onChange={(e) => setWebhook(e.target.value)} />
        </label>
        <label className="text-sm md:col-span-2">Ghi chú
          <textarea className={inputCls} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>
      <h3 className="mt-4 font-medium">Mapping trường</h3>
      {fieldMap.map((field, index) => (
        <div key={index} className="mt-2 grid gap-2 sm:grid-cols-2">
          <input className={inputCls} value={field.source} onChange={(e) => setFieldMap(fieldMap.map((item, i) => i === index ? { ...item, source: e.target.value } : item))} />
          <input className={inputCls} value={field.target} onChange={(e) => setFieldMap(fieldMap.map((item, i) => i === index ? { ...item, target: e.target.value } : item))} />
        </div>
      ))}
      <Button variant="outline" className="mt-2" onClick={() => setFieldMap([...fieldMap, { source: '', target: '' }])}>Thêm dòng map</Button>
      {canSave && <Button className="mt-4" onClick={() => toastResult(repo.settings.saveIntegration(row.id, { apiKey, webhook, note, fieldMap }), 'Đã lưu cấu hình trên trình duyệt. Kênh chưa kết nối.')}>Lưu cấu hình demo</Button>}
      <h3 className="mt-6 font-medium">Nhật ký</h3>
      <ul className="mt-2 space-y-2 text-sm">
        {row.logs.length === 0 && <li className="text-muted">Chưa có bản ghi.</li>}
        {row.logs.map((log, index) => <li key={index}>{fmtDateTime(log.at)} · {log.message}</li>)}
      </ul>
    </section>
  )
}
