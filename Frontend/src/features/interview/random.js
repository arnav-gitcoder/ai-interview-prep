/**
 * Returns the items in random order.
 */
export function shuffle(items) {
    const shuffled = [ ...items ]

    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ shuffled[ i ], shuffled[ j ] ] = [ shuffled[ j ], shuffled[ i ] ]
    }

    return shuffled
}

/**
 * Picks random items, and takes the ones in `later` only when the others run out.
 */
export function pickRandom(items, count, later = () => false) {
    const [ first, last ] = [ items.filter((item) => !later(item)), items.filter(later) ]

    return [ ...shuffle(first), ...shuffle(last) ].slice(0, count)
}
