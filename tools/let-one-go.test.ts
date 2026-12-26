import assert from 'node:assert/strict'
import test from 'node:test'

import { MAPS, point } from '../src/land.ts'
import {
    NIGHTS,
    RULES,
    bands,
    begin,
    build,
    carrying,
    emptyPlan,
    forecast,
    over,
    position,
    stock,
} from '../src/raid.ts'
import { play, choose, options } from './bot.ts'

test('the same seed and choices replay on every map', () => {
    for (const map of MAPS) {
        const s = begin(map, 7)
        assert.equal(map.tide.length, NIGHTS)
        assert.deepEqual(play(s, 'random'), play(begin(map, 7), 'random'))
        for (const road of map.roads) {
            for (const [j, spot] of road.path.entries()) assert.deepEqual(point(road, j / 4), spot)
            assert.deepEqual(road.path.at(-1), map.roads[0]!.path.at(-1))
        }
    }
})

test('the scout takes one real crate, teaches the turn, then the trail fades even if the bait moves', () => {
    const start = begin(MAPS[0]!, 7)
    const plan = { ...emptyPlan(), posts: start.map.roads.map(() => [null, 'gun'] as const) }
    const { roads, next } = forecast(start, { ...plan, bait: 0 })
    assert.equal(next.crates, RULES.crates - 1 - roads.reduce((s, r) => s + r.lost, 0))
    const followers = roads[0]!.band.road.following
    assert.equal(next.trails[0]!.away, followers)
    const later = forecast(next, { ...plan, bait: 1 }).next
    assert.equal(later.trails[0]!.away, Math.floor(followers / 2))
    assert.equal(forecast(later, plan).next.trails[0]!.away, 0)
    assert.equal(forecast(next, { ...plan, bait: 0 }).next.trails[0]!.away, followers)
    const bare = forecast(start, emptyPlan())
    assert.equal(bare.next.crates, 0)
    assert.equal(bare.next.trails[0]!.extra, 3)
    assert.ok(over(bare.next))
})

test('gun and wall limits apply equally when moving and removing pieces', () => {
    let plan = emptyPlan()
    for (let i = 0; i < 3; i++) plan = build(plan, i, 0, 'gun')
    assert.equal(stock(plan, 'gun'), 0)
    assert.equal(build(plan, 0, 1, 'gun'), plan)
    plan = build(build(plan, 0, 1, 'wall'), 1, 1, 'wall')
    assert.equal(plan.posts[0]![1], null)
    assert.equal(plan.posts[1]![1], 'wall')
    assert.equal(stock(build(plan, 0, 0, 'wall'), 'gun'), 1)
})

test('playback accounts for every shot and crate exactly as forecast', () => {
    let recovered = 0
    for (const map of MAPS) {
        let state = begin(map, 5)
        while (!over(state)) {
            const plan = choose(state, 'think')
            const { roads, next, duration } = forecast(state, plan)
            let spent = 0
            for (const [i, r] of roads.entries()) {
                assert.equal(r.trips.length, r.band.total)
                const last = [-Infinity, -Infinity]
                for (const t of r.trips) {
                    assert.ok(t.end <= duration)
                    const at = position(r, t, t.end)
                    if (t.gun !== null) {
                        assert.equal(r.posts[t.gun], 'gun')
                        assert.ok(Math.abs(at - (0.5 + t.gun * 0.25)) <= RULES.range + 1e-8)
                        assert.ok(t.end - last[t.gun]! >= RULES.reload - 1e-8)
                        last[t.gun] = t.end
                        if (carrying(r, t, t.end)) recovered++
                    } else {
                        assert.equal(at, 0)
                        if (t.fate === 'vault' || t.fate === 'bait') spent++
                    }
                }
                assert.equal(next.trails[i]!.extra, Math.min(3, r.trips.filter((t) => t.fate === 'vault').length))
                if (!over(next)) {
                    const nextBand = bands(next)[i]!
                    assert.equal(nextBand.threat, Math.max(0, nextBand.total - next.trails[i]!.away))
                }
            }
            assert.equal(next.crates, Math.max(0, state.crates - spent))
            state = next
        }
    }
    assert.ok(recovered > 0)
})

test('two nights of planning beat automatic bait and refusing every scout', () => {
    const openings = new Set()
    for (const map of MAPS) {
        const games = Array.from({ length: 10 }, (_, i) => begin(map, i + 1))
        const total = (p: Parameters<typeof play>[1]) => games.reduce((n, s) => n + play(s, p).crates, 0)
        assert.ok(total('think') > Math.max(total('first'), total('random'), total('none')) + 40, map.name)
        const s = games[0]!
        openings.add(choose(s, 'think').bait)
        for (const o of options(s)) {
            assert.deepEqual(o.next, forecast(s, o.plan).next)
            assert.ok(stock(o.plan, 'wall') >= 0 && stock(o.plan, 'gun') >= 0)
        }
    }
    assert.ok(openings.size >= 3)
})

test('a rout ends as the last crate escapes', () => {
    for (const crates of [1, 5, 20]) {
        const state = { ...begin(MAPS[0]!, 1), crates }
        const night = forecast(state, { ...emptyPlan(), bait: 0 })
        const home = night.roads.flatMap((r) => r.trips).filter((t) => t.end <= night.duration)
        assert.equal(night.next.crates, 0)
        assert.equal(home.filter((t) => t.fate === 'vault' || t.fate === 'bait').length, crates)
        assert.equal(
            night.stolen.reduce((a, b) => a + b, 0),
            crates - 1,
        )
    }
})

test('a theft changes only the road its carrier teaches', () => {
    const s = begin(MAPS[1]!, 12)
    const initial = bands(s)
    const trails = s.trails.map((m, i) => ({ ...m, extra: i === 0 ? 3 : 0 }))
    const next = bands({ ...s, trails })
    assert.equal(next[0]!.total, initial[0]!.total + 3)
    assert.deepEqual(next.slice(1), initial.slice(1))
})
