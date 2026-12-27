const { GoogleGenAI } = require("@google/genai")
const { z } = require("zod")
const HttpError = require("../utils/httpError")
const log = require("../utils/log")
const { GOOGLE_GENAI_API_KEY, GEMINI_MODEL } = require("../config/env")

const ATTEMPT_TIMEOUT_MS = 90000
const RETRY_WINDOW_MS = 45000
const RETRY_DELAY_MS = 1500

const ai = new GoogleGenAI({
    apiKey: GOOGLE_GENAI_API_KEY,
    httpOptions: { timeout: ATTEMPT_TIMEOUT_MS }
})


/**
 * Describes what went wrong. `retry` marks problems that often pass by themselves.
 */
function classify(err) {
    if (err.status === 429) {
        return { retry: false, status: 503, message: "The AI service is over its usage limit. Please try again in a few minutes." }
    }

    if (err.name === "UnusableAnswer") {
        return { retry: true, status: 502, message: "The AI returned an incomplete answer. Please try again." }
    }

    // A refused key or a wrong model name won't fix itself.
    const isOurMistake = err.status >= 400 && err.status < 500

    return { retry: !isOurMistake, status: 502, message: "The AI service could not be reached. Please try again." }
}


async function askOnce(system, data, schema) {
    const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: JSON.stringify(data),
        config: {
            systemInstruction: system,
            responseMimeType: "application/json",
            // Gemini ignores text lengths, so zod checks the whole answer below.
            responseJsonSchema: z.toJSONSchema(schema)
        }
    })

    let json

    try {
        json = JSON.parse(response.text)
    } catch {
        json = undefined
    }

    const result = schema.safeParse(json)

    if (!result.success) {
        // Only the places that failed. The text itself can hold personal details.
        const problems = result.error.issues.slice(0, 5).map((issue) => `${issue.path.join(".") || "answer"}: ${issue.code}`)
        const err = new Error(`${response.candidates?.[ 0 ]?.finishReason ?? "no answer"}; ${problems.join(", ")}`)
        err.name = "UnusableAnswer"
        throw err
    }

    return result.data
}


/**
 * @description Asks Gemini for an answer in the shape of the schema.
 *
 * `system` holds our instructions. `data` holds what users supplied. They are
 * sent separately, and `data` as JSON, so that text in a resume can't pose as
 * instructions or close a section early.
 */
async function askGemini({ task, system, data, schema }) {
    const start = Date.now()

    for (let attempt = 1; ; attempt++) {
        try {
            const answer = await askOnce(system, data, schema)
            log.info("ai_answered", { task, attempt, ms: Date.now() - start })
            return answer
        } catch (err) {
            const { retry, status, message } = classify(err)
            const ms = Date.now() - start

            log.error("ai_failed", err, { task, attempt, aiStatus: err.status, ms })

            if (!retry || attempt === 2 || ms > RETRY_WINDOW_MS) {
                throw new HttpError(status, message)
            }

            await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS))
        }
    }
}

module.exports = { askGemini }
