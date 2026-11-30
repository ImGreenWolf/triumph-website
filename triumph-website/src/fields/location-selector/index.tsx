'use client'

import {
  APIProvider,
  AdvancedMarker,
  Map,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps'
import { FieldDescription, FieldError, FieldLabel, TextInput, useField } from '@payloadcms/ui'
import type { JSONFieldClientProps } from 'payload'
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'

const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.split('#')[0]?.trim() || ''
const mapId = process.env.NEXT_PUBLIC_GOOGLE_MAP_ID
const MAPS_LIBRARIES = ['places']

const DEFAULT_CENTER = {
  lat: 44.429663,
  lng: 26.096306,
}

export type LocationValue = {
  coordinates?: google.maps.LatLngLiteral
  description?: string | null
  formattedAddress?: string
  name: string
  placeId?: string
  photos?: {
    authorAttributions: {
      displayName: string
      photoURI?: string | null
      uri?: string | null
    }[]
    googleMapsURI?: string | null
    heightPx: number
    photoURL: string
    widthPx: number
  }[]
  rating?: number | null
  viewport?: {
    east: number
    north: number
    south: number
    west: number
  }
}

const getPlaceName = (place: google.maps.places.Place) =>
  place.displayName || place.formattedAddress || ''

const getFieldPath = ({ field, path }: JSONFieldClientProps) => path || field.name

const getPhotoValue = (photo: google.maps.places.Photo) => ({
  authorAttributions: photo.authorAttributions.map((author) => ({
    displayName: author.displayName,
    photoURI: author.photoURI,
    uri: author.uri,
  })),
  googleMapsURI: photo.googleMapsURI,
  heightPx: photo.heightPx,
  photoURL: photo.getURI(),
  widthPx: photo.widthPx,
})

const getLocationValue = (place: google.maps.places.Place): LocationValue => ({
  coordinates: place.location?.toJSON(),
  description: place.editorialSummary ?? place.generativeSummary?.overview ?? null,
  formattedAddress: place.formattedAddress ?? undefined,
  name: getPlaceName(place),
  placeId: place.id,
  photos: place.photos?.map(getPhotoValue) ?? [],
  rating: place.rating,
  viewport: place.viewport?.toJSON(),
})

function LocationSelectorField(props: JSONFieldClientProps) {
  const { field, readOnly } = props
  const fieldPath = getFieldPath(props)
  const { setValue, value, disabled, showError } = useField<LocationValue | string | null>({
    path: fieldPath,
  })
  const [mapsFailed, setMapsFailed] = useState(false)
  const handleMapsError = useCallback(() => setMapsFailed(true), [])
  const actualReadOnly = Boolean(readOnly || field.admin?.readOnly || disabled)
  const locationValue = typeof value === 'string' ? { name: value } : value
  const locationName = locationValue?.name ?? ''
  const address = locationValue?.formattedAddress ?? ''

  function updateManualLocation(name: string, formattedAddress: string) {
    // Editing the venue or address makes the previous Google pin and details stale.
    setValue(name.trim() || formattedAddress.trim() ? { name, formattedAddress } : null)
  }

  return (
    <div>
      <FieldLabel
        label={field.label ?? undefined}
        localized={field.localized}
        path={fieldPath}
        required={field.required}
      />
      <TextInput
        label="Numele locației"
        onChange={(event: ChangeEvent<HTMLInputElement>) =>
          updateManualLocation(event.target.value, address)
        }
        path={`${fieldPath}__name`}
        readOnly={actualReadOnly}
        value={locationName}
      />
      <TextInput
        label="Adresă"
        onChange={(event: ChangeEvent<HTMLInputElement>) =>
          updateManualLocation(locationName, event.target.value)
        }
        path={`${fieldPath}__address`}
        readOnly={actualReadOnly}
        value={address}
      />
      {apiKey && !mapsFailed ? (
        <APIProvider
          apiKey={apiKey}
          language="ro"
          libraries={MAPS_LIBRARIES}
          onError={handleMapsError}
          region="RO"
        >
          <MapsStatus onError={handleMapsError} />
          {!actualReadOnly && (
            <PlaceAutocomplete
              onError={handleMapsError}
              onPlaceSelect={setValue}
              value={locationValue}
            />
          )}
          <Map
            defaultCenter={DEFAULT_CENTER}
            defaultZoom={12}
            mapId={mapId}
            style={{ height: 320, marginTop: 12, width: '100%' }}
          >
            {mapId && locationValue?.coordinates && (
              <AdvancedMarker position={locationValue.coordinates} />
            )}
            <MapPosition location={locationValue} />
          </Map>
        </APIProvider>
      ) : !actualReadOnly ? (
        <p role="status">
          Căutarea Google Maps nu este disponibilă. Poți introduce locația manual.
        </p>
      ) : null}
      {locationValue && (
        <div style={{ marginTop: 12 }}>
          {typeof locationValue.rating === 'number' && (
            <p>
              <strong>Rating:</strong> {locationValue.rating.toFixed(1)}
            </p>
          )}
          {locationValue.description && (
            <p>
              <strong>Description:</strong> {locationValue.description}
            </p>
          )}
          {!!locationValue.photos?.length && (
            <div style={{ display: 'flex', gap: 8, marginTop: 8, overflowX: 'auto' }}>
              {locationValue.photos.slice(0, 3).map((photo, index) => (
                <img
                  key={`${photo.photoURL}-${index}`}
                  alt={`${locationValue.name} photo ${index + 1}`}
                  src={photo.photoURL}
                  style={{ borderRadius: 8, height: 96, objectFit: 'cover', width: 144 }}
                />
              ))}
            </div>
          )}
        </div>
      )}
      <FieldError showError={showError} path={fieldPath} />
      <FieldDescription description={field.admin?.description} path={fieldPath} />
    </div>
  )
}

function MapsStatus({ onError }: { onError: () => void }) {
  const status = useApiLoadingStatus()

  useEffect(() => {
    if (status === 'AUTH_FAILURE' || status === 'FAILED') onError()
  }, [onError, status])

  return null
}

function MapPosition({ location }: { location: LocationValue | null }) {
  const map = useMap()
  const coordinates = location?.coordinates
  const viewport = location?.viewport

  useEffect(() => {
    if (!map) return

    if (viewport) {
      map.fitBounds(viewport)
    } else {
      map.setCenter(coordinates ?? DEFAULT_CENTER)
      map.setZoom(coordinates ? 16 : 12)
    }
  }, [coordinates, map, viewport])

  return null
}

interface PlaceAutocompleteProps {
  onError: () => void
  onPlaceSelect: (location: LocationValue) => void
  value: LocationValue | null
}

function PlaceAutocomplete({ onError, onPlaceSelect, value }: PlaceAutocompleteProps) {
  const places = useMapsLibrary('places')
  const containerRef = useRef<HTMLDivElement>(null)
  const autocompleteRef = useRef<google.maps.places.PlaceAutocompleteElement | null>(null)
  const valueRef = useRef(value)

  useEffect(() => {
    if (!places || !containerRef.current) return

    const Autocomplete = google.maps.places.PlaceAutocompleteElement
    if (!Autocomplete) {
      onError()
      return
    }

    const autocomplete = new Autocomplete({})
    autocomplete.placeholder = 'Caută în Google Maps'
    autocomplete.setAttribute('aria-label', 'Caută în Google Maps')
    autocomplete.style.width = '100%'
    autocompleteRef.current = autocomplete
    containerRef.current.appendChild(autocomplete)

    let selection = 0
    const listener: EventListener = async (event) => {
      const request = ++selection
      const previousValue = valueRef.current

      try {
        const place = (
          event as google.maps.places.PlacePredictionSelectEvent
        ).placePrediction.toPlace()
        await place.fetchFields({
          fields: [
            'displayName',
            'editorialSummary',
            'formattedAddress',
            'generativeSummary',
            'id',
            'location',
            'photos',
            'rating',
            'viewport',
          ],
        })

        if (request !== selection || previousValue !== valueRef.current) return
        const location = getLocationValue(place)
        if (location.name) onPlaceSelect(location)
      } catch {
        if (request === selection) onError()
      }
    }

    autocomplete.addEventListener('gmp-select', listener)
    autocomplete.addEventListener('gmp-error', onError)

    return () => {
      selection++
      autocomplete.removeEventListener('gmp-select', listener)
      autocomplete.removeEventListener('gmp-error', onError)
      autocomplete.remove()
      autocompleteRef.current = null
    }
  }, [onError, onPlaceSelect, places])

  useEffect(() => {
    valueRef.current = value
    if (autocompleteRef.current) autocompleteRef.current.value = value?.name ?? ''
  }, [places, value])

  return <div ref={containerRef} />
}

export default LocationSelectorField
