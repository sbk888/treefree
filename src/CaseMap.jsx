import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { TAMIL, DISTRICT } from './tamil.js'

const COLOURS = { approved: '#2e7d32', rejected: '#c62828', removed: '#ef6c00', closed: '#616161' }

export default function CaseMap({ db, cases, onPick }) {
  const box = useRef(null)
  useEffect(() => {
    const map = L.map(box.current).fitBounds(DISTRICT)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }).addTo(map)
    let active = true
    db.rpc('zone_shapes').then(({ data }) => {
      if (!active) return
      data?.forEach(z => L.geoJSON(z.shape, { style: { color: '#6a1b9a', weight: 1, fillOpacity: 0.08 }, interactive: false }).addTo(map))
    })
    cases.forEach(c => {
      const label = document.createElement('span')
      label.textContent = `#${c.id} ${c.species} ${TAMIL[c.species] ?? ''} · ${c.status}`
      L.circleMarker([c.lat, c.lng], { radius: 9, color: COLOURS[c.status] ?? '#1565c0', fillOpacity: 0.7 })
        .bindTooltip(label).on('click', () => onPick(c)).addTo(map)
    })
    return () => { active = false; map.remove() }
  }, [cases])
  return (
    <>
      <div ref={box} style={{ height: 340 }} />
      <small>Blue: open · Green: approved · Orange: removed · Red: rejected · Grey: closed · Purple boxes: sample zones, not real boundaries</small>
    </>
  )
}
