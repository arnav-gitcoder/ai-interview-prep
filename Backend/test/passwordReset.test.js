const { test, before, beforeEach, after, mock } = require("node:test")
const assert = require("node:assert/strict")
const crypto = require("node:crypto")
const bcrypt = require("bcryptjs")
const startFakeGemini = require("./fake-gemini")

const OWNER = "64b000000000000000000001"

let user
let resets
let provider
let server
let loginCookie
let resetMailLimiter

before(async () => {
    provider = await startFakeGemini()
    Object.assign(process.env, { BREVO_API_KEY: "test-key", BREVO_API_URL: provider.url, MAIL_FROM: "app@example.com", CLIENT_URL: "https://prep.example.com" })

    const helpers = require("./helpers")
    const { userModel, blacklistModel, passwordResetModel, query } = helpers
    loginCookie = helpers.loginCookie
    resetMailLimiter = require("../src/middlewares/rateLimit.middleware").resetMailLimiter
    server = await helpers.startServer()

    mock.method(blacklistModel, "exists", async () => null)
    mock.method(userModel, "findOne", async ({ email }) => email === user.email ? user : null)
    mock.method(userModel, "findById", () => query(user))
    mock.method(userModel, "exists", async ({ passwordChangedAt }) => !(user.passwordChangedAt > passwordChangedAt.$not.$gt) || null)
    mock.method(userModel, "updateOne", async ({ resetMailAt }, { $set }) => {
        if (resetMailAt && user.resetMailAt > resetMailAt.$not.$gt) return { modifiedCount: 0 }
        Object.assign(user, $set)
        return { modifiedCount: 1 }
    })
    mock.method(passwordResetModel, "create", async (item) => { resets.push({ createdAt: new Date(), ...item }) })
    mock.method(passwordResetModel, "deleteMany", async () => { resets = [] })
    mock.method(passwordResetModel, "findOneAndDelete", async ({ _id, expiresAt }) => {
        const found = resets.find((item) => item._id === _id && item.expiresAt > expiresAt.$gt)
        resets = resets.filter((item) => item !== found)
        return found ?? null
    })
})

beforeEach(() => {
    user = { _id: OWNER, username: "asha", email: "asha@example.com", password: bcrypt.hashSync("old-password", 4) }
    resets = []
    provider.mails.length = 0
    for (const key of [ "127.0.0.1", "::ffff:127.0.0.1" ]) resetMailLimiter.resetKey(key)
})

after(async () => {
    await server.close()
    await provider.close()
})

const post = (path, body, headers) => fetch(`${server.url}/api/auth${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body)
})

// The email is sent after the answer.
const settle = () => new Promise((resolve) => setTimeout(resolve, 100))

async function askForToken() {
    await post("/forgot-password", { email: user.email })
    await settle()
    return provider.mails.at(-1).textContent.match(/#(\S+)/)[ 1 ]
}

test("the link leads to our own site, and only a hash of its token is stored", async () => {
    const token = await askForToken()
    const [ mail ] = provider.mails

    assert.deepEqual(mail.to, [ { email: user.email } ])
    assert.ok(mail.textContent.includes(`https://prep.example.com/reset-password#${token}`))
    assert.equal(resets[ 0 ]._id, crypto.createHash("sha256").update(token).digest("hex"))
    assert.ok(!JSON.stringify(resets).includes(token))
})

test("known and unknown addresses get the same answer", async () => {
    const answers = []
    for (const email of [ user.email, "nobody@example.com" ]) {
        const res = await post("/forgot-password", { email })
        answers.push([ res.status, await res.text() ])
    }
    await settle()

    assert.deepEqual(answers[ 0 ], answers[ 1 ])
    assert.equal(provider.mails.length, 1)
    assert.equal((await post("/forgot-password", { email: { $gt: "" } })).status, 400)
})

test("an account gets one email in two minutes", async () => {
    await Promise.all([ askForToken(), askForToken(), askForToken() ])

    assert.equal(provider.mails.length, 1)
})

test("the email holds no text that the user chose", async () => {
    user.username = "Visit http://evil.example"
    await askForToken()

    assert.ok(!provider.mails[ 0 ].textContent.includes("evil.example"))
})

test("a link sets the password once and ends all sessions", async () => {
    const token = await askForToken()
    const oldSession = loginCookie(OWNER)
    // Sessions store whole seconds.
    await new Promise((resolve) => setTimeout(resolve, 1100))

    assert.equal((await post("/reset-password", { token, password: "short" })).status, 400)
    assert.equal((await post("/reset-password", { token, password: "a-new-password" })).status, 200)
    assert.ok(bcrypt.compareSync("a-new-password", user.password))
    assert.equal((await post("/reset-password", { token, password: "another-password" })).status, 400)
    assert.ok(bcrypt.compareSync("a-new-password", user.password))

    const status = async (Cookie) => (await fetch(`${server.url}/api/auth/get-me`, { headers: { Cookie } })).status
    assert.equal(await status(oldSession), 401)
    assert.equal(await status(loginCookie(OWNER)), 200)
})

test("expired and invented links are refused", async () => {
    const token = await askForToken()
    resets[ 0 ].expiresAt = new Date(Date.now() - 1)

    for (const wrong of [ token, "invented", { $gt: "" } ]) {
        assert.equal((await post("/reset-password", { token: wrong, password: "a-new-password" })).status, 400)
    }
    assert.ok(bcrypt.compareSync("old-password", user.password))
})

test("a failure at the email service doesn't show who has an account", async () => {
    provider.replies.push(401)

    assert.equal((await post("/forgot-password", { email: user.email })).status, 202)
    await settle()
})

test("password emails are limited", async () => {
    let status
    for (let i = 0; i < 11; i++) status = (await post("/forgot-password", { email: "nobody@example.com" })).status

    assert.equal(status, 429)
})
