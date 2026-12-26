/** Each policy gets the same gunner, who minimizes tonight's losses with legal placements.
 * Only the decision of which scout to let go differs. */
import { pathToFileURL } from 'node:url'

import { MAPS } from '../src/land.ts'
import { bands, begin, dawn, forecast, over, resolve, RULES } from '../src/raid.ts'
import type { State, Plan, Pair, Result } from '../src/raid.ts'
import { createRng } from '../src/rng.ts'

const pairs: Pair[] = [
    [null, null],
    ['gun', null],
    [null, 'gun'],
    ['gun', 'gun'],
    ['wall', 'gun'],
    ['gun', 'wall'],
]
const count = (pair: Pair, kind: string) => pair.filter((k) => k === kind).length
const builds = pairs.flatMap((a, i) =>
    pairs.flatMap((b, j) =>
        pairs.flatMap((c, k) => {
            const all = [a, b, c]
            return all.reduce((n, p) => n + count(p, 'gun'), 0) === RULES.guns &&
                all.reduce((n, p) => n + count(p, 'wall'), 0) <= RULES.walls
                ? [[i, j, k] as const]
                : []
        }),
    ),
)

export function options(state: State) {
    const tonight = bands(state)
    const variants = tonight.map((band) =>
        [false, true].map((bait) => pairs.map((posts) => resolve(band, posts, bait))),
    )
    const scouts = [...tonight.keys()].filter((i) => tonight[i]!.threat > 0)
    return [null, ...scouts].map((bait) => {
        const cache = variants.map((road, i) => road[Number(i === bait)]!)
        let best: Result[] = []
        let least = Infinity
        for (const [a, b, c] of builds) {
            const rows = [cache[0]![a]!, cache[1]![b]!, cache[2]![c]!]
            const loss = rows.reduce((n, r) => n + r.lost, 0)
            if (loss < least) {
                least = loss
                best = rows
            }
        }
        const plan: Plan = { bait, posts: best.map((r) => r.posts) }
        return { plan, next: dawn(state, best), loss: least + Number(best.some((r) => r.baitHome)) }
    })
}

export const POLICIES = ['none', 'first', 'random', 'think'] as const
export type Policy = (typeof POLICIES)[number]

export function choose(state: State, policy: Policy): Plan {
    const choices = options(state)
    if (policy === 'none') return choices[0]!.plan
    if (policy === 'first') return (choices[1] ?? choices[0]!).plan
    if (policy === 'random') {
        const rng = createRng(state.seed).fork('bait ' + state.night)
        const pick = 1 + Math.floor(rng.next() * (choices.length - 1))
        return (choices[pick] ?? choices[0]!).plan
    }
    let best = choices[0]!
    let least = Infinity
    for (const choice of choices) {
        const tomorrow = over(choice.next) ? 0 : Math.min(...options(choice.next).map((c) => c.loss))
        // Prefer the cheaper first move on a tie. Never choose a defeat to avoid paying tomorrow.
        const score = choice.loss + tomorrow + choice.loss / 100 + (choice.next.crates === 0 ? 100 : 0)
        if (score < least) {
            least = score
            best = choice
        }
    }
    return best.plan
}

export function play(state: State, policy: Policy) {
    const choices: string[] = []
    let time = 0
    while (!over(state)) {
        const plan = choose(state, policy)
        choices.push(plan.bait === null ? '-' : 'ABC'[plan.bait]!)
        const night = forecast(state, plan)
        time += night.duration
        state = night.next
    }
    return { crates: state.crates, choices: choices.join(''), time }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
    const games = Number(process.argv[2] ?? 30)
    if (!Number.isSafeInteger(games) || games < 1) throw new Error('Expected a positive number of seeds')
    console.log('Wins, mean crates left, mean time in raids at 1×, then seed 1 by night.')
    console.log('A/B/C = roads in forecast order. A dash saves the bait.')
    for (const map of MAPS) {
        console.log(map.name)
        for (const policy of POLICIES) {
            const runs = Array.from({ length: games }, (_, i) => play(begin(map, i + 1), policy))
            const kept = runs.reduce((sum, r) => sum + r.crates, 0)
            const wins = runs.filter((r) => r.crates > 0).length
            const time = runs.reduce((sum, r) => sum + r.time, 0)
            console.log(
                policy,
                wins + '/' + games,
                (kept / games).toFixed(2),
                'crates',
                Math.round(time / games) + 's',
                runs[0]?.choices,
            )
        }
    }
}
