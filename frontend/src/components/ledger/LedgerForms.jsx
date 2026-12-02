import { todayLocal } from '../../utils/dates'
import { useState } from 'react'
import Modal from '../common/Modal'

import { TYPE_META } from './ledgerMeta'

export function ContactModal({ initial, onSave, onClose, saving }) {
  const [form, setForm] = useState({ name: '', phone: '', note: '', ...initial })
  const set = k => e => setForm(p => ({ ...p, [k]: e.target.value }))

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={initial?.id ? 'Edit person' : 'Add person'}
      size="sm"
    >
      <form onSubmit={e => { e.preventDefault(); onSave(form) }} className="space-y-4">
        <div className="space-y-1">
          <label className="text-xs font-bold dark:text-gray-500 text-gray-400 uppercase tracking-wide">Name *</label>
          <input className="input text-sm" placeholder="e.g. Rahul Kumar" value={form.name} onChange={set('name')} required autoFocus />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-bold dark:text-gray-500 text-gray-400 uppercase tracking-wide">Phone (optional)</label>
          <input className="input text-sm" placeholder="+91 98765 43210" value={form.phone} onChange={set('phone')} />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-bold dark:text-gray-500 text-gray-400 uppercase tracking-wide">Note (optional)</label>
          <textarea className="input text-sm resize-none" rows={2} placeholder="College friend, neighbour…" value={form.note} onChange={set('note')} />
        </div>
        <button type="submit" disabled={saving || !form.name.trim()}
          className="gradient-blue w-full py-3 text-sm font-bold text-white rounded-2xl shadow-md active:scale-95 transition-all disabled:opacity-50">
          {saving ? 'Saving…' : 'Save'}
        </button>
      </form>
    </Modal>
  )
}

export function EntryModal({ contactName, initial, onSave, onClose, saving }) {
  const today = todayLocal()
  const [form, setForm] = useState({
    type: 'LENT', amount: '', note: '', ...initial,
    date: initial?.date ? new Date(initial.date).toISOString().split('T')[0] : today,
  })
  const set = k => e => setForm(p => ({ ...p, [k]: e.target.value }))

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={initial?.id ? 'Edit entry' : 'Add entry'}
      subtitle={`with ${contactName}`}
      size="sm"
    >
      {/* Type selector */}
      <div className="grid grid-cols-2 gap-2 mb-4">
        {Object.entries(TYPE_META).map(([key, meta]) => {
          const Icon = meta.icon
          const active = form.type === key
          return (
            <button key={key} type="button" onClick={() => setForm(p => ({ ...p, type: key }))}
              className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition-all ${
                active
                  ? 'border-sky-500 bg-sky-500/10 text-sky-600 dark:text-sky-400'
                  : 'dark:border-dark-border border-light-border dark:text-gray-400 text-gray-500 hover:border-sky-400'
              }`}>
              <span className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 ${active ? 'bg-sky-500 text-white' : meta.bg + ' ' + meta.color}`}>
                <Icon size={12} />
              </span>
              <span className="text-xs font-bold leading-tight">{meta.label}</span>
            </button>
          )
        })}
      </div>

      <form onSubmit={e => { e.preventDefault(); onSave(form) }} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-bold dark:text-gray-500 text-gray-400 uppercase tracking-wide">Amount (₹) *</label>
            <input className="input text-sm" type="number" min="1" step="1" placeholder="0" value={form.amount} onChange={set('amount')} required />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold dark:text-gray-500 text-gray-400 uppercase tracking-wide">Date *</label>
            <input className="input text-sm" type="date" value={form.date} onChange={set('date')} required />
          </div>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-bold dark:text-gray-500 text-gray-400 uppercase tracking-wide">Note (optional)</label>
          <input className="input text-sm" placeholder="What's this for?" value={form.note} onChange={set('note')} />
        </div>
        <button type="submit" disabled={saving || !form.amount}
          className="gradient-blue w-full py-3 text-sm font-bold text-white rounded-2xl shadow-md active:scale-95 transition-all disabled:opacity-50">
          {saving ? 'Saving…' : 'Add Entry'}
        </button>
      </form>
    </Modal>
  )
}
