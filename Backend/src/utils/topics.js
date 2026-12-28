/**
 * Counts right answers per topic over several quiz rounds, weakest topic first.
 */
function summarizeTopics(quizResults) {
    const topics = new Map()

    for (const { topic, correct } of quizResults.flatMap(({ answers }) => answers)) {
        if (!topic) continue

        // The AI doesn't always spell a topic with the same capitals.
        const key = topic.toLowerCase()
        const entry = topics.get(key) ?? { topic, correct: 0, total: 0 }

        entry.total++
        if (correct) entry.correct++
        topics.set(key, entry)
    }

    return [ ...topics.values() ].sort((a, b) => a.correct / a.total - b.correct / b.total || b.total - a.total)
}

module.exports = { summarizeTopics }
