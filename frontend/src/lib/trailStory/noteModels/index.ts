/** The models of every note icon: the ten drawn first, and the rest by category. */
import { type ModelShape, NOTE_MODELS } from '../noteMarkerModels'
import { FACILITIES_MODELS } from './facilities'
import { MOOD_MODELS } from './mood'
import { SAFETY_MODELS } from './safety'
import { SPORTS_MODELS } from './sports'
import { TERRAIN_MODELS } from './terrain'
import { TRANSPORT_MODELS } from './transport'
import { WATER_MODELS } from './water'
import { WILDLIFE_MODELS } from './wildlife'

/** The ten common ones, then a set for each category; an id is in one of these only. */
export const NOTE_MODEL_SETS: readonly Readonly<Record<string, readonly ModelShape[]>>[] = [
  NOTE_MODELS,
  TERRAIN_MODELS,
  FACILITIES_MODELS,
  WATER_MODELS,
  SAFETY_MODELS,
  TRANSPORT_MODELS,
  SPORTS_MODELS,
  WILDLIFE_MODELS,
  MOOD_MODELS,
]

/** By icon id. */
export const ALL_NOTE_MODELS: Readonly<Record<string, readonly ModelShape[]>> = Object.fromEntries(
  NOTE_MODEL_SETS.flatMap(models => Object.entries(models)),
)
