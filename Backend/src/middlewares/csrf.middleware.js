const HttpError = require("../utils/httpError")
const { CLIENT_URL } = require("../config/env")

const SAFE_METHODS = [ "GET", "HEAD", "OPTIONS" ]

/**
 * Refuses changes that another website sends with our user's cookie.
 *
 * Browsers always send Origin with a cross-site POST or DELETE, and a page
 * can't fake it. Requests without one come from tools, which hold no cookie.
 */
function requireOwnOrigin(req, res, next) {
    const origin = req.get("origin")

    if (!SAFE_METHODS.includes(req.method) && origin && !CLIENT_URL.includes(origin)) {
        throw new HttpError(403, "This request came from an address that isn't allowed.")
    }

    next()
}

module.exports = { requireOwnOrigin }
