import { circle, engrave, line, path, shape } from './engraving.ts'
import type { Pen } from './engraving.ts'
import { point } from './land.ts'
import type { Country, Road, Spot } from './land.ts'
import { carrying, position, RULES } from './raid.ts'
import type { Night, Result } from './raid.ts'

const mint = '#68ffcb'
const coral = '#ff7858'
const gold = '#ffd078'
const dark = '#0b1420'

function glow(p: Pen, x: number, y: number, r: number, color: string) {
    const g = p.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color + 'ba')
    g.addColorStop(0.35, color + '55')
    g.addColorStop(1, color + '00')
    p.fillStyle = g
    p.fillRect(x - r, y - r, r * 2, r * 2)
}

function spire(p: Pen, x: number, y: number, s: number) {
    p.save()
    p.translate(x, y)
    p.scale(s, s)
    p.fillStyle = dark
    p.fillRect(-8, -8, 16, 27)
    p.fillStyle = '#987353'
    p.fillRect(-6, -8, 12, 24)
    p.fillStyle = '#463741'
    p.fillRect(0, -8, 6, 24)
    line(p, gold, 1, -6, 14, -6, -8, 6, -8)
    p.fillStyle = '#ffde85'
    for (const k of [-4, 2]) p.fillRect(k, -2, 2, 6)
    shape(p, dark, -11, -6, 0, -31, 11, -6)
    shape(p, '#ab5634', -9, -8, 0, -29, 9, -8)
    shape(p, '#663135', 0, -29, 1, -8, 9, -8)
    for (let i = 0; i < 3; i++) {
        const w = 9 - 2 * i
        line(p, '#ffc975', 0.85, -w, -8 - 5 * i, 0, -10 - 5 * i, w, -8 - 5 * i)
    }
    line(p, gold, 1, 0, -29, 0, -34)
    circle(p, 0, -34, 1.5)
    p.fillStyle = gold
    p.fill()
    p.restore()
}

function vault(p: Pen, at: Spot, s: number) {
    p.save()
    p.translate(at.x, at.y)
    p.scale(s, s)
    glow(p, 0, -6, 67, '#ffac46')
    for (let i = 0; i < 36; i++) {
        line(p, '#ffc35b88', 0.75, 0, 32, 0, i % 3 === 0 ? 40 : 35)
        p.rotate(Math.PI / 18)
    }
    circle(p, 0, 0, 30)
    p.fillStyle = '#171b26'
    p.fill()
    p.strokeStyle = gold
    p.lineWidth = 1.3
    p.stroke()
    spire(p, 0, -7, 1.04)
    shape(p, '#fa8352', 1, -42, 16, -40, 11, -37, 17, -34, 1, -35)
    spire(p, -15, 5, 0.8)
    spire(p, 15, 5, 0.8)
    shape(p, '#7c4c36', -15, 2, 0, -3, 15, 2, 15, 17, 0, 24, -15, 17)
    line(p, '#f5cb7b', 1.8, -15, 2, 0, -3, 15, 2)
    p.beginPath()
    p.arc(0, 11, 5, Math.PI, 2 * Math.PI)
    p.lineTo(5, 20)
    p.lineTo(-5, 20)
    p.fillStyle = '#ffda80'
    p.fill()
    glow(p, 0, 14, 13, '#ffb12c')
    p.restore()
}

function route(
    p: Pen,
    road: Road,
    w: number,
    h: number,
    s: number,
    b: number,
    color: string,
    time: number,
    flow: number,
    from = 0,
) {
    if (b <= from) return
    const curve = path(road, w, h, from, b)
    p.save()
    p.lineCap = 'round'
    for (const [width, alpha] of [
        [20, '19'],
        [11, '37'],
        [6, '79'],
        [2.4, 'ff'],
    ] as const) {
        p.strokeStyle = color + alpha
        p.lineWidth = width * s
        p.stroke(curve)
    }
    p.strokeStyle = color === mint ? '#d1ffee' : '#ffe2b0'
    p.lineWidth = 1.5 * s
    const count = Math.ceil((b - from) * 7)
    for (let i = 0; i < count; i++) {
        const t = from + ((time * 0.18 + i / count) % 1) * (b - from)
        const pos = point(road, t)
        const front = point(road, t + 0.005)
        p.save()
        p.translate((pos.x * w) / 100, (pos.y * h) / 100)
        p.rotate(Math.atan2((front.y - pos.y) * h, (front.x - pos.x) * w))
        p.scale(s, s)
        p.globalAlpha = Math.min(1, flow * 0.085 + 0.2)
        line(p, p.strokeStyle, 1.65, -3, -3, 1, 0, -3, 3)
        p.restore()
    }
    p.restore()
}

function travelers(p: Pen, r: Result, w: number, h: number, s: number, time: number) {
    const at = (d: number) => {
        const pt = point(r.band.road, d)
        return { x: (pt.x * w) / 100, y: (pt.y * h) / 100 }
    }
    for (const [i, t] of r.trips.entries()) {
        if (time < t.start || time > t.end + 0.75) continue
        const now = Math.min(time, t.end)
        const back = carrying(r, t, now)
        const d = position(r, t, now)
        const { x, y } = at(d)
        const color = t.fate === 'empty' || t.fate === 'bait' ? mint : back ? gold : coral
        const age = time - t.end
        if (age > 0) {
            if (t.gun !== null && age < 0.19) {
                const from = at(0.5 + t.gun * 0.25)
                glow(p, from.x, from.y, 18 * s, gold)
                line(p, '#ff9b4899', s * 4, from.x, from.y, x, y)
                line(p, '#fffab6', s * 1.6, from.x, from.y, x, y)
            }
            p.globalAlpha = Math.max(0, 1 - age / 0.75)
            circle(p, x, y, (4 + age * 20) * s)
            p.lineWidth = s * 1.3
            p.strokeStyle = t.gun === null ? color : gold
            p.stroke()
            p.globalAlpha = 1
            continue
        }
        const tail = at(position(r, t, Math.max(now - 0.32, t.start)))
        p.save()
        p.translate(x, y)
        p.rotate(Math.atan2(y - tail.y, x - tail.x))
        p.scale(s, s)
        p.translate(0, Math.sin(i * 2.35) * 4)
        if (t.fate === 'bait') p.scale(1.36, 1.36)
        line(p, color + '69', 4, 0, 0, -Math.min(17, Math.hypot(x - tail.x, y - tail.y) / s), 0)
        glow(p, 0, 0, 13, color)
        shape(p, dark, -6, -3, 3, -3, 6, 0, 3, 3, -6, 3, -4, 0)
        circle(p, 2, 0, 2.5)
        p.fillStyle = color
        p.fill()
        if (back && t.fate !== 'empty') {
            p.fillStyle = color
            p.fillRect(-8, -3, 6, 6)
            p.strokeStyle = '#fff0be'
            p.lineWidth = 0.9
            p.strokeRect(-8, -3, 6, 6)
            circle(p, 0, 0, 10)
            p.stroke()
        }
        p.restore()
    }
}

export class Picture {
    readonly #pen: Pen
    readonly #actors: Pen
    readonly #base = document.createElement('canvas')
    #width = 0
    #height = 0
    #ratio = 1
    constructor(canvas: HTMLCanvasElement, moving: HTMLCanvasElement) {
        this.#actors = moving.getContext('2d')!
        this.#pen = canvas.getContext('2d', { alpha: false })!
    }
    fit(map: Country, seed: number) {
        const { canvas } = this.#pen
        this.#width = canvas.clientWidth
        this.#height = canvas.clientHeight
        const r = Math.min(2, devicePixelRatio || 1)
        this.#ratio = r
        canvas.width = this.#actors.canvas.width = this.#base.width = Math.round(this.#width * r)
        canvas.height = this.#actors.canvas.height = this.#base.height = Math.round(this.#height * r)
        const plate = this.#base.getContext('2d')!
        plate.setTransform(r, 0, 0, r, 0, 0)
        engrave(plate, map, this.#width, this.#height, seed)
    }
    draw(night: Night, clock: number, now: number | null) {
        const p = this.#pen
        const w = this.#width,
            h = this.#height
        const s = Math.min(w, h) / 470
        const t = now ?? clock
        p.setTransform(1, 0, 0, 1, 0, 0)
        p.drawImage(this.#base, 0, 0)
        p.setTransform(this.#ratio, 0, 0, this.#ratio, 0, 0)
        if (now !== null) {
            p.fillStyle = '#01082655'
            p.fillRect(0, 0, w, h)
        }
        for (const row of night.roads) {
            const { road, away, threat } = row.band
            const raiding = threat - (row.baitHome ? 1 + RULES.companions : 0)
            if (raiding > 0) route(p, road, w, h, s, 1, coral, t, raiding)
            // As a carrier makes it home, light the length of the road it just taught.
            if (now !== null) {
                for (const trip of row.trips) {
                    const age = now - trip.end
                    if (age < 0 || age > 1.6 || (trip.fate !== 'bait' && trip.fate !== 'vault')) continue
                    const distance = (trip.fate === 'bait' ? 0.25 : 1) * Math.min(1, age)
                    const head = point(road, distance)
                    const light = trip.fate === 'bait' ? mint : coral
                    p.save()
                    p.globalCompositeOperation = 'lighter'
                    p.globalAlpha = 0.8 * (1 - age / 1.6)
                    p.strokeStyle = light
                    p.lineWidth = 5 * s
                    p.stroke(path(road, w, h, 0, distance))
                    glow(p, (head.x * w) / 100, (head.y * h) / 100, 30 * s, light)
                    p.restore()
                }
            }
            if (away || row.baitHome) {
                route(p, road, w, h, s, 0.25, mint, t, away + road.following)
                const turn = road.path[1]!
                p.save()
                p.translate((turn.x * w) / 100, (turn.y * h) / 100)
                p.scale(s, s)
                glow(p, 0, 0, 26, mint)
                shape(p, dark, -12, 0, 0, -12, 12, 0, 0, 12)
                if (row.baitHome) {
                    p.fillStyle = mint
                    p.fillRect(-5, -5, 10, 10)
                    line(p, dark, 1.4, -5, -5, 5, 5)
                    line(p, dark, 1.4, -5, 5, 5, -5)
                } else line(p, mint, 2, -5, 0, 0, -5, 5, 0, 0, 5, -5, 0)
                p.restore()
            }
        }
        const keep = night.roads[0]!.band.road.path[4]!
        vault(p, { x: (keep.x * w) / 100, y: (keep.y * h) / 100 }, s)
        const actors = this.#actors
        actors.setTransform(this.#ratio, 0, 0, this.#ratio, 0, 0)
        actors.clearRect(0, 0, w, h)
        if (now !== null) for (const row of night.roads) travelers(actors, row, w, h, s, now)
        for (let i = 0; i < 44; i++) {
            p.globalAlpha = 0.37 + 0.34 * Math.sin(t * 1.8 + i * 0.8)
            const x = w * ((i * 0.5753) % 1),
                y = h * ((i * 0.73679) % 1) + Math.sin(t * 0.45 + i) * 9
            p.fillStyle = '#fce294'
            circle(p, x, y, 1.05 * s)
            p.fill()
        }
        p.globalAlpha = 1
    }
}
