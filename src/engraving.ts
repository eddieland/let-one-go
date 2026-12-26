/** The static plate of the atlas. Depth contours, hatching and every tree are seeded. */
import { point } from './land.ts'
import type { Country, Road, Spot } from './land.ts'
import { fractalNoise2 } from './noise.ts'
import { createRng } from './rng.ts'
import type { Rng } from './rng.ts'

export type Pen = CanvasRenderingContext2D
export const circle = (p: Pen, x: number, y: number, r: number) => {
    p.beginPath()
    p.arc(x, y, r, 0, Math.PI * 2)
}
export function shape(p: Pen, color: string, ...xy: number[]) {
    p.fillStyle = color
    p.beginPath()
    for (let i = 0; i < xy.length; i += 2) p.lineTo(xy[i]!, xy[i + 1]!)
    p.fill()
}
export function line(p: Pen, ink: string, width: number, ...xy: number[]) {
    p.strokeStyle = ink
    p.lineWidth = width
    p.beginPath()
    for (let i = 0; i < xy.length; i += 2) p.lineTo(xy[i]!, xy[i + 1]!)
    p.stroke()
}

export function path(road: Road, width: number, height: number, a = 0, b = 1): Path2D {
    const curve = new Path2D()
    for (let i = 0; i <= 96; i++) {
        const spot = point(road, a + ((b - a) * i) / 96)
        curve.lineTo((spot.x * width) / 100, (spot.y * height) / 100)
    }
    return curve
}

const inks = {
    wood: ['#183a3b', '#184947', '#39614d', '#8eb879', '#579681', '#32695d', '#0a282d'],
    sea: ['#18323f', '#265160', '#38717a', '#ffcf91', '#c2a679', '#a0774c', '#423a36'],
    pass: ['#482e39', '#603942', '#854844', '#ffc17a', '#d97245', '#963f32', '#361d29'],
    ice: ['#223650', '#3c5273', '#547da0', '#d6efff', '#91cde3', '#547da2', '#152843'],
} as const
type Inks = (typeof inks)[keyof typeof inks]

function pine(p: Pen, x: number, y: number, s: number, c: Inks, rng: Rng) {
    p.save()
    p.translate(x, y)
    p.scale(s, s)
    const shade = rng.chance(0.44) ? c[4] : c[5]
    shape(p, '#020f19a8', -0.32, 0, 0, -0.1, 0.68, 0.24, 0.27, 0.24)
    line(p, '#061a21', 0.07, 0, 0.06, 0, -0.5)
    for (let i = 0; i < 3; i++) {
        const h = -0.1 - i * 0.23
        const w = 0.33 - 0.058 * i
        shape(p, '#061b24', -w, h, 0, h - 0.55, w, h, 0, h + 0.09)
        shape(p, c[6], -w + 0.02, h - 0.05, 0, h - 0.51, w - 0.025, h - 0.03, 0, h + 0.02)
        shape(p, shade, -w + 0.02, h - 0.05, 0, h - 0.51, -0.028, h - 0.11, -w * 0.5, h - 0.03, -w * 0.48, h - 0.1)
        if (i === 2) shape(p, c[3], -0.12, h - 0.24, 0, h - 0.55, -0.04, h - 0.32)
    }
    p.restore()
}
function peak(p: Pen, x: number, y: number, s: number, c: Inks, rng: Rng) {
    p.save()
    p.translate(x, y)
    p.scale(s, s)
    shape(p, '#081924', -0.84, 0, 0, -1.18, 0.31, -0.62, 0.4, -0.59, 0.91, 0.02, 0.27, -0.06, 0, 0.1)
    shape(p, c[5], -0.81, 0, 0, -1.14, 0.1, -0.47, -0.05, -0.49, 0, 0.06, -0.36, -0.08)
    for (let i = 1; i < 18; i++) {
        const left = -i * 0.039
        const y0 = -1.1 - left * 1.34
        line(p, c[6], 0.014, left, y0 + 0.05, left * 0.6, y0 + 0.05 - rng.range(0.02, 0.23))
        line(p, c[5], 0.009, -left * 0.7, y0 + 0.08, -left * 0.9, y0 + 0.23)
    }
    shape(
        p,
        c[4],
        -0.39,
        -0.56,
        0,
        -1.15,
        0.32,
        -0.56,
        0.09,
        -0.74,
        0.12,
        -0.52,
        -0.09,
        -0.72,
        -0.24,
        -0.48,
        -0.2,
        -0.68,
    )
    line(p, c[3], 0.022, -0.6, -0.28, 0, -1.15, 0.12, -0.93)
    p.restore()
}

function compass(p: Pen, at: Spot, size: number) {
    p.save()
    p.translate(at.x, at.y)
    p.scale(size, size)
    p.strokeStyle = '#dfbd7480'
    p.lineWidth = 0.012
    for (const r of [0.64, 0.78, 0.84]) {
        circle(p, 0, 0, r)
        p.stroke()
    }
    for (let i = 0; i < 48; i++) {
        line(p, '#dac9999c', 0.012, 0, -0.78, 0, i % 3 ? -0.73 : -0.66)
        if (i % 6 === 0) {
            const end = i % 12 ? -0.62 : -1
            shape(p, '#f2d698ae', 0, end, -0.11, -0.13, 0, 0)
            shape(p, '#bda47973', 0, end, 0.11, -0.13, 0, 0)
        }
        p.rotate(Math.PI / 24)
    }
    circle(p, 0, 0, 0.08)
    p.fillStyle = '#edcd8e'
    p.fill()
    p.font = '0.36px Georgia,serif'
    p.textAlign = 'center'
    p.fillText('N', 0, -1.08)
    p.restore()
}

const compassAt = { wood: [0.865, 0.83], sea: [0.86, 0.16], pass: [0.13, 0.82], ice: [0.86, 0.15] } as const

export function engrave(p: Pen, map: Country, w: number, h: number, seed: number) {
    const rng = createRng(seed).fork(map.name)
    const c = inks[map.terrain]
    const scale = Math.min(w, h) / 470
    const coords = compassAt[map.terrain]
    const rose = { x: coords[0] * w, y: coords[1] * h }
    const paths = map.roads.map((r) => path(r, w, h))
    // A distance field around the roads keeps the approaches on dry land.
    const samples = map.roads.flatMap((road) =>
        Array.from({ length: 33 }, (_, i) => {
            const spot = point(road, i / 32)
            return { x: (spot.x * w) / 100, y: (spot.y * h) / 100 }
        }),
    )
    const distance = (x: number, y: number) => {
        let d = Infinity
        for (const a of samples) d = Math.min(d, (x - a.x) ** 2 + (y - a.y) ** 2)
        return Math.sqrt(d) / scale
    }
    const plateSeed = (rng.next() * 10000) | 0
    const level = (x: number, y: number) => {
        const d = distance(x, y)
        const relief = fractalNoise2(plateSeed, (x / w) * 5, (y / h) * 5, 4, 0.54)
        const ridge = 0.82 + relief * 0.56
        const land = map.terrain === 'sea' ? 0.24 : map.terrain === 'wood' ? 0.83 : 0.7
        return ridge + land - Math.min(1.6, d / 83)
    }
    const ocean = p.createRadialGradient(w * 0.52, h * 0.5, 0, w / 2, h / 2, Math.max(w, h) * 0.74)
    ocean.addColorStop(0, '#225463')
    ocean.addColorStop(0.65, map.terrain === 'pass' ? '#271e30' : '#102e42')
    ocean.addColorStop(1, '#071623')
    p.fillStyle = ocean
    p.fillRect(0, 0, w, h)
    // Colour washes with contour lines between elevations. Work on a coarse grid only at resize.
    const step = Math.max(1.35, 1.75 * scale)
    const above: number[] = []
    for (let y = 0; y < h; y += step) {
        let left = 0
        for (let x = 0, i = 0; x < w; x += step, i++) {
            const v = level(x, y)
            const band = Math.floor(v * 8)
            const edge = band !== left || band !== above[i]
            above[i] = band
            left = band
            if (v >= 0) {
                p.fillStyle = v < 0.06 ? c[4] : v < 0.12 ? c[5] : v < 0.32 ? c[1] : c[0]
                p.fillRect(x, y, step + 0.7, step + 0.7)
            }
            if (edge) {
                p.fillStyle = v < 0 ? '#8ec7c948' : '#d4e5b213'
                p.fillRect(x, y, step, step)
            }
        }
    }
    for (let n = 0; n < 35000; n++) {
        const x = rng.next() * w,
            y = rng.next() * h
        p.fillStyle = rng.chance(0.5) ? '#ffe9ae14' : '#01132129'
        p.fillRect(x, y, scale * rng.range(0.4, 2), scale * 0.7)
    }
    const props: { x: number; y: number; s: number; mountain: boolean }[] = []
    for (let n = 0; n < 2350; n++) {
        const x = rng.next() * w,
            y = rng.next() * h
        const d = distance(x, y)
        const ground = level(x, y)
        const hill = fractalNoise2(plateSeed + 131, (x / w) * 7, (y / h) * 7, 3, 0.45)
        if (Math.hypot(x - rose.x, y - rose.y) < 44 * scale) continue
        if (ground < 0) {
            if (rng.chance(0.2))
                line(
                    p,
                    '#7ab6c477',
                    0.48 * scale,
                    x - 5 * scale,
                    y,
                    x - 2 * scale,
                    y - scale,
                    x + scale,
                    y,
                    x + 5 * scale,
                    y,
                )
        } else if (
            d > 26 &&
            ground > 0.09 &&
            hill > 0.28 &&
            d > 44 &&
            rng.chance(map.terrain === 'pass' ? 0.52 : 0.22)
        ) {
            props.push({ x, y, s: scale * rng.range(13, 34), mountain: true })
        } else if (d > 18 && hill < 0.07 && ground > 0.12) {
            props.push({ x, y, s: scale * rng.range(7, 18), mountain: false })
        } else if (d > 10) {
            line(p, c[5] + '88', 0.65 * scale, x - scale * 2, y - 2 * scale, x, y, x + scale, y - scale * 3)
        }
    }
    for (const a of props.sort((a, b) => a.y - b.y)) {
        if (a.mountain) peak(p, a.x, a.y, a.s, c, rng)
        else pine(p, a.x, a.y, a.s, c, rng)
    }
    p.lineCap = 'round'
    for (const curve of paths) {
        for (const [width, ink] of [
            [24, '#0a172349'],
            [16, '#0a172375'],
            [13, '#9f865b94'],
            [12, '#20272f'],
            [9, '#634443'],
        ] as const) {
            p.strokeStyle = ink
            p.lineWidth = width * scale
            p.stroke(curve)
        }
    }
    const vignette = p.createRadialGradient(w / 2, h / 2, scale * 50, w / 2, h / 2, Math.max(w, h) * 0.64)
    vignette.addColorStop(0, '#04101f13')
    vignette.addColorStop(0.68, '#06142b25')
    vignette.addColorStop(1, '#020d1ce0')
    p.fillStyle = vignette
    p.fillRect(0, 0, w, h)
    compass(p, rose, 31 * scale)
}
