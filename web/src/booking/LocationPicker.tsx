import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const DEFAULT_CENTER: [number, number] = [14.5995, 120.9842]

export function LocationPicker({
  latitude,
  longitude,
  onChange,
}: {
  latitude: number | null
  longitude: number | null
  onChange: (latitude: number, longitude: number) => void
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markerRef = useRef<L.Marker | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const start: [number, number] =
      latitude !== null && longitude !== null ? [latitude, longitude] : DEFAULT_CENTER
    const map = L.map(containerRef.current, { scrollWheelZoom: true }).setView(start, 13)

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map)

    const icon = L.divIcon({
      className: 'farm-pin',
      html: '<span></span>',
      iconSize: [22, 22],
      iconAnchor: [11, 22],
    })
    const marker = L.marker(start, { draggable: true, icon }).addTo(map)

    marker.on('dragend', () => {
      const point = marker.getLatLng()
      onChangeRef.current(point.lat, point.lng)
    })

    map.on('click', (event: L.LeafletMouseEvent) => {
      marker.setLatLng(event.latlng)
      onChangeRef.current(event.latlng.lat, event.latlng.lng)
    })

    mapRef.current = map
    markerRef.current = marker

    return () => {
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
    // The map is created once; later coordinates are synced by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (latitude === null || longitude === null) return
    const map = mapRef.current
    const marker = markerRef.current
    if (!map || !marker) return
    marker.setLatLng([latitude, longitude])
    map.setView([latitude, longitude], map.getZoom())
  }, [latitude, longitude])

  return <div className="location-picker" ref={containerRef} />
}
