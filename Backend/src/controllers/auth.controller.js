const crypto = require("node:crypto")
const userModel = require("../models/user.model")
const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const { z } = require("zod")
const passwordResetModel = require("../models/passwordReset.model")
const tokenBlacklistModel = require("../models/blacklist.model")
const { deleteAllReports } = require("../services/report.service")
const { canSendMail, sendMail } = require("../services/mail.service")
const log = require("../utils/log")
const HttpError = require("../utils/httpError")
const validate = require("../utils/validate")
const { JWT_SECRET, COOKIE_SAMESITE, CLIENT_URL, isProduction } = require("../config/env")

const SESSION_MS = 24 * 60 * 60 * 1000
const RESET_LINK_MS = 60 * 60 * 1000
// How long an account waits before it gets another password email.
const RESET_PAUSE_MS = 2 * 60 * 1000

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

const newPassword = z.string("Please enter a password.")
    .min(8, "The password needs at least 8 characters.")
    .refine(fitsBcrypt, "The password is too long.")

const registerSchema = z.object({
    username: z.string("Please enter a username.").trim()
        .min(3, "The username needs at least 3 characters.")
        .max(30, "The username can have at most 30 characters."),
    email: z.string("Please enter an email address.").trim().toLowerCase()
        .pipe(z.email("Please enter a valid email address.")),
    password: newPassword
})

const forgotPasswordSchema = z.object({
    email: z.string("Please enter your email address.").trim().min(1, "Please enter your email address.")
})

const resetPasswordSchema = z.object({
    token: z.string("This link is not complete. Please open it from the email again.").min(1).max(200),
    password: newPassword
})

const deleteAccountSchema = z.object({
    password: z.string("Please enter your password.").min(1, "Please enter your password.")
})

const loginSchema = z.object({
    email: z.string("Please enter your email address.").trim().min(1, "Please enter your email address."),
    password: z.string("Please enter your password.").min(1, "Please enter your password.")
})


const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex")

// Accounts from before emails were saved in lower case keep their spelling.
const findUserByEmail = async (email) => (
    await userModel.findOne({ email }) ?? await userModel.findOne({ email: email.toLowerCase() })
)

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

    const user = await findUserByEmail(email)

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
 * @name getOptionsController
 * @description what the login page can offer
 * @access Public
 */
function getOptionsController(req, res) {
    res.status(200).json({
        message: "Options fetched successfully.",
        passwordReset: canSendMail
    })
}


async function sendResetLink(email) {
    const user = await findUserByEmail(email)

    if (!user) return

    // Checking and saving the time in one step stops several requests at once from
    // sending several emails.
    const { modifiedCount } = await userModel.updateOne(
        { _id: user._id, resetMailAt: { $not: { $gt: new Date(Date.now() - RESET_PAUSE_MS) } } },
        { $set: { resetMailAt: new Date() } }
    )

    if (modifiedCount === 0) return

    const token = crypto.randomBytes(32).toString("base64url")

    await passwordResetModel.create({ _id: hashToken(token), user: user._id, expiresAt: new Date(Date.now() + RESET_LINK_MS) })

    // Browsers never send the part after "#" to a server, so the token stays out of
    // every log. The address comes from our settings, because a request can fake its host.
    const link = `${CLIENT_URL[ 0 ]}/reset-password#${token}`

    // No username: anyone can sign up with someone else's address, and would choose
    // text that this person reads in an email from us.
    await sendMail({
        to: user.email,
        subject: "Set a new password for AI Interview Prep",
        text: `Hello,\n\nOpen this link to set a new password. It works once, for one hour:\n\n${link}\n\nIf you didn't ask for this, you can ignore this email. Your password stays the same.`
    })
}

/**
 * @name forgotPasswordController
 * @description email a link that sets a new password, expects email in the request body
 * @access Public
 */
async function forgotPasswordController(req, res) {

    const { email } = validate(forgotPasswordSchema, req.body)

    if (!canSendMail) {
        throw new HttpError(503, "Password reset isn't available on this site yet.")
    }

    // Not awaited: the time until the answer would reveal who has an account.
    sendResetLink(email).catch((err) => log.error("reset_mail_failed", err))

    res.status(202).json({
        message: "If an account uses this email address, a link is on its way. It works for one hour."
    })
}


/**
 * @name resetPasswordController
 * @description set a new password and end all sessions, expects token and password in the request body
 * @access Public
 */
async function resetPasswordController(req, res) {

    const { token, password } = validate(resetPasswordSchema, req.body)

    const hash = await bcrypt.hash(password, 10)

    // Finding and deleting in one step lets each link work only once.
    const reset = await passwordResetModel.findOneAndDelete({ _id: hashToken(token), expiresAt: { $gt: new Date() } })

    if (!reset) {
        throw new HttpError(400, "This link has expired or was already used. Please ask for a new one.")
    }

    await userModel.updateOne({ _id: reset.user }, {
        // Sessions store their start in whole seconds.
        $set: { password: hash, passwordChangedAt: new Date(Math.floor(Date.now() / 1000) * 1000) }
    })
    await passwordResetModel.deleteMany({ user: reset.user })

    log.info("password_reset")

    res.clearCookie("token", cookieOptions)

    res.status(200).json({
        message: "Your new password is saved. Please log in with it."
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
    await passwordResetModel.deleteMany({ user: user._id })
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
    getOptionsController,
    forgotPasswordController,
    resetPasswordController,
    logoutUserController,
    getMeController,
    deleteAccountController
}
