/**
 * When the text cards of the notes are up, and the slowdowns that go with them.
 *
 * A card is laid out inside a window: a stretch of one travel without a photo stop in it. Times in a window are video
 * time from its start; `lengthMs` of the window is its content time, and every slowdown makes it longer.
 */
import { NOTE_MAX_LEAD_SECONDS, NOTE_MIN_SHOWN_SECONDS, type TrailNote } from './notes'

/** How long slowing down takes, and speeding up again. */
export const NOTE_RAMP_MS = 1000
/** A card that would follow another one closer than this comes right after it. */
const NOTE_JOIN_GAP_MS = 1000
/** How long before the end of its display time the point has got to the place, at the least. */
const NOTE_LEAD_TAIL_MS = 500
const MIN_SHOWN_MS = NOTE_MIN_SHOWN_SECONDS * 1000
const MAX_LEAD_MS = NOTE_MAX_LEAD_SECONDS * 1000
const EPSILON_MS = 1e-6
const BISECTIONS = 50
/** Enough for a display time: 8 s down to a hundred-thousandth of a millisecond. */
const DURATION_BISECTIONS = 30
/** Less time than this is not worth looking for. */
const LEAST_GAIN_MS = 5e-3
/** Left over when a duration goes to the limit: rounding would leave the other cards no room. Less than that gain. */
const MARGIN_MS = 1e-3

/** A stretch of video in which the content runs slower: down, held, and up again. */
export interface SlowShape {
  durationMs: number;
  /** Share of the full speed while held. */
  rate: number;
  /** How long speeding up takes at the end; 0 when the video goes into a photo stop still slow. */
  releaseMs: number;
}

export interface NoteCard {
  note: TrailNote;
  startMs: number;
  durationMs: number;
}

/** A card to lay out: what it asks for, whatever the cards after it. */
interface Plan {
  note: TrailNote;
  /** Its display time. */
  fullMs: number;
  /** Of a place with several notes: its display time is given up last. */
  shared: boolean;
  /** Content time of the window at which the point gets to its place; null when that was before the window. */
  arrivalMs: number | null;
  /** When it comes up with nothing after it in the way; null for a card that runs into the photo after the window. */
  onTimeMs: number | null;
}

export interface WindowZone extends SlowShape {
  startMs: number;
}

/** Notes of one place that are still to be laid out in a window. */
export interface WindowGroup {
  notes: readonly TrailNote[];
  /**
   * 'place': at `contentMs` of the window. 'arrival': at the photo that ends the window, the cards end where it
   * begins. 'departure': of the photo before the window, the cards follow it.
   */
  kind: 'place' | 'arrival' | 'departure';
  contentMs: number;
  /** The place has several notes, in this window or across the photo. */
  shared: boolean;
}

export interface WindowLayout {
  cards: NoteCard[];
  zones: WindowZone[];
  /** Video time of the window. */
  lengthMs: number;
  /** Notes of an arrival that found no room before the photo. */
  deferred: TrailNote[];
  hidden: TrailNote[];
}

interface Window {
  /** Content time. */
  lengthMs: number;
  /** A photo stop ends the window. */
  photoAfter: boolean;
  rate: number;
  leadMs: number;
  /** Whether the window after the photo can show all of `notes`. */
  holds?: (notes: readonly TrailNote[]) => boolean;
}

/** The integral of smoothstep from 0 to `x` (0..1). */
function eased(x: number): number {
  return (x ** 3) - ((x ** 4) / 2)
}

/** Content time the slowdown has held back `elapsedMs` (video time) into it. */
export function getSlowLostMs({ durationMs, rate, releaseMs }: SlowShape, elapsedMs: number): number {
  const t = Math.min(durationMs, Math.max(0, elapsedMs))
  const slower = 1 - rate
  if (t <= NOTE_RAMP_MS) {
    return slower * NOTE_RAMP_MS * eased(t / NOTE_RAMP_MS)
  }
  const releaseStartMs = durationMs - releaseMs
  if (t <= releaseStartMs || releaseMs <= 0) {
    return slower * (t - (NOTE_RAMP_MS / 2))
  }
  const x = (t - releaseStartMs) / releaseMs
  return slower * (releaseStartMs - (NOTE_RAMP_MS / 2) + (releaseMs * (x - eased(x))))
}

/** The reverse: the video time into the slowdown at which `contentMs` of content have gone by. */
export function getSlowElapsedMs(shape: SlowShape, contentMs: number): number {
  return bisect(0, shape.durationMs, ms => ms - getSlowLostMs(shape, ms) < contentMs)
}

/** The last value from `low` to `high` for which `holds`, when it holds up to a point and not after. */
function bisect(low: number, high: number, holds: (value: number) => boolean, steps = BISECTIONS): number {
  let from = low
  let to = high
  for (let i = 0; i < steps; i++) {
    const middle = (from + to) / 2
    if (holds(middle)) {
      from = middle
    } else {
      to = middle
    }
  }
  return from
}

const endOf = (card: NoteCard) => card.startMs + card.durationMs
const isSlow = (card: NoteCard) => card.note.pacing === 'slow'

/** The slowdowns of the cards (slow ones that touch share one) and how long they make the window. */
function measure(cards: readonly NoteCard[], { lengthMs, photoAfter, rate }: Window) {
  const zones: WindowZone[] = []
  let touching = false
  for (const card of cards) {
    const previous = zones.at(-1)
    if (isSlow(card) && previous && touching && card.startMs - (previous.startMs + previous.durationMs) < EPSILON_MS) {
      previous.durationMs = endOf(card) - previous.startMs
    } else if (isSlow(card)) {
      zones.push({
        startMs: card.startMs,
        durationMs: card.durationMs,
        rate,
        releaseMs: NOTE_RAMP_MS,
      })
    }
    touching = isSlow(card)
  }
  const extraMs = (zone: WindowZone) => getSlowLostMs(zone, zone.durationMs)
  let videoMs = zones.reduce((total, zone) => total + extraMs(zone), lengthMs)
  const last = zones.at(-1)
  if (photoAfter && last) {
    const endMs = last.startMs + last.durationMs
    if (endMs > videoMs) {
      // It reaches into the photo stop: it speeds up in less time, or not at all.
      last.releaseMs = 0
      const held = videoMs - (getSlowLostMs({
        ...last,
        releaseMs: NOTE_RAMP_MS,
      }, last.durationMs)) + extraMs(last)
      last.releaseMs = Math.min(NOTE_RAMP_MS, Math.max(0, (2 * (held - endMs)) / (1 - rate)))
      videoMs = Math.min(held, Math.max(endMs, videoMs))
    }
  }
  return {
    zones,
    lengthMs: videoMs,
  }
}

function contentAt(zones: readonly WindowZone[], videoMs: number): number {
  return zones.reduce((contentMs, zone) => contentMs - getSlowLostMs(zone, videoMs - zone.startMs), videoMs)
}

/*
 * How a window is laid out. The order of the cards is given, and it takes three steps, none of which goes back on another:
 *
 * 1. On time (`planPlace`): when each card comes up, seen from those before it alone. A card may cut the one before
 *    down to 2 s, but not one of a shared place.
 * 2. Durations (`fillDurations`): from 2 s each, every card in turn gets as much of its display time as some layout of
 *    all of them has room for. Only then is a start chosen, so time that could be used is never left over.
 * 3. Starts (`arrange`): on time, but for the last cards when they would run out of the window. Those form a run, one
 *    right behind the other up to its end. A card that must come up early takes the ones before it along, uncut; so a
 *    card is cut only by one that comes up on time or later.
 */

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)

/** The first `plans` on time, up to a card at `nextMs`; one that ends less than 1 s before the next moves up to it. */
function leadIn(plans: readonly Plan[], durations: readonly number[], count: number, nextMs: number, joinNext: boolean): NoteCard[] {
  const cards = new Array<NoteCard>(count)
  let next = nextMs
  for (let i = count - 1; i >= 0; i--) {
    const onTimeMs = plans[i].onTimeMs!
    const gapMs = next - onTimeMs - durations[i]
    const joins = gapMs > 0 && gapMs < NOTE_JOIN_GAP_MS && (joinNext || i < count - 1)
    cards[i] = {
      note: plans[i].note,
      startMs: joins ? onTimeMs + gapMs : onTimeMs,
      durationMs: durations[i] + Math.min(0, gapMs),
    }
    next = cards[i].startMs
  }
  return cards
}

/** The earliest a card may come up after `previous` without moving it. */
const leastAfter = ({ shared, fullMs, onTimeMs }: Plan) => onTimeMs! + (shared ? fullMs : MIN_SHOWN_MS)

/** The cards of a place that is not the photo's after the window, behind `placed`. */
function planPlace(placed: readonly Plan[], { notes, kind, contentMs, shared }: WindowGroup, window: Window): Plan[] {
  const full = notes.map(note => note.seconds * 1000)
  const previous = placed.at(-1)
  const floorMs = previous ? leastAfter(previous) : 0
  let startMs = floorMs
  if (kind === 'place') {
    const placedMs = placed.map(plan => plan.fullMs)
    const leadMs = Math.min(window.leadMs, full[0] - NOTE_LEAD_TAIL_MS)
    const arrivesAfter = (ms: number) => {
      const cards = [
        ...leadIn(placed, placedMs, placed.length, ms, false),
        ...follow(notes, full, ms),
      ]
      const { zones } = measure(cards, {
        ...window,
        photoAfter: false,
      })
      return contentAt(zones, ms + leadMs) < contentMs
    }
    if (arrivesAfter(floorMs)) {
      startMs = bisect(floorMs, contentMs + sum(placedMs) + sum(full), arrivesAfter)
    }
    const previousEndMs = previous ? previous.onTimeMs! + previous.fullMs : -Infinity
    if (startMs > previousEndMs && startMs < previousEndMs + NOTE_JOIN_GAP_MS) {
      startMs = previousEndMs
    }
  }
  return notes.map((note, i) => ({
    note,
    fullMs: full[i],
    shared,
    arrivalMs: kind === 'departure' ? null : contentMs,
    onTimeMs: startMs + sum(full.slice(0, i)),
  }))
}

/** The cards of `notes` one right behind the other from `startMs`. */
function follow(notes: readonly TrailNote[], durations: readonly number[], startMs: number): NoteCard[] {
  let at = startMs
  return notes.map((note, i) => {
    const card = {
      note,
      startMs: at,
      durationMs: durations[i],
    }
    at += durations[i]
    return card
  })
}

/** The cards of `plans` up for `durations`, or less where the next one comes up on time; null without room for them. */
function arrange(plans: readonly Plan[], durations: readonly number[], window: Window): NoteCard[] | null {
  if (!plans.length) {
    return []
  }
  const notes = plans.map(plan => plan.note)
  const arrival = plans.findIndex(plan => plan.onTimeMs === null)
  /** Beyond any start with room. */
  const farMs = window.lengthMs + sum(plans.map(plan => plan.fullMs)) + sum(durations)
  /** The cards from `first` on in a run from `startMs`, those before it on time. */
  const withRun = (first: number, startMs: number) => [
    ...leadIn(plans, durations, first, startMs, first !== arrival),
    ...follow(notes.slice(first), durations.slice(first), startMs),
  ]
  /** How much of the window is left behind the run. */
  const spareMs = (cards: readonly NoteCard[]) => measure(cards, window).lengthMs - endOf(cards.at(-1)!)
  const isInside = (cards: readonly NoteCard[]) => spareMs(cards) >= -EPSILON_MS
  const withinLead = (cards: readonly NoteCard[]) => {
    const { zones } = measure(cards, window)
    return cards[0].startMs >= -EPSILON_MS && cards.every((card, i) => {
      const { arrivalMs } = plans[i]
      return arrivalMs === null || contentAt(zones, card.startMs + MAX_LEAD_MS) >= arrivalMs - EPSILON_MS
    })
  }
  const checked = (cards: NoteCard[]) => (withinLead(cards) ? cards : null)
  /** The latest start of the run inside the window. */
  const latest = (first: number, lowMs: number) => bisect(lowMs, farMs, ms => isInside(withRun(first, ms)))

  for (let first = arrival < 0 ? plans.length - 1 : arrival; ; first--) {
    const { onTimeMs } = plans[first]
    if (arrival < 0) {
      const onTime = withRun(first, onTimeMs!)
      if (isInside(onTime)) {
        if (withinLead(onTime)) {
          return onTime
        }
        // Too early for its longest lead, by closing the gap to the card before: later instead, that card with it.
        const lastMs = latest(first, onTimeMs!)
        const last = withRun(first, lastMs)
        if (withinLead(last)) {
          return withRun(first, lastMs - bisect(0, lastMs - onTimeMs!, ms => withinLead(withRun(first, lastMs - ms))))
        }
        if (first === 0 || spareMs(last) < LEAST_GAIN_MS) {
          return null
        }
        // Any later it would come loose from the card before, which has to be part of the run.
        continue
      }
    }
    // As far back as it goes, clear of the cards before it. Only a slow card can go into the photo still slow.
    const far = withRun(first, farMs)
    const startMs = farMs - endOf(far.at(-1)!) + measure(far, {
      ...window,
      photoAfter: window.photoAfter && isSlow(far.at(-1)!),
    }).lengthMs
    if (first === 0) {
      return checked(withRun(0, startMs))
    }
    const previous = plans[first - 1]
    const apartMs = first === arrival ? EPSILON_MS : NOTE_JOIN_GAP_MS
    if (startMs >= previous.onTimeMs! + durations[first - 1] + apartMs) {
      return checked(withRun(first, startMs))
    }
    if (arrival >= 0) {
      // It is on time, so it may cut the card before. Slowdowns that touch make the window longer: the run can end up
      // short of the photo, and then takes that card along.
      const lowMs = onTimeMs ?? (previous.onTimeMs! + (previous.shared ? durations[first - 1] : MIN_SHOWN_MS))
      if (isInside(withRun(first, lowMs))) {
        const cards = withRun(first, latest(first, lowMs))
        if (spareMs(cards) < LEAST_GAIN_MS && withinLead(cards)) {
          return cards
        }
      }
    }
  }
}

const shortest = (plans: readonly Plan[]) => plans.map(() => MIN_SHOWN_MS)

/** How long each card can be up. Those of shared places first, in order; then the others, from the last one back. */
function fillDurations(plans: readonly Plan[], window: Window): number[] {
  const full = plans.map(plan => plan.fullMs)
  if (arrange(plans, full, window)) {
    return full
  }
  const indexes = plans.map((_, i) => i)
  const order = [
    ...indexes.filter(i => plans[i].shared),
    ...indexes.filter(i => !plans[i].shared).reverse(),
  ]
  return order.reduce<number[]>((durations, i) => {
    const withDuration = (ms: number) => durations.map((value, j) => (j === i ? ms : value))
    const hasRoom = (ms: number) => arrange(plans, withDuration(ms), window) !== null
    if (hasRoom(full[i])) {
      return withDuration(full[i])
    }
    // Once the room is used up, it is for all that follow.
    return hasRoom(MIN_SHOWN_MS + LEAST_GAIN_MS)
      ? withDuration(bisect(MIN_SHOWN_MS, full[i], hasRoom, DURATION_BISECTIONS) - MARGIN_MS)
      : durations
  }, shortest(plans))
}

const hasRoomFor = (plans: readonly Plan[], window: Window) => arrange(plans, shortest(plans), window) !== null

/**
 * The notes of a photo's place go before it in order, as long as all of them there play in full; the rest follow the
 * photo. A first note only needs 2 s. More stay before, shortened, when there is no room for them after it.
 */
function planArrival(placed: readonly Plan[], { notes, contentMs, shared }: WindowGroup, window: Window): Plan[] {
  const own = notes.map((note): Plan => ({
    note,
    fullMs: note.seconds * 1000,
    shared,
    arrivalMs: contentMs,
    onTimeMs: null,
  }))
  const withFirst = (count: number) => [...placed, ...own.slice(0, count)]
  const isInFull = (count: number) => (
    fillDurations(withFirst(count), window).slice(placed.length).every((ms, i) => ms >= own[i].fullMs - EPSILON_MS)
  )
  let most = 0
  while (most < own.length && hasRoomFor(withFirst(most + 1), window)) {
    most++
  }
  let count = Math.min(1, most)
  while (count < most && isInFull(count + 1)) {
    count++
  }
  while (count < most && window.holds && !window.holds(notes.slice(count))) {
    count++
  }
  return own.slice(0, count)
}

/** The cards and slowdowns of one window; `groups` in route order. */
export function layoutNoteWindow(groups: readonly WindowGroup[], window: Window): WindowLayout {
  let plans: Plan[] = []
  const deferred: TrailNote[] = []
  const hidden: TrailNote[] = []
  for (const group of groups) {
    let added: Plan[]
    if (group.kind === 'arrival') {
      added = planArrival(plans, group, window)
      deferred.push(...group.notes.slice(added.length))
    } else {
      const own = planPlace(plans, group, window)
      let count = 0
      while (count < own.length && hasRoomFor([...plans, ...own.slice(0, count + 1)], window)) {
        count++
      }
      added = own.slice(0, count)
      hidden.push(...group.notes.slice(count))
    }
    plans = [...plans, ...added]
  }
  const cards = arrange(plans, fillDurations(plans, window), window) ?? []
  return {
    cards,
    ...measure(cards, window),
    deferred,
    hidden,
  }
}

/** The card on screen at `videoMs`. */
export function getNoteCardAt({ cards = [] }: { cards?: readonly NoteCard[]; }, videoMs: number): NoteCard | null {
  return cards.find(card => videoMs >= card.startMs && videoMs < card.startMs + card.durationMs) ?? null
}
