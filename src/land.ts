/** Roads run from a camp through the bait turn and two building sites to the vault.
 * Points use an atlas of 100 by 100, independent of the window and orientation. */
export interface Spot {
    x: number
    y: number
}
export interface Road {
    readonly name: string
    readonly path: readonly Spot[]
    /** Seconds to reach the vault. A longer crossing means more time under fire. */
    readonly crossing: number
    /** How many will follow a scout home from the bait turn. */
    readonly following: number
}
function road(name: string, crossing: number, following: number, ...points: [number, number][]): Road {
    return { name, crossing, following, path: points.map(([x, y]) => ({ x, y })) }
}

export interface Country {
    readonly name: string
    readonly terrain: 'wood' | 'sea' | 'pass' | 'ice'
    readonly note: string
    readonly roads: readonly Road[]
    /** The road with the biggest band on each successive night. */
    readonly tide: string
    readonly pressure: number
}

export const MAPS: readonly Country[] = [
    {
        name: 'Lantern Wood',
        terrain: 'wood',
        note: 'Three forest paths. Watch for the rush at Pine.',
        roads: [
            road('Pine', 6.2, 12, [14, 14], [21, 31], [32, 28], [36, 46], [52, 52]),
            road('Peak', 5.6, 10, [86, 16], [72, 22], [78, 39], [63, 36], [52, 52]),
            road('Brook', 6, 11, [28, 87], [42, 80], [61, 83], [55, 68], [52, 52]),
        ],
        tide: 'BAACBCABACBCBA',
        pressure: 0,
    },
    {
        name: 'Saltwind Reach',
        terrain: 'sea',
        note: 'The short pier gives guns little time. The tide comes in pairs.',
        roads: [
            road('Pier', 4.6, 9, [84, 83], [65, 85], [57, 72], [64, 57], [48, 54]),
            road('Gull', 6.6, 14, [15, 15], [32, 17], [24, 32], [44, 35], [48, 54]),
            road('Reef', 5.7, 11, [14, 75], [25, 85], [39, 76], [29, 62], [48, 54]),
        ],
        tide: 'CCBBAACCBBCCAA',
        pressure: 0.25,
    },
    {
        name: 'Ember Pass',
        terrain: 'pass',
        note: 'The gorge brings fast raids. Ridge scouts draw the largest crowds.',
        roads: [
            road('Ridge', 6.8, 16, [84, 13], [66, 16], [54, 29], [68, 39], [50, 48]),
            road('Gorge', 4.5, 10, [15, 31], [23, 15], [37, 26], [30, 43], [50, 48]),
            road('Ash', 5.2, 12, [73, 86], [55, 80], [38, 85], [41, 66], [50, 48]),
        ],
        tide: 'CBABCBABCBAABA',
        pressure: 0.55,
    },
    {
        name: 'Frostmere',
        terrain: 'ice',
        note: 'Two swift approaches across the ice. Make each trail count.',
        roads: [
            road('Ice', 4.7, 12, [14, 84], [31, 78], [27, 62], [43, 64], [49, 47]),
            road('Spire', 6.3, 15, [14, 14], [29, 21], [47, 14], [37, 33], [49, 47]),
            road('Drift', 5, 11, [86, 72], [76, 54], [83, 36], [66, 34], [49, 47]),
        ],
        tide: 'ABCACCBAABCACB',
        pressure: 0.8,
    },
]

/** Interpolate along a road, passing exactly through each site. */
export function point(road: Road, t: number): Spot {
    const u = Math.max(0, Math.min(1, t)) * 4
    const i = Math.min(3, Math.floor(u))
    const f = u - i
    const a = road.path[Math.max(0, i - 1)]!
    const b = road.path[i]!
    const c = road.path[i + 1]!
    const d = road.path[Math.min(4, i + 2)]!
    const axis = (k: 'x' | 'y') =>
        b[k] +
        0.5 * f * (c[k] - a[k] + f * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + f * (3 * (b[k] - c[k]) + d[k] - a[k])))
    return { x: axis('x'), y: axis('y') }
}
