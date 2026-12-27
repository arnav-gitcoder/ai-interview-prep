const crypto = require("node:crypto")
const userModel = require("../models/user.model")
const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const { z } = require("zod")
const tokenBlacklistModel = require("../models/blacklist.model")
const { deleteAllReports } = require("../services/report.service")
const log = require("../utils/log")
const HttpError = require("../utils/httpError")
const validate = require("../utils/validate")
const { JWT_SECRET, COOKIE_SAMESITE, isProduction } = require("../config/env")

const SESSION_MS = 24 * 60 * 60 * 1000

const cookieOptions = {
    httpOnly: true,
    secure: isProduction || COOKIE_SAMESITE === "none",
    sameSite: COOKIE_SAMESITE
}

// bcrypt ignores everything after the first 72 bytes of a password.
const fitsBcrypt = (password) => Buffer.byteLength(password) <= 72

// Compared against when the email is unknown, so that both cases take equally
// long and the response time doesn't reveal who has an account.
const UNKNOWN_USER_HASH = bcrypt.hashSync("no account has this password", 10)

const registerSchema = z.object({
    username: z.string("Please enter a username.").trim()
        .min(3, "The username needs at least 3 characters.")
        .max(30, "The username can have at most 30 characters."),
    email: z.string("Please enter an email address.").trim().toLowerCase()
        .pipe(z.email("Please enter a valid email address.")),
    password: z.string("Please enter a password.")
        .min(8, "The password needs at least 8 characters.")
        .refine(fitsBcrypt, "The password is too long.")
})

const deleteAccountSchema = z.object({
    password: z.string("Please enter your password.").min(1, "Please enter your password.")
})

const loginSchema = z.object({
    email: z.string("Please enter your email address.").trim().min(1, "Please enter your email address."),
    password: z.string("Please enter your password.").min(1, "Please enter your password.")
})


function startSession(res, user) {
    const token = jwt.sign(
        { id: user._id, username: user.username },
        JWT_SECRET,
        // The id makes every token unique. Without it, two logins in the same second
        // would share one token, and logging out of one would end both.
        { expiresIn: SESSION_MS / 1000, jwtid: crypto.randomUUID() }
    )

    res.cookie("token", token, { ...cookieOptions, maxAge: SESSION_MS })
}

function toPublicUser(user) {
    return {
        id: user._id,
        username: user.username,
        email: user.email
    }
}


/**
 * @name registerUserController
 * @description register a new user, expects username, email and password in the request body
 * @access Public
 */
async function registerUserController(req, res) {

    const { username, email, password } = validate(registerSchema, req.body)

    const alreadyExists = new HttpError(409, "Account already exists with this email address or username")

    const isUserAlreadyExists = await userModel.exists({
        $or: [ { username }, { email } ]
    })

    if (isUserAlreadyExists) {
        throw alreadyExists
    }

    const hash = await bcrypt.hash(password, 10)

    let user

    try {
        user = await userModel.create({
            username,
            email,
            password: hash
        })
    } catch (err) {
        // Two sign-ups at the same moment: the unique index rejects the second.
        throw err.code === 11000 ? alreadyExists : err
    }

    startSession(res, user)

    res.status(201).json({
        message: "User registered successfully",
        user: toPublicUser(user)
    })

}


/**
 * @name loginUserController
 * @description login a user, expects email and password in the request body
 * @access Public
 */
async function loginUserController(req, res) {

    const { email, password } = validate(loginSchema, req.body)

    // Accounts from before emails were saved in lower case keep their spelling.
    const user = await userModel.findOne({ email }) ?? await userModel.findOne({ email: email.toLowerCase() })

    const isPasswordValid = await bcrypt.compare(password, user?.password ?? UNKNOWN_USER_HASH)

    if (!user || !isPasswordValid) {
        throw new HttpError(401, "Invalid email or password")
    }

    startSession(res, user)

    res.status(200).json({
        message: "User logged in successfully.",
        user: toPublicUser(user)
    })
}


/**
 * @name logoutUserController
 * @description clear token from user cookie and add the token in blacklist
 * @access public
 */
async function logoutUserController(req, res) {
    const token = req.cookies.token

    res.clearCookie("token", cookieOptions)

    let decoded = null

    try {
        decoded = jwt.verify(token, JWT_SECRET, { algorithms: [ "HS256" ] })
    } catch {
        // A missing, forged or expired token has nothing to block.
    }

    if (decoded) {
        await tokenBlacklistModel.create({ token, expiresAt: new Date(decoded.exp * 1000) })
    }

    res.status(200).json({
        message: "User logged out successfully"
    })
}

/**
 * @name getMeController
 * @description get the current logged in user details.
 * @access private
 */
async function getMeController(req, res) {

    const user = await userModel.findById(req.user.id).orFail()

    res.status(200).json({
        message: "User details fetched successfully",
        user: toPublicUser(user)
    })

}

/**
 * @name deleteAccountController
 * @description delete the logged in user with all their reports and answers, expects the password in the request body
 * @access private
 */
async function deleteAccountController(req, res) {

    const { password } = validate(deleteAccountSchema, req.body)

    const user = await userModel.findById(req.user.id).orFail()

    if (!await bcrypt.compare(password, user.password)) {
        throw new HttpError(403, "This password is not correct.")
    }

    // The account goes last. If something fails before that, the user can try again.
    await deleteAllReports(user._id)
    await userModel.deleteOne({ _id: user._id })

    log.info("account_deleted")

    res.clearCookie("token", cookieOptions)

    res.status(200).json({
        message: "Your account and all its data were deleted."
    })
}


module.exports = {
    registerUserController,
    loginUserController,
    logoutUserController,
    getMeController,
    deleteAccountController
}
