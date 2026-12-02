import { motion } from 'framer-motion'
import { Plus, ChevronRight, Phone, Clock, HandCoins } from 'lucide-react'
import { formatCurrency } from '../../utils/constants'
import EmptyState from '../common/EmptyState'

import { BalanceChip } from './ledgerMeta'

export default function PeopleView({ contacts, loading, onSelectContact, onAddContact }) {
  const totalLent     = contacts.reduce((s, c) => c.balance > 0 ? s + c.balance : s, 0)
  const totalBorrowed = contacts.reduce((s, c) => c.balance < 0 ? s + Math.abs(c.balance) : s, 0)

  return (
    <div className="space-y-5">
      {/* Summary Banner */}
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl p-4 text-white" style={{ background: 'linear-gradient(135deg,#059669 0%,#10b981 100%)' }}>
          <p className="text-xs font-bold text-white/70 uppercase tracking-widest mb-1">Others owe you</p>
          <p className="text-2xl font-black">{formatCurrency(totalLent)}</p>
          <p className="text-xs text-white/60 mt-1">Still to get back</p>
        </div>
        <div className="rounded-2xl p-4 text-white" style={{ background: 'linear-gradient(135deg,#be123c 0%,#f43f5e 100%)' }}>
          <p className="text-xs font-bold text-white/70 uppercase tracking-widest mb-1">You owe others</p>
          <p className="text-2xl font-black">{formatCurrency(totalBorrowed)}</p>
          <p className="text-xs text-white/60 mt-1">Still to pay back</p>
        </div>
      </div>

      {/* Add Person Button */}
      <button onClick={onAddContact}
        className="w-full py-3.5 rounded-xl border-2 border-dashed dark:border-dark-border border-light-border dark:text-gray-400 text-gray-500 text-sm font-bold flex items-center justify-center gap-2 hover:border-sky-500 hover:text-sky-500 hover:bg-sky-500/5 transition-all">
        <Plus size={16} /> Add Person
      </button>

      {/* Contacts List */}
      {loading ? (
        <div className="space-y-2">
          {Array(4).fill(0).map((_, i) => <div key={i} className="h-20 rounded-2xl dark:bg-dark-card bg-light-card animate-pulse" />)}
        </div>
      ) : contacts.length === 0 ? (
        <EmptyState
          icon={HandCoins}
          title="No one added yet"
          description="Add people you've lent to or borrowed from to keep track of balances."
          actionLabel="Add Person"
          onAction={onAddContact}
        />
      ) : (
        <div className="card overflow-hidden border dark:border-dark-border border-light-border divide-y dark:divide-dark-border divide-light-border">
          {contacts.map(contact => (
            <motion.button
              key={contact.id}
              onClick={() => onSelectContact(contact)}
              layout
              className="w-full flex items-center gap-3 px-4 py-4 hover:dark:bg-dark-border/20 hover:bg-slate-50/60 transition-colors text-left"
            >
                            <div className="w-10 h-10 rounded-xl gradient-blue flex items-center justify-center text-white font-black text-sm flex-shrink-0 shadow-sm shadow-sky-500/20">
                {contact.name[0].toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold dark:text-white text-slate-800 truncate">{contact.name}</p>
                  <BalanceChip balance={contact.balance} />
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs dark:text-gray-400 text-slate-500">
                  {contact.phone && <span className="flex items-center gap-1"><Phone size={12} aria-hidden="true" /> {contact.phone}</span>}
                  <span className="flex items-center gap-1">
                    <Clock size={12} aria-hidden="true" /> {contact.entryCount} {contact.entryCount === 1 ? 'entry' : 'entries'}
                  </span>
                </p>
              </div>
              <ChevronRight size={16} className="dark:text-gray-500 text-gray-400 flex-shrink-0" aria-hidden="true" />
            </motion.button>
          ))}
        </div>
      )}
    </div>
  )
}
