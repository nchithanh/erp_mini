import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router-dom'
import { confirmDialog } from '@/components/feedback'
import { FilterCombobox, FilterSelect } from '@/components/filters'
import { Badge, Button, DataTable, Field, inputCls, Modal, PageHeader, Tabs } from '@/components/ui'
import { useSession } from '@/hooks/useDemo'
import { taskSchema, type TaskFormValues } from '@/services/schemas'
import { repo } from '@/services/store'
import { toastResult } from '@/services/toast'
import type { Task, TaskStatus } from '@/types'
import { fmtDate, todayYmd, ymd } from '@/utils/format'
import { PRIORITY, TASK_STATUS, TASK_TYPE, toneFor } from '@/utils/labels'

export function TasksPage({ mine }: { mine: boolean }) {
  const { state, me, allow, saleScope } = useSession()
  const [params] = useSearchParams()
  const [view, setView] = useState('list')
  const [sale, setSale] = useState('all')
  const [status, setStatus] = useState('all')
  const assignee = mine ? me.id : saleScope || sale
  const [open, setOpen] = useState(Boolean(params.get('customer')))
  const [edit, setEdit] = useState<Task | null>(null)
  const [done, setDone] = useState<{ id: string; result: string } | null>(null)
  const [cursor, setCursor] = useState(() => new Date())

  const rows = useMemo(() => state.tasks.filter((t) => {
    if (mine && !t.assigneeIds.includes(me.id)) return false
    if (!mine && assignee !== 'all' && !t.assigneeIds.includes(assignee)) return false
    if (status !== 'all' && t.status !== status) return false
    return true
  }), [state.tasks, mine, me.id, assignee, status])

  const overdue = rows.filter((t) => t.status !== 'done' && t.status !== 'cancelled' && ymd(t.deadline) < todayYmd()).length
  const rateBase = rows.filter((t) => t.status !== 'cancelled')
  const rate = rateBase.length ? Math.round((rateBase.filter((t) => t.status === 'done').length / rateBase.length) * 100) : 0

  return (
    <div>
      <PageHeader
        title={mine ? 'Việc của tôi' : 'Công việc'}
        desc={`${overdue} việc quá hạn trong bộ lọc này. Tỷ lệ hoàn thành ${rate}%.`}
        actions={allow('task.write') ? <Button onClick={() => { setEdit(null); setOpen(true) }}>Giao việc</Button> : undefined}
      />
      <div className="mb-3 flex flex-wrap gap-2">
        <Tabs value={view} onChange={setView} items={[{ id: 'list', label: 'Danh sách' }, { id: 'kanban', label: 'Kanban' }, { id: 'calendar', label: 'Lịch' }]} />
        {!mine && (
          <FilterSelect
            ariaLabel="Lọc người làm"
            value={assignee}
            disabled={!!saleScope}
            onChange={setSale}
            options={[
              { value: 'all', label: 'Mọi người' },
              ...state.employees.filter((e) => e.status === 'active').map((e) => ({ value: e.id, label: e.name })),
            ]}
          />
        )}
        <FilterSelect
          ariaLabel="Lọc trạng thái việc"
          value={status}
          onChange={setStatus}
          options={[{ value: 'all', label: 'Mọi trạng thái' }, ...Object.entries(TASK_STATUS).map(([id, label]) => ({ value: id, label }))]}
        />
      </div>
      {view === 'list' && (
        <DataTable
          rows={rows}
          resetKey={`${assignee}|${status}|${mine}`}
          rowKey={(t) => t.id}
          cols={[
            { key: 'code', header: 'Mã', sort: (t) => t.code, render: (t) => t.code },
            { key: 'title', header: 'Việc', sort: (t) => t.title, render: (t) => <span className={ymd(t.deadline) < todayYmd() && t.status !== 'done' ? 'text-red-700' : ''}>{t.title}</span> },
            { key: 'type', header: 'Loại', render: (t) => TASK_TYPE[t.type] },
            { key: 'who', header: 'Người làm', render: (t) => t.assigneeIds.map((id) => state.employees.find((e) => e.id === id)?.name).filter(Boolean).join(', ') },
            { key: 'deadline', header: 'Hạn', sort: (t) => t.deadline, render: (t) => fmtDate(t.deadline) },
            { key: 'priority', header: 'Ưu tiên', render: (t) => <Badge tone={toneFor(t.priority)}>{PRIORITY[t.priority]}</Badge> },
            { key: 'status', header: 'Trạng thái', render: (t) => <Badge tone={toneFor(t.status)}>{TASK_STATUS[t.status]}</Badge> },
            {
              key: 'act',
              header: '',
              render: (t) => allow('task.write') ? (
                <span className="flex gap-2">
                  {t.status !== 'done' && <button type="button" className="text-brand" onClick={() => setDone({ id: t.id, result: '' })}>Xong</button>}
                  <button type="button" className="text-brand" onClick={() => { setEdit(t); setOpen(true) }}>Sửa</button>
                  <button type="button" className="text-red-600" onClick={async () => { if (await confirmDialog({ title: 'Xóa công việc?', body: t.title, danger: true, confirmLabel: 'Xóa' })) toastResult(repo.tasks.remove(t.id), 'Đã xóa việc.') }}>Xóa</button>
                </span>
              ) : null,
            },
          ]}
        />
      )}
      {view === 'kanban' && (
        <div className="grid gap-3 md:grid-cols-3">
          {(['todo', 'doing', 'done'] as TaskStatus[]).map((col) => (
            <div key={col} className="rounded-2xl bg-brand-soft/70 p-2" onDragOver={(e) => e.preventDefault()} onDrop={(e) => {
              const id = e.dataTransfer.getData('text/plain')
              if (!id) return
              if (col === 'done') setDone({ id, result: '' })
              else toastResult(repo.tasks.setStatus(id, col), 'Đã chuyển trạng thái.')
            }}>
              <p className="mb-2 text-sm font-semibold">{TASK_STATUS[col]}</p>
              {rows.filter((t) => t.status === col).map((t) => (
                <article key={t.id} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)} className="mb-2 cursor-grab rounded-xl bg-white p-3 text-sm">
                  <p className="font-medium">{t.title}</p>
                  <p className="text-xs text-muted">{fmtDate(t.deadline)} · {PRIORITY[t.priority]}</p>
                </article>
              ))}
            </div>
          ))}
        </div>
      )}
      {view === 'calendar' && <TaskCalendar tasks={rows} cursor={cursor} onCursor={setCursor} />}
      <Modal open={open} title={edit ? 'Sửa công việc' : 'Giao việc'} onClose={() => setOpen(false)} wide>
        <TaskForm task={edit} presetCustomer={params.get('customer')} onDone={() => setOpen(false)} />
      </Modal>
      <Modal open={!!done} title="Kết quả xử lý" onClose={() => setDone(null)}>
        <textarea className={inputCls} rows={3} value={done?.result || ''} onChange={(e) => setDone(done ? { ...done, result: e.target.value } : done)} />
        <Button className="mt-3" onClick={() => { if (done && toastResult(repo.tasks.setStatus(done.id, 'done', done.result), 'Đã hoàn thành công việc.')) setDone(null) }}>Lưu</Button>
      </Modal>
    </div>
  )
}

function TaskForm({ task, presetCustomer, onDone }: { task: Task | null; presetCustomer: string | null; onDone: () => void }) {
  const { state, me } = useSession()
  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: task ? {
      title: task.title,
      description: task.description,
      type: task.type,
      assigneeIds: task.assigneeIds,
      customerId: task.customerId || '',
      startDate: ymd(task.startDate),
      deadline: ymd(task.deadline),
      priority: task.priority,
      repeat: task.repeat,
    } : {
      title: '',
      description: '',
      type: 'call',
      assigneeIds: [me.id],
      customerId: presetCustomer || '',
      startDate: todayYmd(),
      deadline: todayYmd(),
      priority: 'medium',
      repeat: 'none',
    },
  })
  const assignees = form.watch('assigneeIds')
  const submit = form.handleSubmit((values) => {
    const res = repo.tasks.save({
      id: task?.id,
      ...values,
      customerId: values.customerId || null,
      startDate: values.startDate,
      deadline: values.deadline,
    })
    if (toastResult(res, task ? 'Đã cập nhật việc.' : 'Đã giao việc.')) onDone()
  })
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={submit}>
      <div className="sm:col-span-2"><Field label="Tiêu đề" error={form.formState.errors.title?.message}><input className={inputCls} {...form.register('title')} /></Field></div>
      <Field label="Loại">
        <FilterSelect
          className="w-full"
          ariaLabel="Loại công việc"
          value={form.watch('type')}
          onChange={(value) => form.setValue('type', value as TaskFormValues['type'])}
          options={Object.entries(TASK_TYPE).map(([id, label]) => ({ value: id, label }))}
        />
      </Field>
      <Field label="Ưu tiên">
        <FilterSelect
          className="w-full"
          ariaLabel="Ưu tiên"
          value={form.watch('priority')}
          onChange={(value) => form.setValue('priority', value as TaskFormValues['priority'])}
          options={Object.entries(PRIORITY).map(([id, label]) => ({ value: id, label }))}
        />
      </Field>
      <Field label="Bắt đầu" error={form.formState.errors.startDate?.message}><input type="date" className={inputCls} {...form.register('startDate')} /></Field>
      <Field label="Hạn" error={form.formState.errors.deadline?.message}><input type="date" className={inputCls} {...form.register('deadline')} /></Field>
      <Field label="Lặp lại">
        <FilterSelect
          className="w-full"
          ariaLabel="Lặp lại"
          value={form.watch('repeat')}
          onChange={(value) => form.setValue('repeat', value as TaskFormValues['repeat'])}
          options={[
            { value: 'none', label: 'Không lặp' },
            { value: 'daily', label: 'Hằng ngày' },
            { value: 'weekly', label: 'Hằng tuần' },
            { value: 'monthly', label: 'Hằng tháng' },
          ]}
        />
      </Field>
      <Field label="Khách hàng">
        <FilterCombobox
          className="w-full"
          ariaLabel="Khách hàng"
          value={form.watch('customerId') || ''}
          onChange={(value) => form.setValue('customerId', value)}
          placeholder="Không gắn khách"
          searchPlaceholder="Tìm khách…"
          options={[
            { value: '', label: 'Không gắn khách' },
            ...state.customers.map((c) => ({ value: c.id, label: `${c.name} · ${c.phone}` })),
          ]}
        />
      </Field>
      <div className="sm:col-span-2">
        <p className="mb-1 text-sm font-medium">Người thực hiện</p>
        {form.formState.errors.assigneeIds && <p className="text-xs text-red-600">{form.formState.errors.assigneeIds.message}</p>}
        <div className="flex flex-wrap gap-2">
          {state.employees.filter((e) => e.status === 'active').map((e) => (
            <button key={e.id} type="button" className={`rounded-full px-3 py-1 text-xs ${assignees.includes(e.id) ? 'bg-brand text-white' : 'bg-brand-soft'}`} onClick={() => form.setValue('assigneeIds', assignees.includes(e.id) ? assignees.filter((id) => id !== e.id) : [...assignees, e.id])}>
              {e.name}
            </button>
          ))}
        </div>
      </div>
      <div className="sm:col-span-2"><Field label="Mô tả"><textarea className={inputCls} rows={3} {...form.register('description')} /></Field></div>
      <div className="sm:col-span-2 flex justify-end"><Button type="submit">Lưu</Button></div>
    </form>
  )
}

function TaskCalendar({ tasks, cursor, onCursor }: { tasks: Task[]; cursor: Date; onCursor: (d: Date) => void }) {
  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const first = new Date(year, month, 1)
  const start = (first.getDay() + 6) % 7
  const days = new Date(year, month + 1, 0).getDate()
  const cells = [...Array(start).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  return (
    <div className="rounded-2xl border border-line bg-white p-3">
      <div className="mb-3 flex items-center justify-between">
        <Button variant="outline" onClick={() => onCursor(new Date(year, month - 1, 1))}>Tháng trước</Button>
        <p className="font-medium">Tháng {month + 1}/{year}</p>
        <Button variant="outline" onClick={() => onCursor(new Date(year, month + 1, 1))}>Tháng sau</Button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted">
        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => <div key={d}>{d}</div>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          const key = day ? ymd(new Date(year, month, day)) : `e-${i}`
          const list = day ? tasks.filter((t) => ymd(t.deadline) === key) : []
          return (
            <div key={key} className="min-h-20 rounded-xl bg-canvas p-1 text-xs">
              {day && <p className="font-medium">{day}</p>}
              {list.slice(0, 3).map((t) => <p key={t.id} className="truncate">{t.title}</p>)}
            </div>
          )
        })}
      </div>
    </div>
  )
}
