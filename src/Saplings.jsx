import { useEffect, useState } from 'react'
import { imageHash, similar } from './hash.js'

const position = () => new Promise((ok, fail) =>
  navigator.geolocation.getCurrentPosition(ok, fail, { enableHighAccuracy: true, timeout: 15000 }))

export default function Saplings({ db, appId, onDone }) {
  const [list, setList] = useState([])
  const [id, setId] = useState('')
  const [action, setAction] = useState('plant')
  const [date, setDate] = useState(new Date().toLocaleDateString('en-CA'))
  const [file, setFile] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    const { data, error } = await db.from('saplings').select('id, status').eq('application_id', appId).order('id')
    if (error) return setMsg(error.message)
    setList(data)
  }
  useEffect(() => { load() }, [])

  async function save() {
    if (!id || !file) return setMsg('Choose a sapling and a photo.')
    setBusy(true)
    setMsg('Saving...')
    try {
      const hash = await imageHash(file)
      const old = await db.from('photos').select('sapling_id, application_id, image_hash').not('image_hash', 'is', null)
      if (old.error) throw old.error
      const match = old.data.find(p => p.sapling_id !== Number(id) && similar(p.image_hash, hash))
      const { coords } = await position()
      const user = (await db.auth.getUser()).data.user
      const path = `${user.id}/${crypto.randomUUID()}`
      const up = await db.storage.from('photos').upload(path, file)
      if (up.error) throw up.error
      const res = await db.rpc('sapling_visit', { p_id: Number(id), p_action: action, p_date: date, p_path: path, p_hash: hash, p_lat: coords.latitude, p_lng: coords.longitude })
      if (res.error) throw res.error
      let text = 'Saved.'
      if (match) text += ` WARNING: photo looks similar to one in application ${match.application_id}.`
      if (res.data > 30) text += ` WARNING: ${Math.round(res.data)} m from the planting spot.`
      setMsg(text)
      await load()
      onDone()
    } catch (e) {
      setMsg(e.message)
    }
    setBusy(false)
  }

  if (!list.length) return null
  return (
    <div>
      <h4>Saplings: {list.filter(s => s.status !== 'verified').length} of {list.length} owed</h4>
      <select value={id} onChange={e => setId(e.target.value)}>
        <option value="">Choose sapling</option>
        {list.map(s => <option key={s.id} value={s.id}>Sapling {s.id}: {s.status}</option>)}
      </select>
      <select value={action} onChange={e => setAction(e.target.value)}>
        <option value="plant">Planted</option>
        <option value="alive">Visit: alive</option>
        <option value="dead">Visit: dead or missing</option>
        <option value="verify">Verify survival</option>
      </select>
      <label>Visit date (simulated for demo)<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      <label>Photo<input type="file" accept="image/*" onChange={e => setFile(e.target.files[0])} /></label>
      <button disabled={busy} onClick={save}>Save visit</button>
      <p>{msg}</p>
    </div>
  )
}
