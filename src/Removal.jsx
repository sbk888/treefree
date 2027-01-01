import { useState } from 'react'
import { imageHash, similar } from './hash.js'

const position = () => new Promise((ok, fail) =>
  navigator.geolocation.getCurrentPosition(ok, fail, { enableHighAccuracy: true, timeout: 15000 }))

export default function Removal({ db, appId, onDone }) {
  const [count, setCount] = useState(10)
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function upload(kind, input) {
    const file = input.files[0]
    if (!file) return
    setBusy(true)
    setMsg('Saving photo...')
    try {
      const hash = await imageHash(file)
      const old = await db.from('photos').select('application_id, image_hash').not('image_hash', 'is', null)
      if (old.error) throw old.error
      const match = old.data.find(p => similar(p.image_hash, hash))
      const { coords } = await position()
      const user = (await db.auth.getUser()).data.user
      const path = `${user.id}/${crypto.randomUUID()}`
      const up = await db.storage.from('photos').upload(path, file)
      if (up.error) throw up.error
      const saved = await db.rpc('add_removal_photo', { p_app: appId, p_kind: kind, p_path: path, p_hash: hash, p_lat: coords.latitude, p_lng: coords.longitude })
      if (saved.error) throw saved.error
      setMsg(match ? `WARNING: ${kind} photo looks similar to one in application ${match.application_id}. Please review.` : `${kind} photo saved`)
    } catch (e) {
      setMsg(e.message)
    }
    input.value = ''
    setBusy(false)
  }

  async function verify() {
    setBusy(true)
    const { error } = await db.rpc('verify_removal', { p_app: appId, p_count: Number(count), p_note: note || 'Removal verified' })
    setBusy(false)
    setMsg(error ? error.message : 'Removal verified. Sapling debt created.')
    if (!error) onDone()
  }

  return (
    <div>
      <h4>Removal verification</h4>
      {['before', 'after'].map(k => (
        <label key={k}>Photo {k} removal
          <input type="file" accept="image/*" disabled={busy} onChange={e => upload(k, e.target)} />
        </label>
      ))}
      <label>Saplings owed (demo value)<input type="number" min="1" max="100" value={count} onChange={e => setCount(e.target.value)} /></label>
      <textarea placeholder="Note" value={note} onChange={e => setNote(e.target.value)} />
      <button disabled={busy} onClick={verify}>Verify removal</button>
      <p>{msg}</p>
    </div>
  )
}
