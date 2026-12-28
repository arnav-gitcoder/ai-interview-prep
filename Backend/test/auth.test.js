const { test, before, after, mock } = require("node:test")
const assert = require("node:assert/strict")
const bcrypt = require("bcryptjs")
const { userModel, blacklistModel, reportModel, answerModel, mockInterviewModel, quizResultModel, codingChallengeModel, loginCookie, query, startServer } = require("./helpers")

const user = { _id: "64b000000000000000000001", username: "asha", email: "asha@example.com", password: bcrypt.hashSync("correct-horse", 4) }

let server
let blocked
let deleted

before(async () => {
    server = await startServer()
    blocked = []
    deleted = []
    mock.method(userModel, "findOne", async ({ email }) => email === user.email ? user : null)
    mock.method(userModel, "findById", (id) => query(id === user._id ? user : null))
    mock.method(userModel, "exists", async ({ _id }) => _id === user._id || null)
    mock.method(userModel, "deleteOne", async ({ _id }) => { deleted.push([ "user", _id ]) })
    mock.method(reportModel, "deleteMany", async (filter) => { deleted.push([ "reports", filter.user ]) })
    mock.method(answerModel, "deleteMany", async (filter) => { deleted.push([ "answers", filter.user ]) })
    mock.method(mockInterviewModel, "deleteMany", async (filter) => { deleted.push([ "interviews", filter.user ]) })
    mock.method(quizResultModel, "deleteMany", async (filter) => { deleted.push([ "quizzes", filter.user ]) })
    mock.method(codingChallengeModel, "deleteMany", async (filter) => { deleted.push([ "code", filter.user ]) })
    mock.method(userModel, "create", async (data) => ({ _id: user._id, ...data }))
    mock.method(blacklistModel, "create", async (entry) => { blocked.push(entry) })
    mock.method(blacklistModel, "exists", async ({ token }) => blocked.some((entry) => entry.token === token) || null)
})

after(() => server.close())

const post = (path, body, headers = {}) => fetch(server.url + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body)
})

test("login sets a cookie that scripts can't read", async () => {
    const res = await post("/api/auth/login", { email: user.email, password: "correct-horse" })

    assert.equal(res.status, 200)
    assert.match(res.headers.get("set-cookie"), /token=.+HttpOnly.+SameSite=Lax/)
    assert.equal((await res.json()).user.password, undefined)
})

test("a wrong password and an unknown email give the same answer", async () => {
    for (const body of [ { email: user.email, password: "wrong" }, { email: "no@example.com", password: "wrong" } ]) {
        const res = await post("/api/auth/login", body)

        assert.equal(res.status, 401)
        assert.equal((await res.json()).message, "Invalid email or password")
    }
})

test("login rejects database operators in place of text", async () => {
    const res = await post("/api/auth/login", { email: { $gt: "" }, password: "correct-horse" })

    assert.equal(res.status, 400)
})

test("requests without a body get a clear error", async () => {
    const res = await fetch(`${server.url}/api/auth/login`, { method: "POST" })

    assert.equal(res.status, 400)
})

test("registration checks the email and password", async () => {
    const good = { username: "ravi", email: "ravi@example.com", password: "long-enough" }

    assert.equal((await post("/api/auth/register", good)).status, 201)
    assert.equal((await post("/api/auth/register", { ...good, email: "nope" })).status, 400)
    assert.equal((await post("/api/auth/register", { ...good, password: "short" })).status, 400)
})

test("a token stops working after logout", async () => {
    const Cookie = loginCookie(user._id)

    assert.equal((await post("/api/auth/logout", {}, { Cookie })).status, 200)
    assert.equal((await fetch(`${server.url}/api/interview`, { headers: { Cookie } })).status, 401)
})

test("emails are saved in lower case, and any spelling can log in", async () => {
    const res = await post("/api/auth/register", { username: "mira", email: "Mira@Example.com", password: "long-enough" })

    assert.equal((await res.json()).user.email, "mira@example.com")
    assert.equal((await post("/api/auth/login", { email: "Asha@Example.com", password: "correct-horse" })).status, 200)
})

test("other websites can't act with a user's cookie", async () => {
    const Cookie = loginCookie(user._id)

    assert.equal((await post("/api/auth/logout", {}, { Cookie, Origin: "https://evil.example" })).status, 403)
    assert.equal((await post("/api/auth/login", { email: user.email, password: "correct-horse" }, { Origin: "http://localhost:5173" })).status, 200)
})

test("a token signed with another method is refused", async () => {
    const jwt = require("jsonwebtoken")

    for (const algorithm of [ "none", "HS512" ]) {
        const token = jwt.sign({ id: user._id }, algorithm === "none" ? null : process.env.JWT_SECRET, { algorithm })
        const res = await fetch(`${server.url}/api/auth/get-me`, { headers: { Cookie: `token=${token}` } })

        assert.equal(res.status, 401)
    }
})

test("deleting an account needs the password and removes everything", async () => {
    const remove = (password) => fetch(`${server.url}/api/auth/account`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Cookie: loginCookie(user._id) },
        body: JSON.stringify({ password })
    })

    assert.equal((await remove("wrong")).status, 403)
    assert.deepEqual(deleted, [])

    assert.equal((await remove("correct-horse")).status, 200)
    assert.deepEqual(deleted, [ [ "answers", user._id ], [ "interviews", user._id ], [ "quizzes", user._id ], [ "code", user._id ], [ "reports", user._id ], [ "user", user._id ] ])
})

test("private answers are never cached, and the server doesn't name its software", async () => {
    const res = await fetch(`${server.url}/api/auth/get-me`, { headers: { Cookie: loginCookie(user._id) } })

    assert.equal(res.status, 200)
    assert.equal(res.headers.get("cache-control"), "no-store")
    assert.equal(res.headers.get("x-powered-by"), null)
})

test("a session for a deleted account ends", async () => {
    const res = await fetch(`${server.url}/api/auth/get-me`, { headers: { Cookie: loginCookie("64b000000000000000000009") } })

    assert.equal(res.status, 401)
})

test("repeated wrong passwords are blocked", async () => {
    let status

    for (let i = 0; i < 21; i++) {
        status = (await post("/api/auth/login", { email: user.email, password: "wrong" })).status
    }

    assert.equal(status, 429)
})
