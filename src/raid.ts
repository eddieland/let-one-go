/**
 * A night has no input once it starts. Resolve each raider's journey in order of
 * arrival. The forecast, the animated night and the bot use the same events.
 */
import type { Country, Road } from './land.ts'
import { createRng } from './rng.ts'

export const NIGHTS = 14
export const RULES = { crates: 20, guns: 3, walls: 1, reload: 1.48, climb: 2.4, range: 0.245, companions: 2 } as const
export type Kind = 'gun' | 'wall'
export type Site = Kind | null
export type Pair = readonly [Site, Site]
export interface Plan {
    readonly bait: number | null
    readonly posts: readonly Pair[]
}
export function emptyPlan(): Plan {
    return {
        bait: null,
        posts: [
            [null, null],
            [null, null],
            [null, null],
        ],
    }
}
export interface Memory {
    /** Number led away this night and the next, even if the bait moves. */
    readonly away: number
    readonly fading: number
    /** Extra raiders who heard about the vault from successful thieves. */
    readonly extra: number
}
export interface State {
    readonly map: Country
    readonly seed: number
    readonly night: number
    readonly crates: number
    readonly trails: readonly Memory[]
}
export function begin(map: Country, seed: number): State {
    return {
        map,
        seed,
        night: 0,
        crates: RULES.crates,
        trails: map.roads.map(() => ({ away: 0, fading: 0, extra: 0 })),
    }
}

export interface Band {
    readonly road: Road
    readonly total: number
    readonly away: number
    readonly threat: number
    readonly starts: readonly { start: number; order: number }[]
}
/** Packs change sides with the tide, even when the player keeps the same defences.
 * The seed determines their spacing and strength, never the outcome of a hit. */
export function bands(state: State): Band[] {
    const { seed, map, night } = state
    const rng = createRng(seed).fork('night ' + night)
    const lead = map.tide.charCodeAt(night) - 65
    const second = (lead + (rng.chance(0.5) ? 1 : 2)) % 3
    return map.roads.map((road, i) => {
        const trail = state.trails[i]!
        const opening = map.terrain === 'wood' && night === 0
        const size = i === lead ? 18 : i === second ? 14 : 11
        const total =
            Math.round((opening && i !== lead ? size - 4 : size) + map.pressure + night * 0.16 + rng.range(-1.5, 1.5)) +
            trail.extra
        const away = Math.min(total, trail.away)
        const delay = i * 0.52
        const packRng = rng.fork(road.name)
        const starts = Array.from({ length: total }, (_, j) => {
            const pack = j % 4
            return { start: 0.25 + delay + pack * 5.1 + Math.floor(j / 4) * 0.28 + packRng.range(0, 0.15), order: j }
        }).sort((a, b) => a.start - b.start)
        return { road, total, away, threat: total - away, starts }
    })
}

export type Fate = 'shot' | 'bait' | 'empty' | 'vault'
export interface Journey {
    readonly start: number
    readonly end: number
    readonly fate: Fate
    /** Index of the gun that took the shot, if any. */
    readonly gun: number | null
}
export interface Result {
    readonly band: Band
    readonly posts: Pair
    readonly trips: readonly Journey[]
    readonly lost: number
    readonly baitHome: boolean
    readonly memory: Memory
}

const station = (index: number) => (index === 0 ? 0.5 : 0.75)
/** Walls slow both the outward and the return journey. Time is symmetric either side of a grab. */
function travel(road: Road, wall: number, distance: number): number {
    const delay = wall < 0 ? 0 : Math.min(1, Math.max(0, (distance - station(wall) + 0.05) / 0.1))
    return distance * road.crossing + RULES.climb * delay
}

export function position(result: Result, trip: Journey, now: number): number {
    const { road } = result.band
    const elapsed = now - trip.start
    const wall = result.posts.indexOf('wall')
    const returning = trip.fate === 'shot' ? 2 * travel(road, wall, 1) - elapsed : trip.end - now
    const time = Math.min(elapsed, returning)
    if (wall < 0) return time / road.crossing
    const edge = station(wall) - 0.05
    const slowed = Math.max(
        0,
        Math.min(RULES.climb, ((time - edge * road.crossing) * RULES.climb) / (RULES.climb + 0.1 * road.crossing)),
    )
    return (time - slowed) / road.crossing
}

/** Reserve a gun's next available shot inside either pass through its range.
 * Earlier arrivals have priority. A thief killed on the way home leaves no trail. */
export function resolve(band: Band, posts: Pair, bait: boolean): Result {
    const { road, threat } = band
    const wall = posts.indexOf('wall')
    const time = (d: number) => travel(road, wall, d)
    const roundTrip = 2 * time(1)
    const guns = posts.flatMap((kind, i) => {
        if (kind !== 'gun') return []
        const enter = time(station(i) - RULES.range)
        const exit = time(Math.min(1, station(i) + RULES.range))
        return [{ i, enter, exit, ready: 0 }]
    })
    let lost = 0
    const baitHome = bait && threat > 0
    const trips = band.starts.map(({ start, order }): Journey => {
        // Spread followers among the packs, so even a small remaining force comes in waves.
        if (order >= threat || (bait && order <= RULES.companions)) {
            return {
                start,
                end: start + 2 * time(0.25),
                fate: bait && order === 0 && threat > 0 ? 'bait' : 'empty',
                gun: null,
            }
        }
        let best = start + roundTrip
        let chosen = null
        for (const gun of guns) {
            let shot = Math.max(start + gun.enter, gun.ready)
            if (shot > start + gun.exit) shot = Math.max(start + roundTrip - gun.exit, gun.ready)
            if (shot <= start + roundTrip - gun.enter && shot < best) {
                best = shot
                chosen = gun
            }
        }
        if (chosen) {
            chosen.ready = best + RULES.reload
            return { start, end: best, fate: 'shot', gun: chosen.i }
        }
        lost++
        return { start, end: best, fate: 'vault', gun: null }
    })
    const taught = baitHome ? road.following : 0
    const memory = { away: taught, fading: Math.floor(taught / 2), extra: Math.min(3, lost) }
    return { band, posts, trips, lost, baitHome, memory }
}

export function dawn(state: State, results: readonly Result[]): State {
    const spent = results.reduce((sum, r) => sum + r.lost + Number(r.baitHome), 0)
    const trails = results.map((r, i) => ({ ...r.memory, away: Math.max(r.memory.away, state.trails[i]!.fading) }))
    return { ...state, night: state.night + 1, crates: Math.max(0, state.crates - spent), trails }
}

export const over = (state: State): boolean => state.crates === 0 || state.night >= NIGHTS

export function forecast(state: State, plan: Plan) {
    const roads = bands(state).map((band, i) => resolve(band, plan.posts[i]!, plan.bait === i))
    const next = dawn(state, roads)
    const trips = roads.flatMap((r) => r.trips)
    // When the last carrier makes it home, the vault has fallen. Later
    // arrivals still describe pressure on that road, but cannot steal again.
    const emptyAt = trips
        .filter((t) => t.fate === 'vault' || t.fate === 'bait')
        .map((t) => t.end)
        .sort((a, b) => a - b)[state.crates - 1]
    const duration = emptyAt ?? Math.max(...trips.map((t) => t.end)) + 0.55
    const stolen = roads.map((r) => r.trips.filter((t) => t.fate === 'vault' && t.end <= duration).length)
    return { roads, next, duration, stolen }
}

export type Night = ReturnType<typeof forecast>

/** A caught carrier gives the crate back. Only arrivals home count against the vault. */
export function carrying(result: Result, trip: Journey, now: number): boolean {
    const far = trip.fate === 'bait' || trip.fate === 'empty' ? 0.25 : 1
    return now - trip.start >= travel(result.band.road, result.posts.indexOf('wall'), far)
}

export function stock(plan: Plan, kind: Kind): number {
    return (kind === 'gun' ? RULES.guns : RULES.walls) - plan.posts.flat().filter((site) => site === kind).length
}

/** Tapping an occupied post removes it. The single wall can also move directly. */
export function build(plan: Plan, road: number, slot: number, kind: Kind): Plan {
    const posts = plan.posts.map((pair) => [...pair] as [Site, Site])
    const pair = posts[road]
    if (!pair || pair[slot] === undefined) return plan
    if (pair[slot]) {
        pair[slot] = null
    } else {
        if (kind === 'gun' && !stock(plan, kind)) return plan
        if (kind === 'wall') {
            for (const sites of posts) {
                const previous = sites.indexOf('wall')
                if (previous !== -1) sites[previous] = null
            }
        }
        pair[slot] = kind
    }
    return { ...plan, posts }
}
