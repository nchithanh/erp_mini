import { useSyncExternalStore } from 'react'
import type { Action } from '@/services/permissions'
import { can } from '@/services/permissions'
import { getState, subscribe } from '@/services/store'
import type { Role } from '@/types'

export function useDemo() {
  return useSyncExternalStore(subscribe, getState, getState)
}

export function useSession() {
  const state = useDemo()
  const me = state.employees.find((e) => e.id === state.session.employeeId) ?? state.employees[0]
  const role: Role = state.session.roleOverride || me.role
  const saleScope = role === 'Sale' && me.role === 'Sale' ? me.id : null
  return {
    state,
    me,
    role,
    saleScope,
    allow: (action: Action) => can(role, action),
  }
}
