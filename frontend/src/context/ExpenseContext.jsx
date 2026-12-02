import { createContext, useCallback, useContext, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import api from '../services/api'
import { useNotification } from './NotificationContext'

const ExpenseContext = createContext(null)
export const useExpense = () => useContext(ExpenseContext)

export function ExpenseProvider({ children }) {
  const notificationContext = useNotification()
  const [expenses, setExpenses] = useState([])
  const [analytics, setAnalytics] = useState({})
  const [loading, setLoading] = useState(false)
  const [loadingAnalytics, setLoadingAnalytics] = useState(false)
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 })
  const [filters, setFilters] = useState({ category: 'All', type: 'All', search: '' })

  // The list's current filters, so a refresh after add/edit/delete shows the same filtered list,
  // and a sequence number so a slow older response never replaces a newer one.
  const lastQuery = useRef({})
  const requestSeq = useRef(0)

  const fetchExpenses = useCallback(async (params = {}, append = false) => {
    if (!localStorage.getItem('token')) return
    const seq = ++requestSeq.current
    setLoading(true)
    try {
      const query = { ...params }
      if (query.category === 'All') delete query.category
      if (query.type === 'All') delete query.type
      const { page, ...rest } = query
      lastQuery.current = rest
      const res = await api.get('/expenses', { params: query })
      if (seq !== requestSeq.current) return
      const data = res.data
      const sorted = (data.expenses || []).sort((a, b) => new Date(b.expenseDate) - new Date(a.expenseDate))
      setExpenses(prev => append ? [...prev, ...sorted] : sorted)
      setPagination({ page: data.currentPage, totalPages: data.totalPages })
    } catch (err) {
      if (err.status !== 401) {
        toast.error(err.isTimeout ? 'Server is waking up. Please wait a moment...' : 'Failed to load transactions', {
          id: err.isTimeout ? 'server-connection-status' : 'load-transactions'
        })
      }
    } finally {
      if (seq === requestSeq.current) setLoading(false)
    }
  }, [])

  const refreshList = () => fetchExpenses({ ...lastQuery.current, page: 1 })

  const lastPeriod = useRef('this_month')

  const fetchAnalytics = useCallback(async (period = lastPeriod.current) => {
    if (!localStorage.getItem('token')) return
    lastPeriod.current = period
    setLoadingAnalytics(true)
    try {
      const res = await api.get('/expenses/analytics', { params: { period } })
      setAnalytics(res.data.analytics)
    } catch (err) {
      console.error(err)
    } finally {
      setLoadingAnalytics(false)
    }
  }, [])

  const addExpense = async (data) => {
    const res = await api.post('/expenses', data)
    toast.success('Transaction added')
    if (res.data.notification) {
      toast(res.data.notification.message, {
        icon: res.data.notification.type === 'critical' ? '!' : 'i',
      })
      notificationContext?.fetchNotifications?.()
    }
    await Promise.all([
      refreshList(),
      fetchAnalytics(),
    ])
  }

  const updateExpense = async (id, data) => {
    await api.put(`/expenses/${id}`, data)
    toast.success('Transaction updated')
    await Promise.all([
      refreshList(),
      fetchAnalytics(),
    ])
  }

  const deleteExpense = async (id) => {
    await api.delete(`/expenses/${id}`)
    setExpenses(prev => prev.filter(e => (e.id ?? e._id) !== id))
    toast.success('Transaction deleted')
    await Promise.all([
      refreshList(),
      fetchAnalytics(),
    ])
  }

  const applyFilter = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }))
  }

  return (
    <ExpenseContext.Provider value={{
      expenses,
      analytics,
      loading,
      loadingAnalytics,
      pagination,
      filters,
      fetchExpenses,
      fetchAnalytics,
      addExpense,
      updateExpense,
      deleteExpense,
      applyFilter,
    }}>
      {children}
    </ExpenseContext.Provider>
  )
}
