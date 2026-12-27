const crypto = require("node:crypto")
const log = require("../utils/log")

/**
 * Logs each API request without its body, query, address or cookie. The route
 * pattern is logged in place of the URL, because URLs contain report ids.
 */
function requestLog(req, res, next) {
    const start = performance.now()

    req.id = crypto.randomUUID()
    res.set("X-Request-Id", req.id)

    res.on("finish", () => {
        log.info("request", {
            id: req.id,
            method: req.method,
            route: req.route ? req.baseUrl + req.route.path : "unknown",
            status: res.statusCode,
            ms: Math.round(performance.now() - start)
        })
    })

    next()
}

module.exports = { requestLog }
