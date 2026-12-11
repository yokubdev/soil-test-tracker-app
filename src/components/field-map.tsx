import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect, useMemo } from 'react'
import {
  CircleMarker,
  GeoJSON,
  LayersControl,
  MapContainer,
  Marker,
  TileLayer,
  Tooltip,
  useMap,
  ZoomControl,
} from 'react-leaflet'
import { useNavigate } from 'react-router-dom'
import type { Field, Nutrient, Sample } from '@/lib/domain/types'
import { NUTRIENTS, statusOf, type Status } from '@/lib/domain/targets'
import { resultFor, severityOf, type FieldSummary, type Severity } from '@/lib/domain/summary'

export type ColorBy = 'needs' | Nutrient | 'acres'

const SEVERITY_COLOR: Record<Severity, string> = {
  urgent: '#ef4444',
  below: '#f59e0b',
  ok: '#22c55e',
  unsampled: '#a1a1aa',
}
const STATUS_COLOR: Record<Status, string> = {
  below: '#ef4444',
  within: '#22c55e',
  above: '#3b82f6',
  unknown: '#a1a1aa',
}
const LOW = '#dc2626'
const GOOD = '#16a34a'

interface Props {
  fields: Field[]
  /** Season summaries, used to colour fields. Without them every field is drawn neutral. */
  summaries?: FieldSummary[]
  colorBy?: ColorBy
  samples?: Sample[]
  /** Zoom to this field and fade the others (field page). */
  focusId?: string
  selectedId?: string | null
  /** Called on a field click. Defaults to opening the field page. */
  onSelect?: (id: string) => void
  /** Name + acres chips on each field. */
  labels?: boolean
  legend?: boolean
  /** A lone point to show, e.g. a review row's GPS reading. The map zooms to include it. */
  point?: { lat: number; lng: number; label: string } | null
  className?: string
}

export function FieldMap({
  fields,
  summaries,
  colorBy = 'needs',
  samples = [],
  focusId,
  selectedId,
  onSelect,
  labels = true,
  legend = true,
  point,
  className,
}: Props) {
  const navigate = useNavigate()
  const select = onSelect ?? ((id: string) => navigate(`/fields/${id}`))
  const bounds = useMemo(() => {
    const b = L.geoJSON(fields.filter((f) => !focusId || f.id === focusId).map((f) => f.geometry)).getBounds()
    return point ? b.extend([point.lat, point.lng]) : b
  }, [fields, focusId, point])
  const byId = useMemo(() => new Map(summaries?.map((s) => [s.field.id, s])), [summaries])
  const maxAcres = Math.max(1, ...fields.map((f) => f.acres))

  const colorOf = (f: Field): string => {
    const s = byId.get(f.id)
    if (colorBy === 'acres') return acresColor(f.acres / maxAcres)
    if (!s) return SEVERITY_COLOR.unsampled
    if (colorBy === 'needs') return SEVERITY_COLOR[severityOf(s)]
    return STATUS_COLOR[s.nutrients[colorBy].status]
  }

  return (
    <div className={`relative isolate ${className ?? ''}`}>
      <MapContainer
        bounds={bounds}
        className="h-full w-full"
        scrollWheelZoom={false}
        zoomSnap={0.25}
        zoomControl={false}
      >
        <ZoomControl position="topright" />
        <BaseLayers />
        <FitBounds bounds={bounds} />
        {fields.map((f) => {
          const faded = !!focusId && f.id !== focusId
          const selected = f.id === selectedId || f.id === focusId
          const color = colorOf(f)
          return (
            <GeoJSON
              key={`${f.id}-${color}-${selected}-${faded}`}
              data={f.geometry}
              style={{
                color: faded ? '#e4e4e7' : selected ? '#fff' : color,
                weight: selected ? 4 : 2.5,
                fillColor: color,
                fillOpacity: faded ? 0.08 : selected ? 0.38 : 0.26,
              }}
              eventHandlers={{ click: () => select(f.id) }}
            >
              {!labels && (
                <Tooltip sticky>
                  {f.name} · {f.acres} ac
                </Tooltip>
              )}
            </GeoJSON>
          )
        })}
        {labels &&
          fields.map((f) => (
            <Marker
              key={`label-${f.id}`}
              position={labelPoint(f)}
              icon={chipIcon(f)}
              eventHandlers={{ click: () => select(f.id) }}
              keyboard={false}
              title={`${f.name}, ${f.acres} acres`}
            />
          ))}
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
        {point && (
          <CircleMarker
            center={[point.lat, point.lng]}
            radius={9}
            pathOptions={{ color: '#fff', weight: 2.5, fillColor: '#f97316', fillOpacity: 1 }}
          >
            <Tooltip permanent direction="right" offset={[10, 0]}>
              {point.label}
            </Tooltip>
          </CircleMarker>
        )}
      </MapContainer>
      {legend && <Legend colorBy={colorBy} showSamples={samples.length > 0} colored={!!summaries} />}
    </div>
  )
}

function acresColor(t: number): string {
  // light to dark green
  const mix = (a: number, b: number) => Math.round(a + (b - a) * t)
  return `rgb(${mix(187, 21)}, ${mix(247, 128)}, ${mix(208, 61)})`
}

function labelPoint(f: Field): L.LatLngExpression {
  // Centre of the biggest part, so a field in two pieces gets one label on the larger piece.
  const parts = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]
  const biggest = parts
    .map((p) => L.polygon(p[0].map(([lng, lat]) => [lat, lng] as [number, number])).getBounds())
    .sort((a, b) => area(b) - area(a))[0]
  return biggest.getCenter()
}

const area = (b: L.LatLngBounds) => (b.getNorth() - b.getSouth()) * (b.getEast() - b.getWest())

function chipIcon(f: Field) {
  const div = document.createElement('div')
  const name = document.createElement('b')
  name.textContent = f.name
  const acres = document.createElement('span')
  acres.textContent = `${f.acres} ac`
  div.append(name, acres)
  return L.divIcon({ className: 'field-chip', html: div, iconSize: [0, 0] })
}

function Legend({ colorBy, showSamples, colored }: { colorBy: ColorBy; showSamples: boolean; colored: boolean }) {
  const swatch = (color: string) => <span className="inline-block size-3 rounded-[3px]" style={{ background: color }} />
  const dot = (color: string) => (
    <span
      className="inline-block size-2.5 rounded-full border-[1.5px] border-white ring-1 ring-zinc-300"
      style={{ background: color }}
    />
  )
  const rows: [React.ReactNode, string][] = !colored
    ? []
    : colorBy === 'needs'
      ? [
          [swatch(SEVERITY_COLOR.urgent), 'Far below target'],
          [swatch(SEVERITY_COLOR.below), 'Below target'],
          [swatch(SEVERITY_COLOR.ok), 'On target'],
        ]
      : colorBy === 'acres'
        ? [
            [swatch(acresColor(0.2)), 'Smaller'],
            [swatch(acresColor(1)), 'Larger'],
          ]
        : [
            [swatch(STATUS_COLOR.below), 'Below target'],
            [swatch(STATUS_COLOR.within), 'In range'],
            [swatch(STATUS_COLOR.above), 'Above range'],
          ]
  if (showSamples) {
    rows.push([dot(LOW), 'Sample below target'], [dot(GOOD), 'Sample on target'])
  }
  if (rows.length === 0) return null
  return (
    <div className="absolute bottom-6 left-3 z-[1000] flex flex-col gap-1.5 rounded-lg bg-white/95 px-3 py-2.5 text-xs text-zinc-700 shadow-md">
      {colored && (
        <span className="font-semibold text-foreground">
          {colorBy === 'needs' ? 'Field needs' : colorBy === 'acres' ? 'Field size' : `Field average ${colorBy}`}
        </span>
      )}
      {rows.map(([icon, label]) => (
        <span key={label} className="flex items-center gap-2">
          {icon}
          {label}
        </span>
      ))}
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
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [32, 32] })
  }, [map, bounds])
  return null
}
