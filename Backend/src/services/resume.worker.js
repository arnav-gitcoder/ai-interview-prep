// Reads one resume or job description in a separate thread. See resume.service.js.
const { parentPort, workerData } = require("node:worker_threads")
const JSZip = require("jszip")
const mammoth = require("mammoth")
const { PDFParse } = require("pdf-parse")

const MAX_PAGES = 20
const MAX_UNPACKED_BYTES = 25 * 1024 * 1024


async function readPdf(bytes) {
    const parser = new PDFParse({ data: bytes })
    const { pages } = await parser.getText({ first: MAX_PAGES })

    return pages.map((page) => page.text).join("\n")
}


/**
 * A DOCX file is a zip archive, and a tiny archive can unpack to gigabytes.
 * This unpacks it piece by piece and stops at the limit.
 */
async function checkUnpackedSize(bytes) {
    const zip = await JSZip.loadAsync(bytes)
    let total = 0

    for (const file of Object.values(zip.files)) {
        await new Promise((resolve, reject) => {
            const stream = file.nodeStream()

            stream.on("data", (chunk) => {
                total += chunk.length
                if (total > MAX_UNPACKED_BYTES) {
                    stream.pause()
                    reject(new Error("The document unpacks to more than the limit"))
                }
            })
            stream.on("end", resolve)
            stream.on("error", reject)
        })
    }
}

async function readDocx(bytes) {
    await checkUnpackedSize(bytes)

    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) })

    return value
}


const readers = { pdf: readPdf, docx: readDocx }

readers[ workerData.type ](workerData.bytes).then(
    (text) => parentPort.postMessage({ text }),
    (err) => parentPort.postMessage({ error: err.message })
)
