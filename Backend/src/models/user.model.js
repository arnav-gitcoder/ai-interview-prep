const mongoose = require("mongoose")


const userSchema = new mongoose.Schema({
    username: {
        type: String,
        unique: [ true, "username already taken" ],
        required: true,
    },

    email: {
        type: String,
        unique: [ true, "Account already exists with this email address" ],
        required: true,
    },

    password: {
        type: String,
        required: true
    },

    // Sessions that started before this moment have ended. Missing until the first reset.
    passwordChangedAt: {
        type: Date
    },

    // When the last email with a password link was sent
    resetMailAt: {
        type: Date
    }
})

const userModel = mongoose.model("users", userSchema)

module.exports = userModel