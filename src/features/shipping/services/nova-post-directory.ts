import { z } from 'zod'
import { Carrier, DeliveryKind } from '@/db/enums'
import type {
  LocatedPickupPoint,
  PickupDirectory,
  PickupPointsResult,
  PickupQuery,
  Settlement,
  Street,
  StreetCandidate,
} from '@/features/shipping/model/pickup-directory'
import {
  matchStreet,
  streetLookupTerm,
  streetSearchTerm,
} from '@/features/shipping/model/street-match'
import { pickupPointRepository } from '@/features/shipping/repository/pickup-point-repository'
import { CarrierUnavailableError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { isNovaPostConfigured, novaPoshtaCall } from '@/lib/nova-post'

const SETTLEMENT_LIMIT = '20'
const STREET_LIMIT = '20'
// Every street starting with the looked-up word: a common name («Шевченка»)
// has a dozen across a city's districts and types.
const STREET_LOOKUP_LIMIT = '100'
const MIN_STREET_SEARCH_LENGTH = 2
const MAX_POINTS = 60
const MIN_SEARCH_LENGTH = 3

// Their responses are external data, so they are parsed rather than trusted.
const SettlementSearchSchema = z.array(
  z.object({
    Addresses: z
      .array(
        z.object({
          Ref: z.string(),
          Present: z.string(),
          MainDescription: z.string(),
          SettlementTypeCode: z.string(),
          DeliveryCity: z.string(),
          Warehouses: z.coerce.number(),
        }),
      )
      .default([]),
  }),
)

const StreetSchema = z.array(
  z.object({
    Ref: z.string().min(1),
    Description: z.string(),
    StreetsType: z.string().default(''),
  }),
)

const SettlementStreetSearchSchema = z.array(
  z.object({
    Addresses: z
      .array(
        z.object({
          SettlementStreetRef: z.string().min(1),
          SettlementStreetDescription: z.string(),
          StreetsTypeDescription: z.string().default(''),
        }),
      )
      .default([]),
  }),
)

export const novaPostDirectory: PickupDirectory = {
  carrier: Carrier.NovaPost,

  // Their search already puts the city before its namesake villages and
  // understands Russian spellings ("Киев" finds Київ).
  async findSettlements(_country: string, search: string): Promise<Settlement[]> {
    // Not configured is not "nothing found": the checkout has to say the list
    // is unavailable and offer the courier instead.
    if (!isNovaPostConfigured()) throw new CarrierUnavailableError(Carrier.NovaPost, 0)
    if (search.trim().length < MIN_SEARCH_LENGTH) return []

    const data = await novaPoshtaCall('Address', 'searchSettlements', {
      CityName: search.trim(),
      Limit: SETTLEMENT_LIMIT,
      Page: '1',
    })

    const [first] = SettlementSearchSchema.parse(data)
    return (first?.Addresses ?? [])
      .filter((entry) => entry.Warehouses > 0 && entry.DeliveryCity !== '')
      .map((entry) => ({
        ref: entry.DeliveryCity,
        addressRef: entry.Ref || null,
        name: `${entry.SettlementTypeCode} ${entry.MainDescription}`,
        region: entry.Present.split(', ').slice(1).join(', ') || null,
      }))
  },

  // Read from the local copy (nova-post-directory-sync): their directory
  // method allows about one call a second per key.
  async findPickupPoints(query: PickupQuery): Promise<PickupPointsResult> {
    if (query.kind === DeliveryKind.Courier || !query.settlementRef) {
      return { points: [], hiddenByWeight: 0 }
    }

    const filter = {
      carrier: Carrier.NovaPost,
      settlementRef: query.settlementRef,
      kind: query.kind,
      search: query.search,
      parcelWeightGrams: query.parcelWeightGrams,
    }
    const [points, hiddenByWeight] = await Promise.all([
      pickupPointRepository.findInSettlement(filter, MAX_POINTS),
      pickupPointRepository.countTooSmall(filter),
    ])

    // An empty copy is an outage the checkout must show as one — it then
    // offers the courier — rather than "no branches in this city".
    const isEmptyAnswer = points.length === 0 && hiddenByWeight === 0
    if (isEmptyAnswer && !(await pickupPointRepository.hasAny(Carrier.NovaPost))) {
      logger.error('Pick-up point copy is empty; run the directory sync')
      throw new CarrierUnavailableError(Carrier.NovaPost, 0)
    }
    return { points, hiddenByWeight }
  },

  findPickupPoint(ref: string): Promise<LocatedPickupPoint | null> {
    return pickupPointRepository.findByRef(Carrier.NovaPost, ref)
  },
  findPickupPointsByRefs(refs: readonly string[]): Promise<LocatedPickupPoint[]> {
    return pickupPointRepository.findByRefs(Carrier.NovaPost, refs)
  },
  // The settlement directory: it finds a street by any word of its name and
  // by a former name, where the courier directory wants the exact start
  // (owner, 30.11.2026: «улицу нужно заполнять просто»).
  async findStreets(addressRef: string, search: string): Promise<StreetCandidate[]> {
    if (!isNovaPostConfigured()) throw new CarrierUnavailableError(Carrier.NovaPost, 0)
    const term = streetSearchTerm(search)
    if (term.length < MIN_STREET_SEARCH_LENGTH) return []

    const data = await novaPoshtaCall('Address', 'searchSettlementStreets', {
      SettlementRef: addressRef,
      StreetName: term,
      Limit: STREET_LIMIT,
    })
    const [first] = SettlementStreetSearchSchema.parse(data)
    return (first?.Addresses ?? []).map((street) => ({
      key: street.SettlementStreetRef,
      name: [street.StreetsTypeDescription, street.SettlementStreetDescription]
        .filter(Boolean)
        .join(' '),
      description: street.SettlementStreetDescription,
      typeLabel: street.StreetsTypeDescription,
    }))
  },

  // The two directories number streets differently, and a waybill's address
  // takes the courier directory's id: the picked street is looked up there by
  // its name and type.
  async resolveStreet(cityRef: string, candidate: StreetCandidate): Promise<Street | null> {
    if (!isNovaPostConfigured()) throw new CarrierUnavailableError(Carrier.NovaPost, 0)
    const term = streetLookupTerm(candidate.description)
    if (term === '') return null

    const data = await novaPoshtaCall('Address', 'getStreet', {
      CityRef: cityRef,
      FindByString: term,
      Limit: STREET_LOOKUP_LIMIT,
      Page: '1',
    })
    const entries = StreetSchema.parse(data).map((street) => ({
      ref: street.Ref,
      description: street.Description,
      typeLabel: street.StreetsType,
    }))
    const match = matchStreet(candidate, entries)
    return match ? { ref: match.ref, name: candidate.name } : null
  },
}
