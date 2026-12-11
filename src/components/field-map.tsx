import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect, useMemo } from 'react'
import { CircleMarker, GeoJSON, LayersControl, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { useNavigate } from 'react-router-dom'
import type { Field, Sample } from '@/lib/domain/types'
import { NUTRIENTS, statusOf } from '@/lib/domain/targets'
import { resultFor } from '@/lib/domain/summary'

const FLAGGED = '#f59e0b'
const OK = '#4ade80'
const LOW = '#dc2626'
const GOOD = '#16a34a'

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
    <div className={`relative isolate ${className ?? ''}`}>
      <MapContainer bounds={bounds} className="h-full w-full" scrollWheelZoom={false} zoomSnap={0.25}>
        <BaseLayers />
        <FitBounds bounds={bounds} />
        {fields.map((f) => {
          const isFocus = f.id === focusId
          const color = flagged?.has(f.id) ? FLAGGED : OK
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
              {focusId ? (
                <Tooltip sticky>
                  {f.name} · {f.grower} · {f.acres} ac
                </Tooltip>
              ) : (
                <Tooltip permanent direction="center" className="field-label">
                  {f.name}
                </Tooltip>
              )}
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
                pathOptions={{ color: '#fff', weight: 1.5, fillColor: low ? LOW : GOOD, fillOpacity: 1 }}
              >
                <Tooltip>
                  {s.sampleId || s.labNo}
                  {low ? ' · below target' : ''}
                </Tooltip>
              </CircleMarker>
            )
          })}
      </MapContainer>
      <Legend showFields={!!flagged} showSamples={samples.length > 0} />
    </div>
  )
}

function Legend({ showFields, showSamples }: { showFields: boolean; showSamples: boolean }) {
  if (!showFields && !showSamples) return null
  const dot = (color: string) => (
    <span className="inline-block size-2.5 rounded-full border border-white" style={{ background: color }} />
  )
  const line = (color: string) => <span className="inline-block h-0.5 w-4" style={{ background: color }} />
  return (
    <div className="absolute bottom-6 left-2 z-[1000] space-y-1 rounded-md bg-background/90 px-2.5 py-2 text-xs shadow">
      {showFields && (
        <>
          <div className="flex items-center gap-2">{line(FLAGGED)} Field needs lime, P or K</div>
          <div className="flex items-center gap-2">{line(OK)} Field on target</div>
        </>
      )}
      {showSamples && (
        <>
          <div className="flex items-center gap-2">{dot(LOW)} Sample below target</div>
          <div className="flex items-center gap-2">{dot(GOOD)} Sample on target</div>
        </>
      )}
    </div>
  )
}

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services'

function BaseLayers() {
  return (
    <LayersControl position="topright">
      <LayersControl.BaseLayer checked name="Satellite">
        <TileLayer
          attribution="Imagery &copy; Esri, Maxar, Earthstar Geographics"
          url={`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`}
          maxZoom={19}
        />
      </LayersControl.BaseLayer>
      <LayersControl.BaseLayer name="Street map">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
      </LayersControl.BaseLayer>
      <LayersControl.Overlay checked name="Roads and place names">
        <TileLayer url={`${ESRI}/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}`} maxZoom={19} />
      </LayersControl.Overlay>
      <LayersControl.Overlay checked name="Labels">
        <TileLayer url={`${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`} maxZoom={19} />
      </LayersControl.Overlay>
    </LayersControl>
  )
}

function FitBounds({ bounds }: { bounds: L.LatLngBounds }) {
  const map = useMap()
  useEffect(() => {
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [24, 24] })
  }, [map, bounds])
  return null
}
