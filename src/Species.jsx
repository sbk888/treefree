import { useState } from 'react'
import { TAMIL, SCIENTIFIC } from './tamil.js'

const LIST = ['Teak', 'Rosewood', 'Blackwood', 'Ebony', 'Sandalwood', 'Red sanders', 'Silver oak', 'Other', 'Not sure']

// Re-saves any photo as a smaller JPEG
async function toJpeg(blob) {
  const img = await createImageBitmap(blob)
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = img.width * scale
  canvas.height = img.height * scale
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
  return new Promise(ok => canvas.toBlob(ok, 'image/jpeg', 0.9))
}

export default function Species({ db, appId, photo, onDone }) {
  const [file, setFile] = useState(null)
  const [results, setResults] = useState([])
  const [species, setSpecies] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function suggest() {
    setBusy(true)
    setResults([])
    setMsg('Identifying...')
    try {
      let source = file
      if (!source) {
        const { data, error } = await db.storage.from('photos').download(photo)
        if (error) throw error
        source = data
      }
      const body = new FormData()
      body.append('image', await toJpeg(source), 'tree.jpg')
      const { data, error } = await db.functions.invoke('identify', { body })
      if (error) throw new Error((await error.context?.json?.().catch(() => null))?.error ?? error.message)
      setResults(data.results)
      setMsg(data.results.length ? '' : 'No match. Try a close-up of a leaf.')
    } catch (e) {
      setMsg(e.message)
    }
    setBusy(false)
  }

  async function confirm() {
    const { error } = await db.rpc('confirm_species', { p_app: appId, p_species: species })
    setMsg(error ? error.message : 'Species confirmed. Run the land type check again.')
    if (!error) onDone()
  }

  return (
    <div>
      <h4>AI species suggestion</h4>
      <label>Leaf or bark close-up (optional)<input type="file" accept="image/*" onChange={e => setFile(e.target.files[0])} /></label>
      <button disabled={busy || (!file && !photo)} onClick={suggest}>Suggest species</button>
      {results.map(r => (
        <p key={r.name}><strong>{SCIENTIFIC[r.name] ?? ''}</strong> <em>{r.name}</em>: score {Math.round(r.score * 100)}%{r.score < 0.3 ? ' (low, check carefully)' : ''}</p>
      ))}
      {results.length > 0 && <small>AI suggestion by Pl@ntNet. The officer decides.</small>}
      <select value={species} onChange={e => setSpecies(e.target.value)}>
        <option value="">Officer-verified species</option>
        {LIST.map(s => <option key={s} value={s}>{s} · {TAMIL[s]}</option>)}
      </select>
      <button disabled={!species} onClick={confirm}>Confirm species</button>
      <p>{msg}</p>
    </div>
  )
}
