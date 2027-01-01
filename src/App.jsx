import { useEffect, useRef, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import Officer from './Officer.jsx'
import MyCases from './MyCases.jsx'
import { TAMIL, DISTRICT } from './tamil.js'

const db = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)

export default function App() {
  const [session, setSession] = useState(null)
  useEffect(() => {
    db.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = db.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  return (
    <>
      <header><h2>TreeGuard</h2><small>ஒரு மரம் வெட்டினால், மரக் கடன் · Every cut tree leaves a debt</small></header>
      {session ? <Home key={session.user.id} userId={session.user.id} /> : <Login />}
    </>
  )
}

function Home({ userId }) {
  const [role, setRole] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    db.from('users').select('role').eq('auth_id', userId).maybeSingle()
      .then(({ data, error }) => error ? setError(error.message) : setRole(data?.role ?? 'citizen'))
  }, [userId])
  if (error) return <p>{error}</p>
  if (!role) return <p>Loading...</p>
  return role === 'citizen' ? <><ApplicationForm userId={userId} /><MyCases db={db} /></> : <Officer db={db} />
}

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState('')
  async function go(action) {
    const { error } = await db.auth[action]({ email, password })
    setMsg(error ? error.message : action === 'signUp' ? 'Account created. Check email if asked, then log in.' : '')
  }
  return (
    <>
      <input type="email" placeholder="Email" onChange={e => setEmail(e.target.value)} />
      <input type="password" placeholder="Password" onChange={e => setPassword(e.target.value)} />
      <button onClick={() => go('signInWithPassword')}>Log in</button>
      <button onClick={() => go('signUp')}>Create account</button>
      <p>{msg}</p>
    </>
  )
}

function ApplicationForm({ userId }) {
  const mapBox = useRef(null)
  const [pin, setPin] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const map = L.map(mapBox.current).fitBounds(DISTRICT)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }).addTo(map)
    let marker
    map.on('click', e => {
      marker?.remove()
      marker = L.circleMarker(e.latlng, { radius: 8 }).addTo(map)
      setPin(e.latlng)
    })
    return () => map.remove()
  }, [])

  async function submit(e) {
    e.preventDefault()
    const form = e.target
    const f = new FormData(form)
    if (!pin) return setMsg('Tap the map to mark the tree.')
    setBusy(true)
    setMsg('Submitting...')
    const file = f.get('photo')
    const path = `${userId}/${crypto.randomUUID()}`
    let { error } = await db.storage.from('photos').upload(path, file)
    let id
    if (!error) {
      ({ data: id, error } = await db.rpc('submit_application', {
        p_name: f.get('name'), p_survey: f.get('survey'), p_species: f.get('species'),
        p_reason: f.get('reason'), p_lat: pin.lat, p_lng: pin.lng, p_photo: path,
      }))
    }
    setBusy(false)
    if (error) return setMsg(error.message)
    form.reset()
    setMsg(`Submitted. Application number ${id}`)
  }

  return (
    <form onSubmit={submit}>
      <input name="name" placeholder="உங்கள் பெயர் / Your name" required />
      <input name="survey" placeholder="சர்வே எண் / Survey number" required />
      <select name="species" required defaultValue="">
        <option value="" disabled>மர வகை / Tree species</option>
        {['Teak', 'Rosewood', 'Blackwood', 'Ebony', 'Sandalwood', 'Red sanders', 'Silver oak', 'Other', 'Not sure'].map(s => <option key={s} value={s}>{s} · {TAMIL[s]}</option>)}
      </select>
      <textarea name="reason" placeholder="வெட்டுவதற்கான காரணம் / Reason for removal" required />
      <label>மரத்தின் புகைப்படம் / Tree photo<input name="photo" type="file" accept="image/*" required /></label>
      <p>மரம் உள்ள இடத்தை வரைபடத்தில் தொடவும் / Tap the map to mark the tree.</p>
      <div id="map" ref={mapBox} />
      {pin && <p>{pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}</p>}
      <button disabled={busy}>சமர்ப்பிக்கவும் / Submit</button>
      <p>{msg}</p>
      <button type="button" onClick={() => db.auth.signOut()}>Log out</button>
    </form>
  )
}
