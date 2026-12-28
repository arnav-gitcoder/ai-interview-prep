const jwt = require("jsonwebtoken")
const tokenBlacklistModel = require("../models/blacklist.model")
const userModel = require("../models/user.model")
const { JWT_SECRET } = require("../config/env")


async function authUser(req, res, next) {

    const token = req.cookies.token

    if (!token) {
        return res.status(401).json({
            message: "Token not provided."
        })
    }

    let decoded

    try {
        decoded = jwt.verify(token, JWT_SECRET, { algorithms: [ "HS256" ] })
    } catch {
        return res.status(401).json({
            message: "Invalid token."
        })
    }

    // The account check ends every session of a deleted account, and all sessions
    // from before a password reset.
    const [ isTokenBlacklisted, userExists ] = await Promise.all([
        tokenBlacklistModel.exists({ token }),
        userModel.exists({ _id: decoded.id, passwordChangedAt: { $not: { $gt: new Date(decoded.iat * 1000) } } })
    ])

    if (isTokenBlacklisted || !userExists) {
        return res.status(401).json({
            message: "Invalid token."
        })
    }

    req.user = decoded

    next()
}


module.exports = { authUser }
