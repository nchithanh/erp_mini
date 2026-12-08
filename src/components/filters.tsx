import * as Popover from '@radix-ui/react-popover'
import * as Select from '@radix-ui/react-select'
import { Command } from 'cmdk'
import { Check, ChevronsUpDown, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { cn } from '@/utils/cn'

export type FilterOption = { value: string; label: string; disabled?: boolean }

const EMPTY = '__empty__'

function toSelectValue(value: string) {
  return value === '' ? EMPTY : value
}

function fromSelectValue(value: string) {
  return value === EMPTY ? '' : value
}

const triggerCls =
  'inline-flex h-10 min-w-[10.5rem] max-w-full items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 text-left text-sm text-ink outline-none transition hover:bg-brand-soft/40 focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/20 disabled:cursor-not-allowed disabled:opacity-50 data-[placeholder]:text-muted'

const contentCls =
  'z-50 overflow-hidden rounded-xl border border-line bg-white shadow-xl data-[state=open]:animate-in'

export function FilterSelect({
  value,
  onChange,
  options,
  placeholder = 'Chọn',
  disabled,
  className,
  ariaLabel,
}: {
  value: string
  onChange: (value: string) => void
  options: FilterOption[]
  placeholder?: string
  disabled?: boolean
  className?: string
  ariaLabel?: string
}) {
  const selected = options.find((option) => option.value === value)
  return (
    <Select.Root value={toSelectValue(value)} onValueChange={(next) => onChange(fromSelectValue(next))} disabled={disabled}>
      <Select.Trigger className={cn(triggerCls, className)} aria-label={ariaLabel || placeholder}>
        <Select.Value placeholder={placeholder}>{selected?.label || placeholder}</Select.Value>
        <Select.Icon>
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className={cn(contentCls, 'min-w-[var(--radix-select-trigger-width)]')} position="popper" sideOffset={6}>
          <Select.Viewport className="max-h-72 p-1">
            {options.map((option) => (
              <Select.Item
                key={option.value === '' ? EMPTY : option.value}
                value={toSelectValue(option.value)}
                disabled={option.disabled}
                className="relative flex cursor-pointer items-center rounded-lg py-2 pr-8 pl-3 text-sm outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-40 data-[highlighted]:bg-brand-soft data-[highlighted]:text-brand-2"
              >
                <Select.ItemText>{option.label}</Select.ItemText>
                <Select.ItemIndicator className="absolute right-2 inline-flex items-center">
                  <Check className="h-4 w-4 text-brand" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  )
}

export function FilterCombobox({
  value,
  onChange,
  options,
  placeholder = 'Chọn',
  searchPlaceholder = 'Tìm…',
  disabled,
  className,
  ariaLabel,
  emptyText = 'Không có kết quả.',
}: {
  value: string
  onChange: (value: string) => void
  options: FilterOption[]
  placeholder?: string
  searchPlaceholder?: string
  disabled?: boolean
  className?: string
  ariaLabel?: string
  emptyText?: string
}) {
  const [open, setOpen] = useState(false)
  const selected = useMemo(() => options.find((option) => option.value === value), [options, value])
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild disabled={disabled}>
        <button
          type="button"
          className={cn(triggerCls, 'w-full sm:w-auto sm:min-w-[14rem]', className)}
          aria-label={ariaLabel || placeholder}
        >
          <span className={cn('truncate', !selected && 'text-muted')}>{selected?.label || placeholder}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className={cn(contentCls, 'w-[min(22rem,calc(100svw-2rem))] p-0')}
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <Command label={ariaLabel || placeholder} className="flex flex-col">
            <div className="flex items-center gap-2 border-b border-line px-3">
              <Search className="h-4 w-4 text-muted" />
              <Command.Input
                placeholder={searchPlaceholder}
                className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-muted"
              />
            </div>
            <Command.List className="max-h-72 overflow-auto p-1">
              <Command.Empty className="px-3 py-6 text-center text-sm text-muted">{emptyText}</Command.Empty>
              {options.map((option) => (
                <Command.Item
                  key={option.value === '' ? EMPTY : option.value}
                  value={`${option.label} ${option.value}`}
                  disabled={option.disabled}
                  onSelect={() => {
                    onChange(option.value)
                    setOpen(false)
                  }}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm outline-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-40 data-[selected=true]:bg-brand-soft data-[selected=true]:text-brand-2"
                >
                  <span className="truncate">{option.label}</span>
                  {option.value === value && <Check className="h-4 w-4 shrink-0 text-brand" />}
                </Command.Item>
              ))}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
