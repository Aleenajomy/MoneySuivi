import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Users, Plus, BarChart3 } from 'lucide-react'
import { useLedger } from '../context/LedgerContext'
import PageHeader from '../components/common/PageHeader'

import { ContactModal } from '../components/ledger/LedgerForms'
import PeopleView from '../components/ledger/PeopleView'
import PersonLedgerView from '../components/ledger/PersonLedgerView'
import AnalyticsView from '../components/ledger/LedgerAnalytics'

export default function Ledger() {
  const { contacts, loading, fetchContacts } = useLedger()

  const [tab, setTab] = useState('people')           // 'people' | 'analytics'
  const [selectedContact, setSelectedContact] = useState(null)
  const [contactModal, setContactModal] = useState(false)
  const [saving, setSaving] = useState(false)

  const { addContact } = useLedger()

  useEffect(() => { fetchContacts() }, [fetchContacts])

  const handleAddContact = async (form) => {
    setSaving(true)
    try {
      await addContact(form)
      setContactModal(false)
    } finally { setSaving(false) }
  }

  const handleSelectContact = (c) => {
    setSelectedContact(c)
  }

  const handleBack = () => {
    setSelectedContact(null)
    fetchContacts()
  }

  // Person ledger drill-down overrides the tab layout
  if (selectedContact) {
    return (
      <div className="space-y-6 animate-fadeIn">
        <PersonLedgerView
          contact={selectedContact}
          onBack={handleBack}
          onRefreshContacts={fetchContacts}
        />
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Page Header */}
      <PageHeader
        title="Lend & Borrow"
        subtitle="Money you lent to or borrowed from people, kept person by person"
        actions={
          <button
            type="button"
            onClick={() => setContactModal(true)}
            className="w-11 h-11 rounded-xl bg-sky-500 hover:bg-sky-600 text-white flex items-center justify-center transition-all active:scale-95 shadow-md shadow-sky-500/20"
            title="Add Person"
            aria-label="Add Person"
          >
            <Plus size={20} />
          </button>
        }
      />

      {/* Tab Bar */}
      <div className="segmented-control p-1 gap-1">
        {[
          { key: 'people',    label: `People (${contacts.length})`, icon: Users },
          { key: 'analytics', label: 'Analytics',                    icon: BarChart3 },
        ].map(t => {
          const Icon = t.icon
          return (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                tab === t.key ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-500 dark:text-gray-400 hover:text-slate-800 dark:hover:text-white'
              } min-h-[44px]`}>
              <Icon size={14} /> {t.label}
            </button>
          )
        })}
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
          {tab === 'people'    && <PeopleView contacts={contacts} loading={loading} onSelectContact={handleSelectContact} onAddContact={() => setContactModal(true)} />}
          {tab === 'analytics' && <AnalyticsView contacts={contacts} />}
        </motion.div>
      </AnimatePresence>

      {/* Add Contact Modal */}
      <AnimatePresence>
        {contactModal && (
          <ContactModal key="new-contact" onSave={handleAddContact} onClose={() => setContactModal(false)} saving={saving} />
        )}
      </AnimatePresence>
    </div>
  )
}
