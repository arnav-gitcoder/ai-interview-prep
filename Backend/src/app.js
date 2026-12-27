const express = require("express")
const mongoose = require("mongoose")
const cookieParser = require("cookie-parser")
const cors = require("cors")
const helmet = require("helmet")
const { CLIENT_URL, TRUST_PROXY, isProduction } = require("./config/env")
const { notFound, errorHandler } = require("./middlewares/error.middleware")
const { requireOwnOrigin } = require("./middlewares/csrf.middleware")
const { requestLog } = require("./middlewares/requestLog.middleware")
const { apiLimiter } = require("./middlewares/rateLimit.middleware")

const app = express()

app.set("trust proxy", TRUST_PROXY)

app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            // Only a live server has HTTPS to upgrade to.
            upgradeInsecureRequests: isProduction ? [] : null
        }
    }
}))

/* for the hosting service: is the server up, and can it reach the database? */
app.get("/api/health", (req, res) => {
    const isConnected = mongoose.connection.readyState === mongoose.ConnectionStates.connected

    res.set("Cache-Control", "no-store")
    res.status(isConnected ? 200 : 503).json({ status: isConnected ? "ok" : "database unavailable" })
})

app.use("/api", requestLog, apiLimiter)

/* shows visitors their own address, to check the TRUST_PROXY setting */
app.get("/api/ip", (req, res) => {
    res.set("Cache-Control", "no-store")
    res.json({ ip: req.ip })
})

app.use("/api", cors({
    origin: CLIENT_URL,
    credentials: true
}))
app.use("/api", requireOwnOrigin)
app.use("/api", (req, res, next) => {
    // Answers contain personal data, so browsers and proxies must not keep them.
    res.set("Cache-Control", "no-store")
    next()
})
app.use(express.json())
app.use(cookieParser())

/* require all the routes here */
const authRouter = require("./routes/auth.routes")
const interviewRouter = require("./routes/interview.routes")
const websiteRouter = require("./routes/website.routes")


/* using all the routes here */
app.use("/api/auth", authRouter)
app.use("/api/interview", interviewRouter)
app.use("/api", notFound)
app.use(websiteRouter())

app.use(notFound)
app.use(errorHandler)


module.exports = app
