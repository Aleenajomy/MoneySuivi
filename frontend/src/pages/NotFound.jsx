import { useNavigate } from 'react-router-dom'
import { Compass } from 'lucide-react'
import EmptyState from '../components/common/EmptyState'

export default function NotFound() {
  const navigate = useNavigate()
  return (
    <EmptyState icon={Compass} title="Page not found"
      description="This page doesn't exist. It may have moved."
      actionLabel="Go to Home" onAction={() => navigate('/', { replace: true })} className="mt-10" />
  )
}
