import { useState } from 'react'
import { createPortal } from 'react-dom'
import { TAMIL } from './tamil.js'

const when = d => d ? new Date(d).toLocaleString('en-IN') : '-'

export default function Report({ db, c }) {
  const [r, setR] = useState(null)
  const [msg, setMsg] = useState('')

  async function generate() {
    setMsg('Preparing report...')
    const { data, error } = await db.from('applications')
      .select('*, users(name), trees(species), rules(outcome, route_to, source, confirmed), inspections(findings, recommendation, inspected_at, users(name)), history(action, remarks, created_at, users(name)), photos(kind, file_url, sapling_id, taken_at), saplings(id, status, planted_on)')
      .eq('id', c.id).single()
    if (error) return setMsg(error.message)
    const photos = await Promise.all(data.photos.map(async p => {
      const res = await db.storage.from('photos').createSignedUrl(p.file_url, 600)
      return { ...p, url: res.data?.signedUrl }
    }))
    const history = [...data.history].sort((a, b) => a.created_at.localeCompare(b.created_at))
    setMsg('')
    setR({ ...data, photos, history, generated: new Date() })
  }

  const species = r?.trees[0]?.species
  return (
    <>
      <button onClick={generate}>Generate report</button>
      <p>{msg}</p>
      {r && createPortal(
        <div className="report">
          <div className="noprint">
            <button onClick={() => window.print()}>Print / Save as PDF</button>
            <button onClick={() => setR(null)}>Close report</button>
          </div>
          <h2>TreeGuard: Application Report #{r.id}</h2>
          <p>Prototype with demo data. Not an official order or permit.<br />Generated: {when(r.generated)}</p>

          <h3>Application</h3>
          <table><tbody>
            {[['Applicant', r.users?.name], ['Survey number', r.survey_no], ['Tree', species && `${species} · ${TAMIL[species] ?? ''}`],
              ['Reason', r.reason], ['Location', `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`], ['Land type (officer selected)', r.land_type],
              ['Status', r.status], ['Submitted', when(r.created_at)]].map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}
          </tbody></table>

          <h3>Rule check</h3>
          {r.rules
            ? <p>Result: {r.rules.outcome}<br />Authority: {r.rules.route_to ?? '-'}<br />Basis: {r.rules.source}<br />{r.rules.confirmed ? 'Confirmed by department' : 'UNCONFIRMED demo rule'}</p>
            : <p>No rule applied. Officer verification required.</p>}

          <h3>Field inspection</h3>
          {r.inspections.length === 0 && <p>Not recorded.</p>}
          {r.inspections.map((i, n) => <p key={n}>{when(i.inspected_at)}, {i.users?.name}<br />Findings: {i.findings}<br />Recommendation: {i.recommendation || '-'}</p>)}

          <h3>History</h3>
          <table><tbody>
            {r.history.map((h, n) => <tr key={n}><td>{when(h.created_at)}</td><td>{h.users?.name}</td><td>{h.action}: {h.remarks}</td></tr>)}
          </tbody></table>

          {r.saplings.length > 0 && <>
            <h3>Saplings: {r.saplings.filter(s => s.status === 'verified').length} of {r.saplings.length} verified</h3>
            <table><tbody>
              {r.saplings.map(s => <tr key={s.id}><td>Sapling {s.id}</td><td>{s.status}</td><td>Planted: {s.planted_on ?? '-'}</td></tr>)}
            </tbody></table>
          </>}

          <h3>Photos</h3>
          <div className="photos">
            {r.photos.map((p, n) => <figure key={n}>{p.url ? <img src={p.url} alt={p.kind} /> : 'Photo unavailable'}<figcaption>{p.kind}{p.sapling_id ? ` (sapling ${p.sapling_id})` : ''}</figcaption></figure>)}
          </div>

          <h3>Verification</h3>
          <p>Verified by: ______________________</p>
          <p>Designation: ______________________</p>
          <p>Signature and date: ______________________</p>
        </div>, document.body)}
    </>
  )
}
