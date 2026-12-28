const { GoogleGenAI, ThinkingLevel } = require("@google/genai")
const { z } = require("zod")
const HttpError = require("../utils/httpError")
const log = require("../utils/log")
const { recordTokens } = require("./usage.service")
const { GOOGLE_GENAI_API_KEY, GEMINI_MODEL, GEMINI_FALLBACK_MODEL } = require("../config/env")

// The first model usually answers in seconds, so a long wait means that it is stuck.
// All attempts together fit in the time that the website waits (AI_TIMEOUT in the
// frontend).
const ATTEMPTS = [
    { model: GEMINI_MODEL, timeout: 40000 },
    { model: GEMINI_MODEL, timeout: 40000 },
    { model: GEMINI_FALLBACK_MODEL, timeout: 90000 }
]

// Gemini refuses limits under 10 seconds.
const QUICK_ATTEMPTS = [ { model: GEMINI_MODEL, timeout: 12000 } ]

// A busy model often refuses at once and is free again a moment later. After a
// slower failure or a usage limit, only another model helps.
const FAST_FAILURE_MS = 10000
const RETRY_DELAY_MS = 1500

const ai = new GoogleGenAI({ apiKey: GOOGLE_GENAI_API_KEY })


/**
 * Describes what went wrong. `retry` marks problems that another attempt can solve.
 */
function classify(err) {
    // Google counts usage for each model, so the second one may still have room.
    if (err.status === 429) {
        return { retry: true, status: 503, message: "The AI service is over its usage limit. Please try again in a few minutes." }
    }

    if (err.name === "UnusableAnswer") {
        return { retry: true, status: 502, message: "The AI returned an incomplete answer. Please try again." }
    }

    // A refused key or a wrong model name won't fix itself.
    const isOurMistake = err.status >= 400 && err.status < 500

    return { retry: !isOurMistake, status: 502, message: "The AI service could not be reached. Please try again." }
}


async function askOnce({ userId, model, timeout, thinkingLevel, system, data, schema }) {
    const response = await ai.models.generateContent({
        model,
        contents: JSON.stringify(data),
        config: {
            systemInstruction: system,
            thinkingConfig: { thinkingLevel },
            httpOptions: { timeout },
            responseMimeType: "application/json",
            // Gemini ignores text lengths, so zod checks the whole answer below.
            responseJsonSchema: z.toJSONSchema(schema)
        }
    })

    // Counted before the check, because Google counts unusable answers too.
    const tokens = response.usageMetadata?.totalTokenCount

    if (userId && tokens) {
        await recordTokens(userId, tokens)
    }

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
 *
 * The tokens are added to the count of `userId`, if there is one.
 *
 * `quick` is for small tasks while the user waits: no thinking, and one short attempt.
 */
async function askGemini({ userId, task, system, data, schema, quick = false }) {
    const attempts = quick ? [ ...QUICK_ATTEMPTS ] : [ ...ATTEMPTS ]
    // More thinking made a report take longer than the time limit.
    const thinkingLevel = quick ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW
    const start = Date.now()

    for (let attempt = 1; ; attempt++) {
        const { model, timeout } = attempts.shift()
        const attemptStart = Date.now()

        try {
            const answer = await askOnce({ userId, model, timeout, thinkingLevel, system, data, schema })
            log.info("ai_answered", { task, model, attempt, ms: Date.now() - start })
            return answer
        } catch (err) {
            const { retry, status, message } = classify(err)

            log.error("ai_failed", err, { task, model, attempt, aiStatus: err.status, ms: Date.now() - start })

            const canUseSameModel = err.status !== 429 && Date.now() - attemptStart < FAST_FAILURE_MS

            while (attempts[ 0 ]?.model === model && !canUseSameModel) attempts.shift()

            if (!retry || attempts.length === 0) {
                throw new HttpError(status, message)
            }

            await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS))
        }
    }
}

module.exports = { askGemini }
