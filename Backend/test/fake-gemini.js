// Stands in for Gemini, so tests can check good, bad and missing answers. It also
// collects the emails that would go to Brevo.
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
    quiz: () => ({
        questions: Array.from({ length: 15 }, (_, i) => ({
            topic: i % 2 ? "Refs" : "State",
            question: `Which hook keeps state? (${i + 1})`,
            options: [ `useState ${i}`, `useMemo ${i}`, `useRef ${i}`, `useId ${i}` ],
            correctIndex: 0,
            explanation: "useState keeps a value between renders."
        }))
    }),
    interviewQuestions: (url, schema) => ({
        questions: Array.from({ length: schema.properties.questions.minItems }, (_, i) => ({ ...question(`Written question ${i + 1}?`, "React"), section: "technical" }))
    }),
    codingProblem: () => ({
        title: "First repeated word",
        statement: "Return the first word that appears twice in the text, or an empty text.",
        examples: [ { input: "\"a b a\"", output: "\"a\"", explanation: "a comes back first." }, { input: "\"a b\"", output: "\"\"", explanation: "" } ],
        constraints: [ "The text has at most 100000 characters." ],
        starterCode: "function firstRepeated(text) {\n  // Your code here\n}",
        solution: "function firstRepeated(text) { /* THE SOLUTION */ }",
        approach: "Keep the words seen so far in a set. Linear time and memory."
    }),
    codeFeedback: () => ({
        criteria: {
            correctness: criterion(3, "comment"),
            edgeCases: criterion(1, "comment"),
            efficiency: criterion(4, "comment"),
            readability: criterion(3, "comment")
        },
        strengths: [ "You use a set." ],
        improvements: [ "Handle an empty text." ]
    }),
    followUp: () => ({ reply: "Thanks, that is clear.", followUp: "What would you do differently today?" }),
    review: (url, schema) => ({
        questions: Array.from({ length: schema.properties.questions.minItems }, () => ({
            relevance: 4, substance: 3, detail: 2, structure: 3, comment: "Clear, but add a number."
        })),
        strengths: [ "You answer directly." ],
        improvements: [ "Name the result of your work." ]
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
    if (schema.properties.followUp) return "followUp"
    if (schema.properties.starterCode) return "codingProblem"
    if (schema.properties.criteria?.properties.correctness) return "codeFeedback"
    if (schema.properties.questions?.items.properties.section) return "interviewQuestions"
    if (schema.properties.questions) return schema.properties.strengths ? "review" : "quiz"
    return schema.properties.improvements ? "feedback" : "report"
}

/**
 * `replies` lists how to treat the next requests: a status code, "broken" or
 * "cut". `answers` lists answers to give as they are. When both are empty,
 * requests get a good answer.
 */
function startFakeGemini() {
    const state = { replies: [], answers: [], requests: [], mails: [], leaks: 0 }

    const server = http.createServer(async (req, res) => {
        if (req.url.startsWith("/leak")) {
            state.leaks++
            return res.end()
        }

        const chunks = []
        for await (const chunk of req) chunks.push(chunk)
        const body = JSON.parse(Buffer.concat(chunks).toString())

        if (req.url === "/v3/smtp/email") {
            state.mails.push(body)
            res.statusCode = state.replies.shift() ?? 201
            return res.end("{}")
        }

        state.requests.push({ ...body, model: req.url.match(/models\/([^:]+)/)[ 1 ] })

        const reply = state.replies.shift()
        res.setHeader("Content-Type", "application/json")

        if (typeof reply === "number") {
            res.statusCode = reply
            return res.end(JSON.stringify({ error: { code: reply, message: "Simulated failure" } }))
        }

        const schema = body.generationConfig.responseJsonSchema
        const answer = state.answers.shift() ?? answers[ taskOf(schema) ](state.url, schema)
        const text = reply === "cut" ? JSON.stringify(answer).slice(0, 50) : JSON.stringify(reply === "broken" ? {} : answer)

        res.end(JSON.stringify({ candidates: [ { content: { role: "model", parts: [ { text } ] }, finishReason: reply === "cut" ? "MAX_TOKENS" : "STOP" } ], usageMetadata: { totalTokenCount: 1500 } }))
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
