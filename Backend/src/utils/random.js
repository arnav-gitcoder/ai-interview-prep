/**
 * Returns up to `count` random items in random order.
 */
function pickRandom(items, count) {
    const rest = [ ...items ]
    const picked = []

    while (picked.length < count && rest.length > 0) {
        picked.push(...rest.splice(Math.floor(Math.random() * rest.length), 1))
    }

    return picked
}

module.exports = { pickRandom }
