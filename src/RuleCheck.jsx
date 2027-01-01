import { useEffect, useState } from 'react'

const LABELS = { permission: 'Permission needed', intimation: 'Intimation only', none: 'No permission or intimation', officer_check: 'Officer verification required' }

export default function RuleCheck({ db, appId }) {
  const [result, setResult] = useState(null)
  const [msg, setMsg] = useState('')

  const [land, setLand] = useState('')
  const [hint, setHint] = useState('')

  useEffect(() => {
    db.rpc('suggest_land', { p_app: appId }).then(({ data, error }) => {
      if (error) return setHint('Map suggestion failed: ' + error.message)
      if (data.length === 1) setHint(`Map suggests: ${data[0].name}. Verify before selecting.`)
      else setHint('No single zone matches this pin. Verify from land records.')
    })
  }, [appId])

  useEffect(() => {
    db.from('applications').select('land_type, rules(outcome, route_to, source, confirmed)').eq('id', appId).single()
      .then(({ data, error }) => {
        if (error) return setMsg(error.message)
        if (data.rules) { setLand(data.land_type); setResult(data.rules) }
      })
  }, [appId])

  async function check(land) {
    setLand(land)
    setResult(null)
    setMsg('Checking...')
    const { data, error } = await db.rpc('check_rule', { p_app: appId, p_land: land })
    setMsg(error ? error.message : '')
    if (!error) setResult(data[0])
  }

  return (
    <div>
      <p><em>{hint}</em></p>
      <select value={land} onChange={e => check(e.target.value)}>
        <option value="" disabled>Verified land type</option>
        <option value="private_patta">Private patta land</option>
        <option value="panchayat_road">Panchayat road (dangerous tree)</option>
        <option value="notified_hill">Notified hill area</option>
        <option value="government">Other government land</option>
        <option value="unknown">Not yet known</option>
      </select>
      <p>{msg}</p>
      {result && (
        <p>
          <strong>{LABELS[result.outcome]}</strong><br />
          Send to: {result.route_to ?? (result.outcome === 'none' ? 'No authority' : 'Officer to decide')}<br />
          Basis: {result.source}<br />
          {result.confirmed ? 'Confirmed by department' : 'Unconfirmed demo rule'}
        </p>
      )}
    </div>
  )
}
