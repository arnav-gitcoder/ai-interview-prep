const path = require("node:path")
const { Worker } = require("node:worker_threads")
const HttpError = require("../utils/httpError")
const createLimiter = require("../utils/limiter")
const log = require("../utils/log")

const MAX_CHARS = 30000
const TIMEOUT_MS = 15000
const MAX_HEAP_MB = 256
const MAX_MEMORY_GROWTH_BYTES = 200 * 1024 * 1024

const limit = createLimiter({ running: 2, waiting: 10 })


/**
 * Detects the type from the first bytes of the file, because a file's name and
 * type can be wrong. A DOCX file is a zip archive, which starts with "PK".
 */
function detectType(buffer, name) {
    if (buffer.subarray(0, 1024).includes("%PDF-")) {
        return "pdf"
    }

    if (buffer.subarray(0, 4).equals(Buffer.from([ 0x50, 0x4b, 0x03, 0x04 ]))) {
        return "docx"
    }

    throw new HttpError(400, `Please upload your ${name} as a PDF or DOCX file.`)
}


/**
 * Reads the file in its own thread. A file made to hang the reader or fill the
 * memory then only costs us that thread, and other users don't notice.
 */
function readInWorker(type, buffer) {
    return new Promise((resolve, reject) => {
        const worker = new Worker(path.join(__dirname, "resume.worker.js"), {
            workerData: { type, bytes: Uint8Array.from(buffer) },
            resourceLimits: { maxOldGenerationSizeMb: MAX_HEAP_MB },
            // The text must not reach the logs through library warnings.
            stdout: true,
            stderr: true
        })

        const startMemory = process.memoryUsage.rss()

        const finish = (settle, value) => {
            clearTimeout(timer)
            clearInterval(memoryCheck)
            worker.terminate()
            settle(value)
        }

        const timer = setTimeout(() => finish(reject, new Error("Reading took too long")), TIMEOUT_MS)

        // The heap limit doesn't count binary data, so watch the whole process.
        const memoryCheck = setInterval(() => {
            if (process.memoryUsage.rss() - startMemory > MAX_MEMORY_GROWTH_BYTES) {
                finish(reject, new Error("Reading used too much memory"))
            }
        }, 50)

        worker.once("message", ({ text, error }) => (
            error === undefined ? finish(resolve, text) : finish(reject, new Error(error))
        ))
        worker.once("error", (err) => finish(reject, err))
        worker.once("exit", () => finish(reject, new Error("The reader stopped early")))
    })
}


/**
 * Extracts the text of a PDF or DOCX file. `name` says in messages what the file is.
 */
async function extractText(buffer, name) {
    const type = detectType(buffer, name)

    const text = await limit(async () => {
        try {
            return (await readInWorker(type, buffer)).trim()
        } catch (err) {
            log.warn("file_unreadable", { name, type, bytes: buffer.length, reason: err.message })
            throw new HttpError(400, `This ${name} could not be opened. It may be damaged, password protected or too complex. Try saving it as a new PDF.`)
        }
    })

    if (!text) {
        throw new HttpError(400, `No text was found in this ${name}. If it is a scan, please upload a version with selectable text.`)
    }

    return text.slice(0, MAX_CHARS)
}

const extractResumeText = (buffer) => extractText(buffer, "resume")

/**
 * The user reads and edits this text, so large gaps between lines are closed.
 */
const extractJobDescriptionText = async (buffer) => (
    (await extractText(buffer, "job description")).replace(/[^\S\n]+$/gm, "").replace(/\n{3,}/g, "\n\n")
)

module.exports = { extractResumeText, extractJobDescriptionText }
