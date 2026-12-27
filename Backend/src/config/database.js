const dns = require("dns")
const mongoose = require("mongoose")
const log = require("../utils/log")
const { MONGO_URI, DNS_SERVERS } = require("./env")


async function connectToDB() {

    // Some networks can't resolve the SRV records that MongoDB Atlas uses.
    if (DNS_SERVERS.length > 0) {
        dns.setServers(DNS_SERVERS)
    }

    // Mongoose reconnects by itself. These lines only record it.
    mongoose.connection.on("disconnected", () => log.warn("database_disconnected"))
    mongoose.connection.on("reconnected", () => log.info("database_reconnected"))

    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 })

    console.log("Connected to Database")
}

module.exports = connectToDB
