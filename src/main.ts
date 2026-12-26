import { el } from './dom.ts'
import { icon, mark } from './icons.ts'
import { MAPS, point } from './land.ts'
import type { Spot } from './land.ts'
import { Picture } from './picture.ts'
import { begin, bands, build, forecast, NIGHTS, over, RULES, stock, position } from './raid.ts'
import type { Kind, Night, Plan, State } from './raid.ts'
import { Sound } from './sound.ts'

import './style.css'

const byId = (id: string) => document.getElementById(id)!
const button = (id: string) => byId(id) as HTMLButtonElement
const go = button('go')
const targets = byId('targets')
const dialog = document.querySelector('dialog')!
const picture = new Picture(byId('field') as HTMLCanvasElement, byId('moving') as HTMLCanvasElement)
const sound = new Sound()
const query = new URLSearchParams(location.search)
const seed =
    Number.isSafeInteger(Number(query.get('seed'))) && query.has('seed')
        ? Number(query.get('seed'))
        : crypto.getRandomValues(new Uint32Array(1))[0]! % 100000
let mapIndex = 0
let state: State
let plan: Plan
let preview: Night
let last: Night | null = null
let tool: Kind = 'gun'
let elapsed: number | null = null
let paused = false
let speed = 1
let previous = 0
let clock = 0
let note = ''
const undo: Plan[] = []
const sites: HTMLButtonElement[][] = []
const rows: HTMLButtonElement[] = []
const camps: HTMLButtonElement[] = []
const labels: HTMLElement[] = []
const day = () => elapsed === null && !over(state)
const won = () => over(state) && state.crates > 0
const crates = (n: number) => n + ' crate' + (n === 1 ? '' : 's')
const currentRoad = () => preview.roads.find((r) => r.baitHome)
const timeControl = () => (byId('speed').textContent = speed + '×')

function newGame(index: number) {
    if (dialog.open) dialog.close()
    mapIndex = index
    state = begin(MAPS[index]!, seed)
    // Two sentries demonstrate what guns can do before the first tap.
    plan = {
        bait: null,
        posts: [
            [null, 'gun'],
            [null, null],
            [null, 'gun'],
        ],
    }
    undo.length = 0
    tool = 'gun'
    elapsed = null
    last = null
    note = ''
    paused = false
    byId('map-name').textContent = state.map.name
    targets.replaceChildren()
    byId('rows').replaceChildren()
    sites.length = rows.length = camps.length = labels.length = 0
    const at = (spot: Spot, style: string, act: () => void) => {
        const target = el('button', style)
        target.style.left = spot.x + '%'
        target.style.top = spot.y + '%'
        target.addEventListener('click', act)
        targets.append(target)
        return target
    }
    for (const [i, road] of state.map.roads.entries()) {
        const bait = () => pickBait(i)
        const start = road.path[0]!
        const camp = at(start, 'camp', bait)
        camps.push(camp)
        const label = el('small', start.y > 60 ? 'tag below' : 'tag')
        label.style.left = camp.style.left
        label.style.top = camp.style.top
        labels.push(label)
        targets.append(label)
        sites.push([0, 1].map((j) => at(road.path[2 + j]!, 'site', () => place(i, j))))
        const row = el('button', 'row')
        row.addEventListener('click', bait)
        rows.push(row)
        byId('rows').append(row)
    }
    refresh()
    fit()
}

function change(next: Plan) {
    undo.push(plan)
    plan = next
    sound.play('build')
    refresh()
}
function pickBait(i: number) {
    if (!day()) return
    if (!preview.roads[i]!.band.threat) {
        note = 'Everyone here already follows the old bait trail. Pick another road.'
        refresh()
        return
    }
    note = ''
    change({ ...plan, bait: plan.bait === i ? null : i })
}
function place(i: number, j: number) {
    if (!day()) return
    const old = plan.posts[i]![j]
    const next = build(plan, i, j, tool)
    if (plan === next) {
        note = 'All guns are out. Tap a gun to lift it, then tap a + to place it.'
        refresh()
        return
    }
    if (old) tool = old
    else if (!stock(next, 'gun')) tool = 'wall'
    note = old ? 'Tap a + to place the ' + old + '.' : ''
    change(next)
}
function select(kind: Kind) {
    if (!day()) return
    tool = kind
    note =
        kind === 'wall'
            ? 'Tap a + to move the wall there. Slower raiders give guns more shots.'
            : stock(plan, 'gun')
              ? 'Tap a + to place a gun. It fires on that road in both directions.'
              : 'Tap a gun to lift it, then a + to place it.'
    refresh()
}
function takeBack() {
    if (!day()) return
    const back = undo.pop()
    if (back) {
        plan = back
        note = ''
        tool = stock(plan, 'gun') ? 'gun' : 'wall'
        refresh()
    }
}

function advice(unbaited: Night) {
    if (note) return note
    const scout = currentRoad()
    const final = state.night === NIGHTS - 1
    if (!scout && stock(plan, 'gun') > 0) {
        if (state.night === 0 && undo.length === 0)
            return (
                'Place your last gun on a + along ' +
                state.map.roads[1]!.name +
                '. Let a scout escape to teach a false trail.'
            )
        return 'Tap a + to place a gun. Tap any defence to lift it.'
    }
    if (scout) {
        const i = plan.bait!
        const name = scout.band.road.name
        if (final) return name + ' bait costs 1 crate. Only tonight’s losses matter now.'
        const before = bands(unbaited.next)[i]!
        const after = bands(preview.next)[i]!
        const fewer = before.total - after.total
        const diverted = after.away - before.away
        const detail =
            fewer > 0
                ? '. The vault attracts ' + fewer + ' fewer.'
                : state.night < NIGHTS - 2
                  ? '. Up to ' + scout.memory.fading + ' follow a night later.'
                  : '.'
        return (
            'Bait turns back ' +
            Math.min(scout.band.threat, 1 + RULES.companions) +
            ' now. Tomorrow ' +
            diverted +
            (before.away ? ' more' : '') +
            (diverted === 1 ? ' follows the false trail' : ' follow the false trail') +
            detail
        )
    }
    if (final) return 'Last night. Bait turns up to three raiders away now, for 1 crate.'
    if (state.night === 0)
        return 'Tap one name to bait a scout for 1 crate. The arrow shows tomorrow’s attack without and with bait.'
    const away = preview.roads.reduce((n, r) => n + r.band.away, 0)
    if (!undo.length && last) {
        const lost = last.roads.reduce((n, r) => n + r.lost, 0)
        const extra = state.trails.reduce((n, r) => n + r.extra, 0)
        return (
            (lost ? lost + ' escaped from the vault, bringing ' + extra + ' more. ' : 'No thefts last night. ') +
            (away ? away + ' follow old bait trails.' : 'Bait a scout to draw others away.')
        )
    }
    return 'Bait a road for 1 crate or let none go. Each vault thief brings a raider tomorrow, up to 3 per road.'
}

function refresh() {
    preview = forecast(state, plan)
    const planning = day()
    const playing = elapsed !== null
    const final = state.night === NIGHTS - 1
    byId('let-one-go').dataset['mode'] = planning ? 'day' : 'night'
    byId('phase').textContent = playing ? (paused ? 'Paused' : 'Nightfall') : 'At dusk'
    byId('night').innerHTML =
        icon('moon') + '<span>Night <b>' + Math.min(NIGHTS, state.night + 1) + '</b> / ' + NIGHTS + '</span>'
    byId('next-label').textContent = final ? 'Final night' : planning ? 'Next if baited' : 'Next night'
    const unbaited = forecast(state, { ...plan, bait: null })
    const before = final ? [] : bands(unbaited.next)
    for (const [i, r] of preview.roads.entries()) {
        const { road, threat, away } = r.band
        const active = r.baitHome
        const name = road.name
        const attack = threat - (active ? Math.min(1 + RULES.companions, threat) : 0)
        const camp = camps[i]!
        camp.innerHTML = '<span>' + name + '</span><b>' + attack + '</b>'
        const label = labels[i]!
        label.hidden = !((active && !final) || away)
        if (!label.hidden) {
            const tag = active && !final ? bands(preview.next)[i]!.away + ' misled next' : away + ' misled'
            label.textContent = tag
        }
        const row = rows[i]!
        const projection = planning ? forecast(state, { ...plan, bait: i }) : preview
        const after = final ? null : bands(projection.next)[i]!.threat
        const delta = final ? '—' : planning && threat ? before[i]!.threat + ' → <b>' + after + '</b>' : String(after)
        const stolen = preview.stolen[i]!
        row.innerHTML =
            '<span>' +
            mark(i) +
            name +
            '</span><span>' +
            attack +
            '</span><span class="' +
            (stolen ? 'loss' : '') +
            '">' +
            stolen +
            '</span><span>' +
            delta +
            '</span>'
        for (const target of [camp, row]) {
            target.disabled = !planning
            target.ariaPressed = String(active)
            target.title = active ? 'Remove bait from ' + name : 'Bait ' + name + ' (1 crate)'
            target.ariaLabel =
                (active ? 'Remove bait from ' : 'Bait ') +
                name +
                ', ' +
                attack +
                ' attack, ' +
                stolen +
                ' stolen' +
                (final ? '' : ', ' + after + ' attack next night if baited')
            target.classList.toggle('memory', away > 0)
        }
        for (const [j, post] of sites[i]!.entries()) {
            const kind = r.posts[j]
            post.disabled = !planning
            post.dataset['piece'] = kind ?? 'empty'
            post.ariaLabel =
                (kind ? 'Lift ' + kind : 'Place ' + tool) + ' on ' + name + (j ? ' inner' : ' outer') + ' post'
            post.title = post.ariaLabel
            post.innerHTML = kind ? icon(kind) : '<span>+</span>'
        }
    }
    for (const kind of ['gun', 'wall'] as const) {
        const btn = button(kind)
        btn.innerHTML =
            icon(kind) + '<span>' + (kind === 'gun' ? 'Gun' : 'Wall') + '</span><b>' + stock(plan, kind) + '</b>'
        btn.disabled = !planning
        btn.ariaPressed = String(kind === tool)
    }
    button('undo').disabled = !planning || !undo.length
    go.innerHTML =
        icon(!playing || paused ? 'play' : 'pause') + (playing ? (paused ? 'Resume' : 'Pause') : 'Start night')
    byId('paused').hidden = !paused
    byId('bar').style.transform = 'scaleX(0)'
    if (planning) {
        const lost = preview.stolen.reduce((n, v) => n + v, 0)
        const text = lost + ' stolen'
        byId('outcome').textContent =
            preview.next.crates === 0
                ? 'Vault will empty · ' + crates(state.crates) + ' lost'
                : 'Tonight · ' + text + (currentRoad() ? ' + 1 bait' : '') + ' · ' + preview.next.crates + ' left'
        byId('outcome').classList.toggle('loss', lost > 0 || preview.next.crates === 0)
        byId('hint').textContent = advice(unbaited)
        showStock(state.crates)
    } else if (playing) tick(0)
}

function showStock(n: number) {
    byId('stock').innerHTML = icon('crate') + '<span><b>' + Math.max(0, n) + '</b> crates</span>'
}

function tick(dt: number) {
    if (elapsed === null) return
    const start = elapsed
    elapsed = Math.min(preview.duration, elapsed + dt)
    let shot = 0,
        empty = 0,
        stolen = 0,
        paid = 0
    let effect: 'shot' | 'bait' | 'vault' | null = null
    for (const [i, road] of preview.roads.entries()) {
        for (const t of road.trips) {
            if (t.end > elapsed) continue
            if (t.gun !== null) {
                shot++
                if (t.end > start) {
                    const post = sites[i]![t.gun]!
                    const to = point(road.band.road, position(road, t, t.end))
                    const from = road.band.road.path[2 + t.gun]!
                    const angle = Math.atan2(
                        (to.y - from.y) * targets.clientHeight,
                        (to.x - from.x) * targets.clientWidth,
                    )
                    post.querySelector('svg')!.style.transform = 'rotate(' + (angle + Math.PI / 4) + 'rad)'
                }
            }
            if (t.fate === 'empty') empty++
            if (t.fate === 'vault') stolen++
            if (t.fate === 'bait') paid++
            if (t.end > start && t.fate !== 'empty' && (!effect || effect === 'shot')) effect = t.fate
        }
    }
    if (effect) sound.play(effect)
    if (dt === 0 || effect) showStock(state.crates - stolen - paid)
    byId('bar').style.transform = 'scaleX(' + Math.min(1, elapsed / preview.duration) + ')'
    const display = shot + ' shot · ' + empty + ' fooled · ' + stolen + ' stolen'
    const outcome = byId('outcome')
    outcome.classList.toggle('loss', stolen > 0)
    if (outcome.textContent !== display) outcome.textContent = display
    const scout = currentRoad()
    const hint = byId('hint')
    const message =
        paid && scout
            ? scout.band.road.name +
              ' scout escaped with 1 bait crate.' +
              (state.night < NIGHTS - 1 ? ' Others will follow the green trail.' : '')
            : 'Only raiders who make it home with a crate teach a trail. Guns can catch thieves on the way back.'
    if (hint.textContent !== message) hint.textContent = message
    if (elapsed >= preview.duration) {
        last = preview
        state = preview.next
        sound.play('dawn')
        elapsed = null
        if (over(state)) {
            finish(stolen, paid)
        } else {
            plan = { ...plan, bait: null }
            undo.length = 0
            note = ''
            tool = stock(plan, 'gun') ? 'gun' : 'wall'
            refresh()
        }
    }
}

function toggleNight() {
    if (dialog.open || over(state)) return
    if (day()) {
        elapsed = 0
        sound.play('night')
    } else paused = !paused
    previous = performance.now()
    refresh()
}

function fit() {
    picture.fit(state.map, state.seed)
    picture.draw(preview, clock, elapsed)
}

const modal = byId('dialog-body')
function panel(title: string, close = true) {
    const heading = el('h2', '', title)
    heading.id = 'title'
    modal.replaceChildren(heading)
    if (close) {
        const x = el('button', 'close', '×')
        x.ariaLabel = 'Close'
        x.onclick = () => dialog.close()
        modal.append(x)
    }
    if (!dialog.open) dialog.showModal()
}
function help() {
    panel('Keep the vault lit')
    const tips = [
        'Keep one crate through 14 nights. Select Gun or Wall, then a +. Defences stay until you tap to lift them.',
        'Guns fire both ways. A wall slows raiders on that road. Attack counts raiders heading for the vault. Stolen counts those who escape with a crate.',
        'Bait one camp per night for 1 crate. Its scout and up to two others turn back. Tap the camp again to cancel.',
        'The arrow compares tomorrow’s attack without and with bait. Half the trail lasts another night. Each vault thief brings one more attacker, up to three per road.',
    ]
    for (const tip of tips) modal.append(el('p', '', tip))
    modal.append(
        el(
            'p',
            'keys',
            '1 Gun · 2 Wall · Arrows move · Enter places · Z Undo · Space Start / pause · F Speed · M Sound · Esc Close',
        ),
    )
}
function record(index: number, score = 0) {
    const key = 'let-one-go:' + MAPS[index]!.terrain
    try {
        const best = Math.max(score, Number(localStorage.getItem(key)) || 0)
        if (score) localStorage.setItem(key, String(best))
        return best
    } catch {
        return score
    }
}
function maps() {
    panel('Choose a map', !over(state))
    const list = el('div', 'choices')
    for (const [i, map] of MAPS.entries()) {
        const item = el('button', map.terrain)
        const best = record(i)
        const label = el('strong', '', map.name)
        label.append(el('small', '', i === mapIndex ? 'Restart' : best ? 'Best ' + best : 'Play'))
        item.append(label, el('span', '', map.note))
        item.onclick = () => newGame(i)
        list.append(item)
    }
    modal.append(list)
}
function finish(lost: number, paid: number) {
    const best = record(mapIndex, state.crates)
    const clear = won()
    panel(clear ? 'The vault holds' : 'The vault fell', false)
    modal.prepend(el('div', 'eyebrow', state.map.name + ' · Night ' + state.night))
    modal.append(el('p', 'score', crates(state.crates) + ' saved' + (best ? ' · Best ' + best : '')))
    const scout = last?.roads.find((r) => r.baitHome)
    modal.append(
        el(
            'p',
            '',
            'Last night, thieves took ' +
                crates(lost) +
                '. ' +
                (scout && paid ? 'One scout took bait on ' + scout.band.road.name + '.' : 'No one escaped with bait.'),
        ),
    )
    const actions = el('div', 'end-actions')
    const add = (name: string, fn: () => void) => {
        const b = el('button', '', name)
        b.onclick = fn
        actions.append(b)
    }
    add('Maps', maps)
    add('Retry', () => newGame(mapIndex))
    if (clear && mapIndex + 1 < MAPS.length) add('Next map', () => newGame(mapIndex + 1))
    modal.append(actions)
}

function cycle() {
    speed = speed === 1 ? 2 : speed === 2 ? 4 : 1
    timeControl()
}
function volume() {
    sound.toggle()
    button('sound').ariaPressed = String(sound.on)
    button('sound').innerHTML = icon(sound.on ? 'sound' : 'mute')
}
button('help').onclick = help
button('maps').onclick = maps
button('gun').onclick = () => select('gun')
button('wall').onclick = () => select('wall')
button('undo').innerHTML = icon('undo')
button('undo').onclick = takeBack
button('speed').onclick = cycle
button('sound').onclick = volume
button('sound').innerHTML = icon('mute')
button('sound').ariaPressed = 'false'
// Releasing a finger that went down on Pause at dawn must not launch a new night.
let pressedOnNight = 0
go.onpointerdown = () => {
    pressedOnNight = state.night
}
go.onclick = (event) => {
    if (event.detail === 0 || pressedOnNight === state.night) toggleNight()
}

dialog.addEventListener('cancel', (event) => {
    if (over(state)) event.preventDefault()
})
dialog.addEventListener('close', () => {
    previous = performance.now()
})

function moveFocus(key: string) {
    const buttons = [...targets.querySelectorAll('button')]
    const from = buttons.find((b) => b === document.activeElement)
    if (!from) {
        sites[0]![0]!.focus()
        return
    }
    const rect = from.getBoundingClientRect()
    let closest = Infinity
    let best = from
    const horizontal = key === 'ArrowRight' || key === 'ArrowLeft'
    for (const b of buttons) {
        const at = b.getBoundingClientRect()
        const dx = at.x + at.width / 2 - rect.x - rect.width / 2
        const dy = at.y + at.height / 2 - rect.y - rect.height / 2
        const advance = (horizontal ? dx : dy) * (key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1)
        const cost = advance + Math.abs(horizontal ? dy : dx) * 2
        if (advance > 1 && cost < closest) {
            best = b
            closest = cost
        }
    }
    best.focus()
}
addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || dialog.open || event.repeat) return
    const key = event.key.toLowerCase()
    if (key === ' ') {
        event.preventDefault()
        toggleNight()
    } else if (key === '1' || key === '2') select(key === '1' ? 'gun' : 'wall')
    else if (key === 'z') takeBack()
    else if (key === 'f') cycle()
    else if (key === 'm') volume()
    else if (key === '?') help()
    else if (day() && event.key.startsWith('Arrow')) {
        event.preventDefault()
        moveFocus(event.key)
    }
})
document.addEventListener('visibilitychange', () => {
    if (document.hidden && elapsed !== null && !paused) {
        paused = true
        refresh()
    }
    previous = performance.now()
})
function frame(now: number) {
    const dt = Math.max(0, Math.min(0.25, (now - previous) / 1000))
    previous = now
    if (!dialog.open && !paused && !document.hidden) {
        clock += dt
        if (elapsed !== null) tick(dt * speed)
        picture.draw(preview, clock, elapsed)
    }
    requestAnimationFrame(frame)
}

timeControl()
const index = Number(query.get('map')) - 1
newGame(MAPS[index] ? index : 0)
new ResizeObserver(fit).observe(byId('field'))
requestAnimationFrame(frame)
