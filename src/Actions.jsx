import { useState } from 'react'

export default function Actions({ db, appId, onDone }) {
  const [findings, setFindings] = useState('')
  const [rec, setRec] = useState('')
  const [reason, setReason] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(name, args, done) {
    setBusy(true)
    const { error } = await db.rpc(name, args)
    setBusy(false)
    setMsg(error ? error.message : done)
    if (!error) onDone()
  }

  function addPhoto(input) {
    const file = input.files[0]
    if (!file) return
    setMsg('Saving photo...')
    setBusy(true)
    const fail = text => { setBusy(false); setMsg(text) }
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const user = (await db.auth.getUser()).data.user
      const path = `${user.id}/${crypto.randomUUID()}`
      const up = await db.storage.from('photos').upload(path, file)
      if (up.error) return fail(up.error.message)
      await run('add_inspection_photo', { p_app: appId, p_path: path, p_lat: coords.latitude, p_lng: coords.longitude }, 'Inspection photo saved')
    }, e => fail('GPS failed: ' + e.message), { enableHighAccuracy: true, timeout: 15000 })
    input.value = ''
  }

  function inspect() {
    setMsg('Getting GPS...')
    setBusy(true)
    navigator.geolocation.getCurrentPosition(
      p => run('add_inspection', { p_app: appId, p_lat: p.coords.latitude, p_lng: p.coords.longitude, p_findings: findings, p_rec: rec }, 'Inspection saved'),
      e => { setBusy(false); setMsg('GPS failed: ' + e.message) },
      { enableHighAccuracy: true, timeout: 15000 })
  }

  return (
    <div>
      <h4>Field inspection</h4>
      <label>Inspection photo<input type="file" accept="image/*" disabled={busy} onChange={e => addPhoto(e.target)} /></label>
      <textarea placeholder="Findings" value={findings} onChange={e => setFindings(e.target.value)} />
      <textarea placeholder="Recommendation" value={rec} onChange={e => setRec(e.target.value)} />
      <button disabled={busy} onClick={inspect}>Save inspection with GPS</button>
      <h4>Decision</h4>
      <textarea placeholder="Reason (required)" value={reason} onChange={e => setReason(e.target.value)} />
      {[['approve', 'Approve'], ['reject', 'Reject'], ['return', 'Return for clarification'], ['acknowledge', 'Acknowledge intimation']].map(([a, label]) => (
        <button key={a} disabled={busy} onClick={() => run('decide', { p_app: appId, p_action: a, p_reason: reason }, 'Decision saved')}>{label}</button>
      ))}
      <p>{msg}</p>
    </div>
  )
}
