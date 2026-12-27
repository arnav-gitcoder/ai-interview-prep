// Creates Backend/.env from the example file, with a random JWT_SECRET.
// Leaves an existing file alone.
const crypto = require("node:crypto")
const fs = require("node:fs")
const path = require("node:path")

const folder = path.join(__dirname, "..", "Backend")
const target = path.join(folder, ".env")

if (fs.existsSync(target)) {
    console.log("\nBackend/.env already exists, so it was left as it is.")
} else {
    const example = fs.readFileSync(path.join(folder, ".env.example"), "utf8")
    const secret = crypto.randomBytes(48).toString("hex")

    fs.writeFileSync(target, example.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${secret}`))
    console.log("\nCreated Backend/.env. Open it and fill in MONGO_URI and GOOGLE_GENAI_API_KEY.")
}
