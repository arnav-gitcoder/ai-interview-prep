const fs = require("node:fs")
const path = require("node:path")
const compression = require("compression")
const express = require("express")

const DIST = path.join(__dirname, "../../../Frontend/dist")

/**
 * Serves the built website from the same address as the API, so that the login
 * cookie works everywhere. Skipped when the website hasn't been built.
 */
function websiteRouter() {
    const router = express.Router()

    if (!fs.existsSync(path.join(DIST, "index.html"))) {
        return router
    }

    router.use(compression())

    // These file names change with their content, so browsers can keep them.
    router.use("/assets", express.static(path.join(DIST, "assets"), { immutable: true, maxAge: "1y", fallthrough: false }))
    router.use(express.static(DIST, { index: false }))

    // Every other address is a page of the website.
    router.get("/{*page}", (req, res) => {
        res.set("Cache-Control", "no-cache")
        res.sendFile(path.join(DIST, "index.html"))
    })

    return router
}

module.exports = websiteRouter
