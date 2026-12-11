import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect, useMemo } from 'react'
import { CircleMarker, GeoJSON, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { useNavigate } from 'react-router-dom'
import type { Field, Sample } from '@/lib/domain/types'
import { NUTRIENTS, statusOf } from '@/lib/domain/targets'
import { resultFor } from '@/lib/domain/summary'

interface Props {
  fields: Field[]
  samples?: Sample[]
  /** Fields to draw in the "needs something" colour. */
  flagged?: Set<string>
  focusId?: string
  className?: string
}

export function FieldMap({ fields, samples = [], flagged, focusId, className }: Props) {
  const navigate = useNavigate()
  const bounds = useMemo(
    () => L.geoJSON(fields.filter((f) => !focusId || f.id === focusId).map((f) => f.geometry)).getBounds(),
    [fields, focusId],
  )

  return (
    <MapContainer bounds={bounds} className={`isolate ${className ?? ''}`} scrollWheelZoom={false} zoomSnap={0.25}>
      <TileLayer
        attribution="Imagery &copy; Esri"
        url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        maxZoom={19}
      />
      <FitBounds bounds={bounds} />
      {fields.map((f) => {
        const isFocus = f.id === focusId
        const color = flagged?.has(f.id) ? '#f59e0b' : '#4ade80'
        return (
          <GeoJSON
            key={`${f.id}-${color}-${isFocus}`}
            data={f.geometry}
            style={{
              color: isFocus || !focusId ? color : '#e5e7eb',
              weight: isFocus ? 3 : 2,
              fillOpacity: isFocus ? 0.08 : 0.15,
            }}
            eventHandlers={{ click: () => navigate(`/fields/${f.id}`) }}
          >
            <Tooltip sticky>
              {f.name} · {f.grower} · {f.acres} ac
            </Tooltip>
          </GeoJSON>
        )
      })}
      {samples
        .filter((s) => s.lat != null && s.lng != null)
        .map((s) => {
          const low = NUTRIENTS.some((n) => statusOf(resultFor(s, n), n) === 'below')
          return (
            <CircleMarker
              key={s.id}
              center={[s.lat!, s.lng!]}
              radius={5}
              pathOptions={{ color: '#fff', weight: 1.5, fillColor: low ? '#dc2626' : '#16a34a', fillOpacity: 1 }}
            >
              <Tooltip>
                {s.sampleId || s.labNo}
                {low ? ' · below target' : ''}
              </Tooltip>
            </CircleMarker>
          )
        })}
    </MapContainer>
  )
}

function FitBounds({ bounds }: { bounds: L.LatLngBounds }) {
  const map = useMap()
  useEffect(() => {
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [24, 24] })
  }, [map, bounds])
  return null
}
