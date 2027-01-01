import { useEffect, useState } from 'react'

const OPEN = ['submitted', 'inspection', 'review']

export default function Dashboard({ db, cases }) {
  const [saplings, setSaplings] = useState(null)
  useEffect(() => {
    db.from('saplings').select('status').then(({ data }) => setSaplings(data))
  }, [cases])
  if (!cases) return null
  const pending = cases.filter(c => OPEN.includes(c.status))
  const items = [
    ['Applications', cases.length],
    ['Pending', pending.length],
    ['Overdue', pending.filter(c => new Date(c.due_at) < new Date()).length],
    ['Saplings verified', saplings ? `${saplings.filter(s => s.status === 'verified').length} / ${saplings.length}` : '-'],
  ]
  return (
    <div className="stats">
      {items.map(([label, value]) => <div key={label}><strong>{value}</strong>{label}</div>)}
    </div>
  )
}
