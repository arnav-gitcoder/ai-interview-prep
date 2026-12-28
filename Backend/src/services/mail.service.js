const { BREVO_API_KEY, BREVO_API_URL, MAIL_FROM } = require("../config/env")

const TIMEOUT_MS = 10000

const canSendMail = Boolean(BREVO_API_KEY && MAIL_FROM)

/**
 * @description Sends an email through Brevo. It uses their web API, because free
 * hosting plans often block the ports that normal email needs.
 */
async function sendMail({ to, subject, text }) {
    const response = await fetch(`${BREVO_API_URL}/v3/smtp/email`, {
        method: "POST",
        headers: { "api-key": BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
            sender: { name: "AI Interview Prep", email: MAIL_FROM },
            to: [ { email: to } ],
            subject,
            textContent: text
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS)
    })

    if (!response.ok) {
        // Brevo's explanation can quote the address, so only its short code is kept.
        const { code } = await response.json().catch(() => ({}))
        throw new Error(`Brevo refused the email: ${response.status} ${code ?? ""}`.trim())
    }
}

module.exports = { canSendMail, sendMail }
