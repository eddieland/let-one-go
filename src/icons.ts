const signs = {
    gun: '<circle cx="12" cy="13" r="8" fill="#203139"/><path d="m9 11 10-9 4 4-10 10z" fill="#b78646"/><path d="m18 3 4 4"/><circle cx="11" cy="14" r="4" fill="#f2cd86"/>',
    wall: '<path d="M2 5h5v3h3V5h4v3h3V5h5v15H2z" fill="#576470"/><path d="M2 12h20M2 16h20M8 12v4m8-4v4m-4 0v4"/>',
    undo: '<path d="m9 5-6 6 6 6M3 11h11q7 0 7 8"/>',
    crate: '<path d="M3 4h18v16H3z" fill="#91572e"/><path d="m4 5 16 14M4 19 20 5M3 7h18M3 17h18"/>',
    moon: '<path d="M17 3A10 10 0 1 0 21 17 9 9 0 0 1 17 3Z" fill="#d1d6b9"/><path d="M18 8v5m-2.5-2.5h5"/>',
    sound: '<path d="M2 9h4l6-5v16l-6-5H2zm14-1q4 4 0 8m3-11q6 7 0 14"/>',
    mute: '<path d="M2 9h4l6-5v16l-6-5H2zm14 0 6 6m0-6-6 6"/>',
    pine: '<path d="m12 2 6 9h-3l5 7H4l5-7H6zM12 18v4"/>',
    peak: '<path d="m1 19 9-15 5 9 3-5 5 11zM6 11h7m2 2 3 6"/>',
    brook: '<path d="M3 7q3-3 9 0t9 0M3 12q3-3 9 0t9 0M3 17q3-3 9 0t9 0"/>',
    play: '<path d="M6 3v18l14-9z" fill="currentColor"/>',
    pause: '<path d="M6 4h3v16H6zm9 0h3v16h-3z" fill="currentColor"/>',
}
export function icon(kind: keyof typeof signs) {
    return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">${signs[kind]}</svg>`
}
export const mark = (i: number) => icon(i === 0 ? 'pine' : i === 1 ? 'peak' : 'brook')
