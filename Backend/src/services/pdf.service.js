const puppeteer = require("puppeteer")
const createLimiter = require("../utils/limiter")
const { CHROME_SANDBOX } = require("../config/env")

// Small servers, such as the free plan of Render, need up to half a minute.
const TIMEOUT_MS = 60000

// Each PDF starts a browser, which needs a few hundred MB of memory.
const limit = createLimiter({ running: 1, waiting: 10 })

/**
 * Turns HTML into an A4 PDF.
 *
 * The HTML is written by the AI from text that users supply, so it isn't
 * trusted: scripts are off and the page can't load anything from the network.
 */
async function printHtml(htmlContent) {
    const browser = await puppeteer.launch({
        timeout: TIMEOUT_MS,
        // Most hosts don't let Chrome build its own sandbox inside a container.
        args: CHROME_SANDBOX ? [] : [ "--no-sandbox" ]
    })

    try {
        const page = await browser.newPage()

        page.setDefaultTimeout(TIMEOUT_MS)
        await page.setJavaScriptEnabled(false)
        await page.setRequestInterception(true)
        page.on("request", (request) => {
            const isInline = request.url().startsWith("data:") || request.url() === "about:blank"
            // "aborted" keeps the current page. Other reasons replace it with an error page.
            const settled = isInline ? request.continue() : request.abort("aborted")
            settled.catch(() => { /* the page closed first */ })
        })

        await page.setContent(htmlContent, { waitUntil: "load" })

        return await page.pdf({
            format: "A4", margin: {
                top: "20mm",
                bottom: "20mm",
                left: "15mm",
                right: "15mm"
            }
        })
    } finally {
        await browser.close()
    }
}

/**
 * @description Turns HTML into an A4 PDF, one at a time.
 */
const generatePdfFromHtml = (htmlContent) => limit(() => printHtml(htmlContent))

module.exports = { generatePdfFromHtml }
