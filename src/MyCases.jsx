import { useEffect, useState } from 'react'
import Resubmit from './Resubmit.jsx'

export default function MyCases({ db }) {
  const [cases, setCases] = useState([])
  const [msg, setMsg] = useState('')

  async function load() {
    const { data, error } = await db.from('applications').select('id, status, history(action, remarks), saplings(status)').order('id')
    setMsg(error ? error.message : '')
    if (!error) setCases(data)
  }
  useEffect(() => { load() }, [])

  return (
    <div>
      <h3>என் விண்ணப்பங்கள் / My applications</h3>
      <button type="button" onClick={load}>Refresh status</button>
      <p>{msg}</p>
      {cases.map(c => (
        <div key={c.id}>
        <p>
          <strong>#{c.id}: {c.status}</strong>
          {c.saplings.length > 0 && <><br />Sapling debt: {c.saplings.filter(s => s.status !== 'verified').length} of {c.saplings.length} still owed</>}
          {c.history.map((h, i) => <span key={i}><br />{h.action}: {h.remarks}</span>)}
        </p>
        {c.status === 'returned' && <Resubmit db={db} appId={c.id} onDone={load} />}
        </div>
      ))}
    </div>
  )
}
