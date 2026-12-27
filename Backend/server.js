require("dotenv").config({ path: require("path").join(__dirname, ".env"), quiet: true })

const mongoose = require("mongoose")

// Hosting services usually allow 30 seconds before they force a stop.
const SHUTDOWN_MS = 25000

async function start() {
    const { PORT } = require("./src/config/env")
    const app = require("./src/app")
    const connectToDB = require("./src/config/database")

    await connectToDB()

    const server = app.listen(PORT, (err) => {
        if (err) {
            return fail(err)
        }
        console.log(`Server is running on port ${PORT}`)
    })

    process.once("SIGTERM", () => stop(server))
    process.once("SIGINT", () => stop(server))
}

/**
 * Lets running requests finish before a restart or a new version.
 */
function stop(server) {
    console.log("Stopping the server")

    setTimeout(() => process.exit(1), SHUTDOWN_MS).unref()

    server.close(async () => {
        await mongoose.disconnect()
        process.exit(0)
    })
}

function fail(err) {
    console.error(`\nThe server could not start.\n${err.message}\n`)
    process.exit(1)
}

start().catch(fail)
