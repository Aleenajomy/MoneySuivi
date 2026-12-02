import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import api from '../services/api'
import { useAuth } from './AuthContext'
import { currentPeriod } from '../utils/planner'
import { todayLocal } from '../utils/dates'

const PlannerContext = createContext(null)
export const usePlanner = () => useContext(PlannerContext)

const EMPTY = { setUp: false, lines: { INCOME: [], NEEDS: [], SAVE: [], WANTS: [] }, summary: null, goals: [], emiTrackerTotal: 0, copyFrom: null }

/**
 * The monthly money plan (/planner/money-plan) and savings goals. Every call reads or writes planning
 * figures only; none of them can create, change or delete a transaction or a balance.
 */
export function PlannerProvider({ children }) {
  const { user } = useAuth()
  const [period, setPeriod] = useState(currentPeriod)
  const [data, setData] = useState(EMPTY)
  const [loaded, setLoaded] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [saveState, setSaveState] = useState('idle')
  const requestId = useRef(0)

  const lastUserId = useRef(user?.id)
  useEffect(() => {
    if (!user?.id || user.id === lastUserId.current) return
    if (lastUserId.current) {
      setData(EMPTY)
      setLoaded(false)
    }
    lastUserId.current = user.id
  }, [user?.id])

  // Only the latest request's answer is shown, so a slow earlier response never replaces a newer one.
  const apply = useCallback(async (request, { saving = true } = {}) => {
    const id = ++requestId.current
    if (saving) setSaveState('saving')
    try {
      const res = await request()
      if (id === requestId.current) {
        setData(res.data)
        setLoaded(true)
        if (saving) setSaveState('saved')
      }
      return res.data
    } catch (err) {
      if (id === requestId.current && saving) setSaveState('error')
      throw err
    }
  }, [])

  const refresh = useCallback(async (target = period) => {
    if (!localStorage.getItem('token')) return
    setLoading(true)
    setError('')
    try {
      await apply(() => api.get('/planner/money-plan', { params: target }), { saving: false })
    } catch (err) {
      if (err.status !== 401) setError(err.message || 'Could not load your plan')
    } finally {
      setLoading(false)
    }
  }, [period, apply])

  const withToast = (fallback) => (err) => {
    toast.error(err.message || fallback)
    throw err
  }

  const setUp = useCallback((mode, income) =>
    apply(() => api.post('/planner/money-plan/setup', { ...period, mode, ...(income !== undefined && { income }) }))
      .catch(withToast('Could not start the plan')), [period, apply])

  const addLine = useCallback((step, line) =>
    apply(() => api.post('/planner/money-plan/lines', { ...period, step, ...line }))
      .catch(withToast('Could not add the line')), [period, apply])

  const updateLine = useCallback((id, fields) =>
    apply(() => api.put(`/planner/money-plan/lines/${id}`, fields))
      .catch(withToast('Could not save')), [apply])

  const removeLine = useCallback((id) =>
    apply(() => api.delete(`/planner/money-plan/lines/${id}`))
      .catch(withToast('Could not remove the line')), [apply])

  const resetPlan = useCallback(() =>
    apply(() => api.post('/planner/money-plan/reset', period))
      .catch(withToast('Could not reset')), [period, apply])

  // Goals live across months; after a change the month is reloaded so totals and health update.
  const saveGoal = useCallback(async (goal) => {
    const { id, ...fields } = goal
    try {
      const res = id ? await api.put(`/planner/goals/${id}`, fields) : await api.post('/planner/goals', fields)
      await refresh()
      return res.data.goal
    } catch (err) {
      return withToast('Could not save the goal')(err)
    }
  }, [refresh])

  const removeGoal = useCallback(async (id) => {
    try {
      await api.delete(`/planner/goals/${id}`)
      await refresh()
    } catch (err) {
      withToast('Could not delete the goal')(err)
    }
  }, [refresh])

  // Records money set aside for a goal. It stays in the user's accounts: no transaction is made.
  const addSaved = useCallback(async (goalId, amount, type = 'CONTRIBUTION') => {
    try {
      await api.post(`/planner/goals/${goalId}/contributions`, { type, amount, date: todayLocal() })
      await refresh()
    } catch (err) {
      withToast('Could not update the goal')(err)
    }
  }, [refresh])

  return (
    <PlannerContext.Provider value={{
      period, setPeriod, data, loaded, loading, error, saveState,
      refresh, setUp, addLine, updateLine, removeLine, resetPlan, saveGoal, removeGoal, addSaved,
    }}>
      {children}
    </PlannerContext.Provider>
  )
}
