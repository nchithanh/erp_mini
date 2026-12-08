import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FilterCombobox, FilterSelect } from '@/components/filters'
import { Button, inputCls, Modal, PageHeader, Tabs } from '@/components/ui'
import { useSession } from '@/hooks/useDemo'
import { repo } from '@/services/store'
import { toastResult } from '@/services/toast'
import type { BuildingType, Survey, SurveyArea, SurveyStatus } from '@/types'
import { fmtDateTime, ymd } from '@/utils/format'
import { BUILDING, SURVEY_STATUS } from '@/utils/labels'

const emptyArea = (): SurveyArea => ({
  id: `ar-${Date.now()}`,
  room: 'Phòng khách',
  curtainType: 'Rèm vải',
  widthCm: 200,
  heightCm: 250,
  qty: 1,
  fabric: 'Blackout',
  color: 'Kem',
  accessory: 'Tay kéo',
  note: '',
})

export function SurveysPage() {
  const { state, allow, me, saleScope } = useSession()
  const [view, setView] = useState('calendar')
  const [cursor, setCursor] = useState(() => new Date())
  const [edit, setEdit] = useState<Survey | null>(null)
  const [creating, setCreating] = useState(false)
  const rows = useMemo(
    () => [...state.surveys].filter((s) => !saleScope || s.saleId === saleScope).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
    [state.surveys, saleScope],
  )

  return (
    <div>
      <PageHeader title="Lịch khảo sát" desc="Đo rèm theo từng khu vực của công trình. Ảnh đính kèm trong demo là ảnh mẫu." actions={allow('survey.write') ? <Button onClick={() => { setEdit(null); setCreating(true) }}>Tạo lịch</Button> : undefined} />
      <Tabs value={view} onChange={setView} items={[{ id: 'calendar', label: 'Lịch' }, { id: 'list', label: 'Danh sách' }]} />
      {view === 'list' && (
        <ul className="mt-4 space-y-2">
          {rows.map((s) => {
            const customer = state.customers.find((c) => c.id === s.customerId)
            return (
              <li key={s.id}>
                <button type="button" className="w-full rounded-2xl border border-line bg-white px-3 py-3 text-left text-sm" onClick={() => setEdit(s)}>
                  <span className="font-medium">{s.code} · {customer?.name}</span>
                  <span className="mt-1 block text-muted">{s.projectName} · {fmtDateTime(s.scheduledAt)} · {SURVEY_STATUS[s.status]} · {s.areas.length} khu vực</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {view === 'calendar' && <Month rows={rows} cursor={cursor} onCursor={setCursor} onOpen={setEdit} names={Object.fromEntries(state.customers.map((c) => [c.id, c.name]))} />}
      <Modal open={creating || !!edit} title={edit ? edit.code : 'Tạo lịch khảo sát'} onClose={() => { setEdit(null); setCreating(false) }} wide>
        <SurveyForm
          survey={edit}
          onDone={() => { setEdit(null); setCreating(false) }}
          meId={me.id}
        />
      </Modal>
    </div>
  )
}

function Month({ rows, cursor, onCursor, onOpen, names }: { rows: Survey[]; cursor: Date; onCursor: (d: Date) => void; onOpen: (s: Survey) => void; names: Record<string, string> }) {
  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const start = (new Date(year, month, 1).getDay() + 6) % 7
  const days = new Date(year, month + 1, 0).getDate()
  const cells = [...Array(start).fill(0), ...Array.from({ length: days }, (_, i) => i + 1)]
  return (
    <div className="mt-4 rounded-2xl border border-line bg-white p-3">
      <div className="mb-3 flex items-center justify-between">
        <Button variant="outline" onClick={() => onCursor(new Date(year, month - 1, 1))}>Tháng trước</Button>
        <p className="font-medium">Tháng {month + 1}/{year}</p>
        <Button variant="outline" onClick={() => onCursor(new Date(year, month + 1, 1))}>Tháng sau</Button>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          const key = day ? ymd(new Date(year, month, day)) : `x${i}`
          const list = day ? rows.filter((s) => ymd(s.scheduledAt) === key) : []
          return (
            <div key={key} className="min-h-24 rounded-xl bg-canvas p-1 text-xs">
              {day > 0 && <p className="font-medium">{day}</p>}
              {list.map((s) => (
                <button key={s.id} type="button" className="mt-1 block w-full truncate rounded-lg bg-white px-1 text-left" onClick={() => onOpen(s)}>
                  {names[s.customerId]}
                </button>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function SurveyForm({ survey, onDone, meId }: { survey: Survey | null; onDone: () => void; meId: string }) {
  const { state, allow } = useSession()
  const [customerId, setCustomerId] = useState(survey?.customerId || state.customers[0]?.id || '')
  const customer = state.customers.find((c) => c.id === customerId)
  const [address, setAddress] = useState(survey?.address || customer?.address || '')
  const [when, setWhen] = useState(survey ? toLocal(survey.scheduledAt) : toLocal(new Date().toISOString()))
  const [surveyorId, setSurveyorId] = useState(survey?.surveyorId || state.employees.find((e) => e.role === 'Technician')?.id || meId)
  const [saleId, setSaleId] = useState(survey?.saleId || customer?.saleId || meId)
  const [status, setStatus] = useState<SurveyStatus>(survey?.status || 'scheduled')
  const [projectName, setProjectName] = useState(survey?.projectName || '')
  const [buildingType, setBuildingType] = useState<BuildingType>(survey?.buildingType || 'house')
  const [notes, setNotes] = useState(survey?.notes || '')
  const [areas, setAreas] = useState<SurveyArea[]>(survey?.areas || [])
  const [photos, setPhotos] = useState(survey?.photos || [])

  const save = () => {
    if (!projectName.trim()) {
      toastResult({ ok: false, error: 'Nhập tên công trình.' }, '')
      return
    }
    const res = repo.surveys.save({
      id: survey?.id,
      customerId,
      address,
      scheduledAt: new Date(when).toISOString(),
      surveyorId,
      saleId,
      status,
      notes,
      projectName,
      buildingType,
      areas,
      photos,
    })
    if (toastResult(res, 'Đã lưu lịch khảo sát.')) onDone()
  }

  const addPhoto = async (file?: File) => {
    if (!file) {
      setPhotos([...photos, { id: `ph-${Date.now()}`, name: 'Ảnh mẫu cửa sổ', caption: 'Ảnh mẫu minh họa, không phải ảnh công trình thật' }])
      return
    }
    if (file.size > 150_000) {
      toastResult({ ok: false, error: 'Ảnh demo chỉ nhận file nhỏ hơn 150KB.' }, '')
      return
    }
    const dataUrl = await fileToData(file)
    setPhotos([...photos, { id: `ph-${Date.now()}`, name: file.name, caption: 'Ảnh đính kèm trên trình duyệt', dataUrl }])
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm">Khách
        <FilterCombobox
          className="mt-1 w-full"
          ariaLabel="Khách khảo sát"
          value={customerId}
          onChange={(value) => {
            setCustomerId(value)
            const c = state.customers.find((x) => x.id === value)
            if (c) setAddress(c.address)
          }}
          searchPlaceholder="Tìm khách…"
          options={state.customers.map((c) => ({ value: c.id, label: `${c.name} · ${c.phone}` }))}
        />
      </label>
      <label className="text-sm">Công trình<input className={inputCls} value={projectName} onChange={(e) => setProjectName(e.target.value)} /></label>
      <label className="text-sm sm:col-span-2">Địa chỉ khảo sát<input className={inputCls} value={address} onChange={(e) => setAddress(e.target.value)} /></label>
      <label className="text-sm">Thời gian<input type="datetime-local" className={inputCls} value={when} onChange={(e) => setWhen(e.target.value)} /></label>
      <label className="text-sm">Loại công trình
        <FilterSelect className="mt-1 w-full" ariaLabel="Loại công trình" value={buildingType} onChange={(value) => setBuildingType(value as BuildingType)} options={Object.entries(BUILDING).map(([id, label]) => ({ value: id, label }))} />
      </label>
      <label className="text-sm">Nhân viên khảo sát
        <FilterCombobox className="mt-1 w-full" ariaLabel="Nhân viên khảo sát" value={surveyorId} onChange={setSurveyorId} searchPlaceholder="Tìm nhân viên…" options={state.employees.map((e) => ({ value: e.id, label: e.name }))} />
      </label>
      <label className="text-sm">Sale
        <FilterCombobox className="mt-1 w-full" ariaLabel="Sale" value={saleId} onChange={setSaleId} searchPlaceholder="Tìm sale…" options={state.employees.filter((e) => e.role === 'Sale' || e.role === 'SaleLeader' || e.role === 'Manager').map((e) => ({ value: e.id, label: e.name }))} />
      </label>
      <label className="text-sm">Trạng thái
        <FilterSelect className="mt-1 w-full" ariaLabel="Trạng thái khảo sát" value={status} onChange={(value) => setStatus(value as SurveyStatus)} options={Object.entries(SURVEY_STATUS).map(([id, label]) => ({ value: id, label }))} />
      </label>
      <label className="text-sm sm:col-span-2">Ghi chú<textarea className={inputCls} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
      <div className="sm:col-span-2">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-medium">Khu vực đo</h3>
          <Button variant="outline" onClick={() => setAreas([...areas, emptyArea()])}>Thêm khu vực</Button>
        </div>
        <p className="mb-2 text-xs text-muted">{areas.length} phòng / khu vực</p>
        {areas.map((area, index) => (
          <div key={area.id} className="mb-2 grid gap-2 rounded-xl bg-canvas p-2 sm:grid-cols-4">
            <input className={inputCls} value={area.room} onChange={(e) => updateArea(areas, setAreas, index, { room: e.target.value })} placeholder="Tên phòng" />
            <input className={inputCls} value={area.curtainType} onChange={(e) => updateArea(areas, setAreas, index, { curtainType: e.target.value })} placeholder="Loại rèm" />
            <input className={inputCls} type="number" value={area.widthCm} onChange={(e) => updateArea(areas, setAreas, index, { widthCm: Number(e.target.value) })} />
            <input className={inputCls} type="number" value={area.heightCm} onChange={(e) => updateArea(areas, setAreas, index, { heightCm: Number(e.target.value) })} />
            <input className={inputCls} type="number" value={area.qty} onChange={(e) => updateArea(areas, setAreas, index, { qty: Number(e.target.value) })} />
            <input className={inputCls} value={area.fabric} onChange={(e) => updateArea(areas, setAreas, index, { fabric: e.target.value })} placeholder="Vải" />
            <input className={inputCls} value={area.color} onChange={(e) => updateArea(areas, setAreas, index, { color: e.target.value })} placeholder="Màu" />
            <input className={inputCls} value={area.accessory} onChange={(e) => updateArea(areas, setAreas, index, { accessory: e.target.value })} placeholder="Phụ kiện" />
          </div>
        ))}
      </div>
      <div className="sm:col-span-2">
        <div className="mb-2 flex gap-2">
          <Button variant="outline" onClick={() => void addPhoto()}>Thêm ảnh mẫu</Button>
          <label className="inline-flex cursor-pointer items-center rounded-xl border border-line px-3 py-2 text-sm">
            Đính kèm ảnh nhỏ
            <input type="file" accept="image/*" className="hidden" onChange={(e) => { void addPhoto(e.target.files?.[0]) }} />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {photos.map((photo) => (
            <figure key={photo.id} className="rounded-xl bg-brand-soft p-2 text-xs">
              {photo.dataUrl ? <img src={photo.dataUrl} alt={photo.caption} className="mb-1 h-16 w-full rounded-lg object-cover" /> : <div className="mb-1 flex h-16 items-center justify-center rounded-lg bg-white text-brand">{photo.name}</div>}
              <figcaption>{photo.caption}</figcaption>
            </figure>
          ))}
        </div>
      </div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        {survey && <Link className="text-sm text-brand" to={`/customers/${survey.customerId}`}>Xem khách</Link>}
        {allow('survey.write') && <Button onClick={save}>Lưu kết quả</Button>}
      </div>
    </div>
  )
}

function updateArea(areas: SurveyArea[], setAreas: (rows: SurveyArea[]) => void, index: number, patch: Partial<SurveyArea>) {
  setAreas(areas.map((area, i) => (i === index ? { ...area, ...patch } : area)))
}

function toLocal(iso: string) {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function fileToData(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('read'))
    reader.readAsDataURL(file)
  })
}
