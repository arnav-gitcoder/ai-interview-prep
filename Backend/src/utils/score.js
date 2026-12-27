const MAX_RATING = 4

/**
 * Turns ratings from 0 to 4 into a score from 0 to 100, using fixed weights.
 *
 * The AI only rates each criterion. The arithmetic happens here, so equal
 * ratings always give an equal score.
 */
function weightedScore(criteria, weights) {
    const total = Object.values(weights).reduce((sum, weight) => sum + weight, 0)
    const points = Object.entries(weights).reduce((sum, [ name, weight ]) => sum + criteria[ name ].rating * weight, 0)

    return Math.round(points / (total * MAX_RATING) * 100)
}

module.exports = { weightedScore }
