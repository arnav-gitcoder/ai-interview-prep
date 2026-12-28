const { Router } = require('express')
const authController = require("../controllers/auth.controller")
const authMiddleware = require("../middlewares/auth.middleware")
const { passwordLimiter, registerLimiter, resetMailLimiter } = require("../middlewares/rateLimit.middleware")

const authRouter = Router()

/**
 * @route POST /api/auth/register
 * @description Register a new user
 * @access Public
 */
authRouter.post("/register", registerLimiter, authController.registerUserController)


/**
 * @route POST /api/auth/login
 * @description login user with email and password
 * @access Public
 */
authRouter.post("/login", passwordLimiter, authController.loginUserController)


/**
 * @route GET /api/auth/options
 * @description says whether the website can offer a password reset
 * @access Public
 */
authRouter.get("/options", authController.getOptionsController)


/**
 * @route POST /api/auth/forgot-password
 * @description email a link that sets a new password, expects email
 * @access Public
 */
authRouter.post("/forgot-password", resetMailLimiter, authController.forgotPasswordController)


/**
 * @route POST /api/auth/reset-password
 * @description set a new password, expects the token from the link and the password
 * @access Public
 */
authRouter.post("/reset-password", passwordLimiter, authController.resetPasswordController)


/**
 * @route POST /api/auth/logout
 * @description clear token from user cookie and add the token in blacklist
 * @access public
 */
authRouter.post("/logout", authController.logoutUserController)


/**
 * @route GET /api/auth/get-me
 * @description get the current logged in user details
 * @access private
 */
authRouter.get("/get-me", authMiddleware.authUser, authController.getMeController)


/**
 * @route DELETE /api/auth/account
 * @description delete the account with all its data, expects the password in the request body
 * @access private
 */
authRouter.delete("/account", authMiddleware.authUser, passwordLimiter, authController.deleteAccountController)


module.exports = authRouter