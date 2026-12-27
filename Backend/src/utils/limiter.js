const HttpError = require("./httpError")

/**
 * Limits how many heavy jobs run at once. Extra jobs wait in line, and once the
 * line is full new ones are turned away, so a rush can't exhaust the server.
 */
function createLimiter({ running, waiting }) {
    const queue = []
    let active = 0

    return async function limit(job) {
        if (active >= running) {
            if (queue.length >= waiting) {
                throw new HttpError(503, "The server is busy. Please try again in a minute.")
            }
            // Whoever finishes hands its place over, so `active` stays the same.
            await new Promise((resolve) => queue.push(resolve))
        } else {
            active++
        }

        try {
            return await job()
        } finally {
            const next = queue.shift()

            if (next) {
                next()
            } else {
                active--
            }
        }
    }
}

module.exports = createLimiter
