import { useState } from 'react'

export default function Resubmit({ db, appId, onDone }) {
  const [reason, setReason] = useState('')
  const [file, setFile] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function send() {
    setBusy(true)
    let path = null
    if (file) {
      const user = (await db.auth.getUser()).data.user
      path = `${user.id}/${crypto.randomUUID()}`
      const up = await db.storage.from('photos').upload(path, file)
      if (up.error) { setBusy(false); return setMsg(up.error.message) }
    }
    const { error } = await db.rpc('resubmit', { p_app: appId, p_reason: reason, p_path: path })
    setBusy(false)
    if (error) return setMsg(error.message)
    onDone()
  }

  return (
    <div>
      <textarea placeholder="விளக்கம் / Your clarification" value={reason} onChange={e => setReason(e.target.value)} />
      <label>புதிய புகைப்படம் / New photo (optional)<input type="file" accept="image/*" onChange={e => setFile(e.target.files[0])} /></label>
      <button type="button" disabled={busy} onClick={send}>மீண்டும் சமர்ப்பிக்கவும் / Resubmit</button>
      <p>{msg}</p>
    </div>
  )
}
