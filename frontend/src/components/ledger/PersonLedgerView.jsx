import { useEffect, useState, useCallback } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Plus, Trash2, Pencil, StickyNote } from 'lucide-react'
import { useLedger } from '../../context/LedgerContext'
import { formatCurrency, formatDate } from '../../utils/constants'
import ConfirmDialog from '../ConfirmDialog'
import PageHeader from '../common/PageHeader'
import EmptyState from '../common/EmptyState'

import { TYPE_META } from './ledgerMeta'
import { ContactModal, EntryModal } from './LedgerForms'

export default function PersonLedgerView({ contact, onBack, onRefreshContacts }) {
  const { fetchEntries, addEntry, updateEntry, deleteEntry, updateContact, deleteContact } = useLedger()

  const [entries, setEntries] = useState([])
  const [balance, setBalance] = useState(0)
  const [loading, setLoading] = useState(true)
  const [entryModal, setEntryModal] = useState(null)  // null | {} | {edit entry}
  const [editContactModal, setEditContactModal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [confirmEntry, setConfirmEntry] = useState(null)
  const [confirmContact, setConfirmContact] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchEntries(contact.id)
      setEntries(data.entries || [])
      setBalance(data.balance || 0)
    } finally {
      setLoading(false)
    }
  }, [contact.id, fetchEntries])

  useEffect(() => { load() }, [load])

  const handleAddEntry = async (form) => {
    setSaving(true)
    try {
      await addEntry(contact.id, form)
      await load()
      onRefreshContacts()
      setEntryModal(null)
    } finally { setSaving(false) }
  }

  const handleEditEntry = async (form) => {
    setSaving(true)
    try {
      await updateEntry(form.id, form)
      await load()
      setEntryModal(null)
    } finally { setSaving(false) }
  }

  const handleDeleteEntry = (id) => setConfirmEntry(id)

  const handleEditContact = async (form) => {
    setSaving(true)
    try {
      await updateContact(contact.id, form)
      setEditContactModal(false)
    } finally { setSaving(false) }
  }

  const handleDeleteContact = () => setConfirmContact(true)

  return (
    <div className="space-y-5">
      {/* Header */}
      <PageHeader
        title={contact.name}
        subtitle={contact.phone ? `Phone: ${contact.phone}` : undefined}
        showBack={true}
        onBack={onBack}
        action={
          <div className="flex items-center gap-1.5">
            <button onClick={() => setEditContactModal(true)}
              className="w-11 h-11 rounded-xl dark:bg-dark-card bg-white border dark:border-dark-border border-light-border flex items-center justify-center dark:text-gray-400 text-gray-500 hover:text-sky-500 transition-colors"
              aria-label="Edit contact">
              <Pencil size={13} />
            </button>
            <button onClick={handleDeleteContact}
              className="w-11 h-11 rounded-xl dark:bg-dark-card bg-white border dark:border-dark-border border-light-border flex items-center justify-center dark:text-gray-400 text-gray-500 hover:text-rose-500 transition-colors"
              aria-label="Delete contact">
              <Trash2 size={13} />
            </button>
          </div>
        }
      />

      {/* Balance Card */}
      <div className={`rounded-2xl p-5 text-white relative overflow-hidden`}
        style={{ background: balance >= 0 ? 'linear-gradient(135deg,#0f766e 0%,#14b8a6 100%)' : 'linear-gradient(135deg,#9f1239 0%,#e11d48 100%)' }}>
        <div className="absolute -top-5 -right-5 w-20 h-20 rounded-full bg-white/5 pointer-events-none" />
        <p className="text-white/70 text-xs font-bold uppercase tracking-widest mb-1">
          {Math.abs(balance) < 1 ? 'Fully Settled' : balance > 0 ? `${contact.name} Owes You` : `You Owe ${contact.name}`}
        </p>
        <p className="text-3xl font-black tabular-nums">{formatCurrency(Math.abs(balance))}</p>
        {contact.note && <p className="text-white/60 text-xs mt-2 italic">"{contact.note}"</p>}
      </div>

      {/* Add Entry Button */}
      <button onClick={() => setEntryModal({})}
        className="gradient-blue w-full py-3 rounded-xl text-sm font-bold text-white shadow-md active:scale-95 transition-all flex items-center justify-center gap-2">
        <Plus size={16} /> Add Transaction
      </button>

      {/* Transaction List */}
      {loading ? (
        <div className="space-y-2">{Array(3).fill(0).map((_, i) => <div key={i} className="h-16 rounded-xl dark:bg-dark-card bg-light-card animate-pulse" />)}</div>
      ) : entries.length === 0 ? (
        <EmptyState
          icon={StickyNote}
          title="No entries yet"
          description="Record lending or borrowing entries with this contact."
          actionLabel="Add Transaction"
          onAction={() => setEntryModal({})}
        />
      ) : (
        <div className="card overflow-hidden border dark:border-dark-border border-light-border divide-y dark:divide-dark-border divide-light-border">
          {[...entries].reverse().map(entry => {
            const meta = TYPE_META[entry.type]
            const Icon = meta.icon
            return (
              <div key={entry.id} className="flex items-center gap-3 px-4 py-3.5">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${meta.bg}`}>
                  <Icon size={15} className={meta.color} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold dark:text-white text-slate-800">{meta.label}</p>
                  <p className="text-xs dark:text-gray-500 text-gray-400 mt-0.5">
                    {formatDate(entry.date)}{entry.note ? ` · ${entry.note}` : ''}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className={`text-xs font-black ${meta.color}`}>{formatCurrency(entry.amount)}</p>
                  <p className="text-xs dark:text-gray-500 text-gray-400 mt-0.5">
                    Bal: {formatCurrency(Math.abs(entry.runningBalance))}
                    {entry.runningBalance > 0 ? ' ↑' : entry.runningBalance < 0 ? ' ↓' : ' ✓'}
                  </p>
                </div>
                <div className="flex flex-col gap-1 ml-1">
                  <button onClick={() => setEntryModal({ ...entry })}
                    className="w-11 h-11 rounded-lg flex items-center justify-center dark:text-gray-500 text-gray-400 hover:text-sky-500 transition-colors">
                    <Pencil size={11} />
                  </button>
                  <button onClick={() => handleDeleteEntry(entry.id)}
                    className="w-11 h-11 rounded-lg flex items-center justify-center dark:text-gray-500 text-gray-400 hover:text-rose-500 transition-colors">
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modals */}
      <AnimatePresence>
        {entryModal !== null && (
          <EntryModal
            key="entry-modal"
            contactName={contact.name}
            initial={entryModal.id ? entryModal : undefined}
            onSave={entryModal.id ? handleEditEntry : handleAddEntry}
            onClose={() => setEntryModal(null)}
            saving={saving}
          />
        )}
        {editContactModal && (
          <ContactModal
            key="contact-modal"
            initial={{ name: contact.name, phone: contact.phone || '', note: contact.note || '', id: contact.id }}
            onSave={handleEditContact}
            onClose={() => setEditContactModal(false)}
            saving={saving}
          />
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={!!confirmEntry}
        variant="delete"
        title="Delete this entry?"
        message="This transaction will be permanently removed."
        confirmText="Delete"
        onConfirm={async () => {
          const id = confirmEntry
          setConfirmEntry(null)
          await deleteEntry(id, contact.id)
          await load()
          onRefreshContacts()
        }}
        onCancel={() => setConfirmEntry(null)}
      />
      <ConfirmDialog
        open={confirmContact}
        variant="delete"
        title={`Delete ${contact.name}?`}
        message="This person and all their entries are deleted for good. Your account balances don’t change."
        confirmText="Delete"
        onConfirm={async () => {
          setConfirmContact(false)
          await deleteContact(contact.id)
          onBack()
        }}
        onCancel={() => setConfirmContact(false)}
      />
    </div>
  )
}
