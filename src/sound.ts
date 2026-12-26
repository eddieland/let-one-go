/** Short, synthesized effects for wood, brass, gunfire and the two kinds of escape. */
export class Sound {
    on = false
    #context: AudioContext | null = null
    toggle() {
        this.on = !this.on
        if (this.on) {
            this.#context ??= new AudioContext()
            void this.#context.resume()
            this.play('bait')
        } else if (this.#context) void this.#context.suspend()
    }
    play(event: 'build' | 'shot' | 'vault' | 'bait' | 'night' | 'dawn') {
        const ctx = this.#context
        if (!this.on || !ctx) return
        const effects = {
            build: [440, 126, 0.095, 0.14],
            shot: [190, 43, 0.11, 0.055],
            vault: [210, 61, 0.56, 0.115],
            bait: [520, 810, 0.36, 0.08],
            night: [294, 146, 0.8, 0.085],
            dawn: [385, 390, 1.1, 0.07],
        } as const
        const [start, end, seconds, level] = effects[event]
        const t = ctx.currentTime
        for (const partial of [1, 2.01, 3.8]) {
            const osc = ctx.createOscillator()
            const gain = ctx.createGain()
            osc.type = event === 'shot' ? 'triangle' : 'sine'
            osc.frequency.setValueAtTime(start * partial, t)
            osc.frequency.exponentialRampToValueAtTime(end * partial, t + seconds * 0.6)
            gain.gain.setValueAtTime(0, t)
            gain.gain.linearRampToValueAtTime(level / partial, t + 0.008)
            gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
            osc.connect(gain).connect(ctx.destination)
            osc.start(t)
            osc.stop(t + seconds)
        }
    }
}
