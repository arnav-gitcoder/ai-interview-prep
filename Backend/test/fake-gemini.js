// Stands in for Gemini, so tests can check good, bad and missing answers.
const http = require("node:http")

const question = (text, basedOn) => ({
    question: text,
    basedOn,
    intention: "Checks how well you know the topic.",
    answer: "State, props and context changes start a render. Say when memoization helps."
})

const criterion = (rating, key) => ({ rating, [ key ]: "The resume names two React projects." })

const answers = {
    report: () => ({
        title: "React Developer",
        matchCriteria: {
            skills: criterion(3, "reason"),
            experience: criterion(2, "reason"),
            projects: criterion(4, "reason"),
            qualifications: criterion(3, "reason")
        },
        technicalQuestions: [ 1, 2, 3 ].map((n) => question(`When does React render a component again? (${n})`, "React in your resume")),
        behavioralQuestions: [ 1, 2 ].map((n) => question(`Tell me about a bug you owned. (${n})`, "Ownership in the job description")),
        skillGaps: [ { skill: "GraphQL", severity: "high" }, { skill: "Testing", severity: "medium" } ],
        preparationPlan: [ 1, 2, 3 ].map((day) => ({ day, focus: `Topic ${day}`, tasks: [ "Read the guide", "Build an example" ] }))
    }),
    feedback: () => ({
        criteria: {
            relevance: criterion(4, "comment"),
            substance: criterion(3, "comment"),
            detail: criterion(2, "comment"),
            structure: criterion(3, "comment")
        },
        strengths: [ "You name the exact trigger." ],
        improvements: [ "Add an example from one of your projects." ]
    }),
    // Tries everything a hostile resume could make the AI write.
    resume: (url) => ({
        html: `<html><body><h1>Asha Rao</h1><p id="x">React developer</p>
            <script>document.getElementById("x").textContent = "SCRIPT RAN"</script>
            <img src="${url}/leak"><iframe src="${url}/leak"></iframe><iframe src="file:///etc/passwd"></iframe>
            <link rel="stylesheet" href="${url}/leak"><meta http-equiv="refresh" content="0;url=${url}/leak"></body></html>`
    })
}

function taskOf(schema) {
    if (schema.properties.html) return "resume"
    return schema.properties.improvements ? "feedback" : "report"
}

/**
 * `replies` lists how to treat the next requests: a status code, "broken" or
 * "cut". When it is empty, requests get a good answer.
 */
function startFakeGemini() {
    const state = { replies: [], requests: [], leaks: 0 }

    const server = http.createServer(async (req, res) => {
        if (req.url.startsWith("/leak")) {
            state.leaks++
            return res.end()
        }

        const chunks = []
        for await (const chunk of req) chunks.push(chunk)
        const body = JSON.parse(Buffer.concat(chunks).toString())
        state.requests.push({ ...body, model: req.url.match(/models\/([^:]+)/)[ 1 ] })

        const reply = state.replies.shift()
        res.setHeader("Content-Type", "application/json")

        if (typeof reply === "number") {
            res.statusCode = reply
            return res.end(JSON.stringify({ error: { code: reply, message: "Simulated failure" } }))
        }

        const answer = answers[ taskOf(body.generationConfig.responseJsonSchema) ](state.url)
        const text = reply === "cut" ? JSON.stringify(answer).slice(0, 50) : JSON.stringify(reply === "broken" ? {} : answer)

        res.end(JSON.stringify({ candidates: [ { content: { role: "model", parts: [ { text } ] }, finishReason: reply === "cut" ? "MAX_TOKENS" : "STOP" } ] }))
    })

    return new Promise((resolve) => {
        server.listen(0, "127.0.0.1", () => {
            state.url = `http://127.0.0.1:${server.address().port}`
            state.close = () => new Promise((done) => { server.close(done); server.closeAllConnections() })
            resolve(state)
        })
    })
}

module.exports = startFakeGemini
