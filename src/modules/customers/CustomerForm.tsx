import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { FilterCombobox, FilterSelect } from '@/components/filters'
import { Button, Field, inputCls } from '@/components/ui'
import { TAGS } from '@/data/catalog'
import { useSession } from '@/hooks/useDemo'
import { customerSchema, type CustomerFormValues } from '@/services/schemas'
import { repo } from '@/services/store'
import { toastResult } from '@/services/toast'
import type { Customer } from '@/types'
import { CUSTOMER_STATUS } from '@/utils/labels'

export function CustomerForm({ customer, onDone }: { customer?: Customer; onDone: () => void }) {
  const { state, me, role } = useSession()
  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: customer
      ? {
          name: customer.name,
          phone: customer.phone,
          email: customer.email,
          address: customer.address,
          source: customer.source,
          group: customer.group,
          saleId: customer.saleId || '',
          branchId: customer.branchId,
          status: customer.status,
          tags: customer.tags,
        }
      : {
          name: '',
          phone: '',
          email: '',
          address: '',
          source: state.sources[0] || 'Facebook',
          group: state.groups[0] || 'Cá nhân',
          saleId: role === 'Sale' ? me.id : '',
          branchId: me.branchId,
          status: 'new',
          tags: [],
        },
  })
  const tags = form.watch('tags')
  const submit = form.handleSubmit((values) => {
    const input = { ...values, saleId: values.saleId || null }
    const res = customer ? repo.customers.update(customer.id, input) : repo.customers.create(input)
    if (toastResult(res, customer ? 'Đã cập nhật khách hàng.' : 'Đã thêm khách hàng.')) onDone()
  })

  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={submit}>
      <Field label="Họ tên" error={form.formState.errors.name?.message}><input className={inputCls} {...form.register('name')} /></Field>
      <Field label="Số điện thoại" error={form.formState.errors.phone?.message}><input className={inputCls} {...form.register('phone')} /></Field>
      <Field label="Email" error={form.formState.errors.email?.message}><input className={inputCls} {...form.register('email')} /></Field>
      <Field label="Nguồn" error={form.formState.errors.source?.message}>
        <FilterSelect className="w-full" ariaLabel="Nguồn" value={form.watch('source')} onChange={(value) => form.setValue('source', value)} options={state.sources.map((s) => ({ value: s, label: s }))} />
      </Field>
      <Field label="Nhóm">
        <FilterSelect className="w-full" ariaLabel="Nhóm khách" value={form.watch('group')} onChange={(value) => form.setValue('group', value)} options={state.groups.map((s) => ({ value: s, label: s }))} />
      </Field>
      <Field label="Chi nhánh">
        <FilterSelect className="w-full" ariaLabel="Chi nhánh" value={form.watch('branchId')} onChange={(value) => form.setValue('branchId', value)} options={state.branches.map((b) => ({ value: b.id, label: b.name }))} />
      </Field>
      <Field label="Sale phụ trách">
        <FilterCombobox
          className="w-full"
          ariaLabel="Sale phụ trách"
          disabled={role === 'Sale'}
          value={form.watch('saleId') || ''}
          onChange={(value) => form.setValue('saleId', value)}
          placeholder="Chưa phân công"
          searchPlaceholder="Tìm sale…"
          options={[
            { value: '', label: 'Chưa phân công' },
            ...state.employees.filter((e) => e.role === 'Sale' || e.role === 'SaleLeader').map((e) => ({ value: e.id, label: e.name })),
          ]}
        />
      </Field>
      <Field label="Trạng thái">
        <FilterSelect className="w-full" ariaLabel="Trạng thái khách" value={form.watch('status')} onChange={(value) => form.setValue('status', value as CustomerFormValues['status'])} options={Object.entries(CUSTOMER_STATUS).map(([id, label]) => ({ value: id, label }))} />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Địa chỉ" error={form.formState.errors.address?.message}><input className={inputCls} {...form.register('address')} /></Field>
      </div>
      <div className="sm:col-span-2">
        <p className="mb-1 text-sm font-medium">Nhãn</p>
        <div className="flex flex-wrap gap-2">
          {TAGS.map((tag) => (
            <button key={tag} type="button" className={`rounded-full px-3 py-1 text-xs ${tags.includes(tag) ? 'bg-brand text-white' : 'bg-brand-soft text-ink'}`} onClick={() => form.setValue('tags', tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag])}>
              {tag}
            </button>
          ))}
        </div>
      </div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="outline" onClick={onDone}>Đóng</Button>
        <Button type="submit">Lưu</Button>
      </div>
    </form>
  )
}
