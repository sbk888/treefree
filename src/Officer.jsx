import { useEffect, useState } from 'react'
import RuleCheck from './RuleCheck.jsx'
import Actions from './Actions.jsx'
import Removal from './Removal.jsx'
import Saplings from './Saplings.jsx'
import Dashboard from './Dashboard.jsx'
import Species from './Species.jsx'
import CaseMap from './CaseMap.jsx'
import Report from './Report.jsx'

export default function Officer({ db }) {
  const [cases, setCases] = useState(null)
  const [open, setOpen] = useState(null)
  const [msg, setMsg] = useState('')
  const [version, setVersion] = useState(0)

  async function load() {
    const { data, error } = await db.rpc('officer_cases')
    if (error) return setMsg(error.message)
    setMsg('')
    setCases(data)
  }
  useEffect(() => { load() }, [])

  async function view(c) {
    setOpen({ ...c, url: null })
    if (!c.photo) return
    const { data, error } = await db.storage.from('photos').createSignedUrl(c.photo, 300)
    if (error) return setMsg(error.message)
    setOpen({ ...c, url: data.signedUrl })
  }

  const late = c => new Date(c.due_at) < new Date() && !['approved', 'rejected', 'removed', 'closed'].includes(c.status)

  return (
    <>
      <Dashboard db={db} cases={cases} />
      {cases && <CaseMap db={db} cases={cases} onPick={view} />}
      <h3>Cases</h3>
      <button onClick={load}>Refresh</button>
      <p>{msg}</p>
      {open && (
        <div>
          <h4>Application {open.id}</h4>
          <p>{open.applicant} · Survey {open.survey_no} · {open.species}</p>
          <p>{open.reason}</p>
          <p><a href={`https://www.openstreetmap.org/?mlat=${open.lat}&mlon=${open.lng}#map=18/${open.lat}/${open.lng}`} target="_blank" rel="noreferrer">View location</a></p>
          {open.url && <img src={open.url} alt="Tree" style={{ maxWidth: '100%' }} />}
          <Species key={'sp' + open.id} db={db} appId={open.id} photo={open.photo} onDone={() => { setVersion(v => v + 1); load() }} />
          <RuleCheck key={open.id + '-' + version} db={db} appId={open.id} />
          <Actions key={'a' + open.id} db={db} appId={open.id} onDone={load} />
          {cases?.find(c => c.id === open.id)?.status === 'approved' && <Removal key={'r' + open.id} db={db} appId={open.id} onDone={load} />}
          {['removed', 'closed'].includes(cases?.find(c => c.id === open.id)?.status) && <Saplings key={'s' + open.id} db={db} appId={open.id} onDone={load} />}
          <Report key={'rp' + open.id} db={db} c={open} />
          <button onClick={() => setOpen(null)}>Close</button>
        </div>
      )}
      {cases?.length === 0 && <p>No applications yet.</p>}
      {cases?.map(c => (
        <button key={c.id} onClick={() => view(c)}>
          #{c.id} · {c.species} · {c.status}{late(c) ? ' · OVERDUE' : ''}
        </button>
      ))}
      <button onClick={() => db.auth.signOut()}>Log out</button>
    </>
  )
}
