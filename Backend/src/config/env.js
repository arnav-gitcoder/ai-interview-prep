const { z } = require("zod")

const list = (value) => value.split(",").map((item) => item.trim()).filter(Boolean)

// Browsers send an origin without a trailing slash.
const urlList = (value) => list(value).map((url) => url.replace(/\/+$/, ""))

const envSchema = z.object({
    MONGO_URI: z.string({ error: "is missing" }).min(1, "is missing"),
    JWT_SECRET: z.string({ error: "is missing" }).min(32, "must be at least 32 characters"),
    GOOGLE_GENAI_API_KEY: z.string({ error: "is missing" }).min(1, "is missing"),
    PORT: z.coerce.number().int().positive().default(3000),
    GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
    GEMINI_FALLBACK_MODEL: z.string().min(1).default("gemini-3.6-flash"),
    CLIENT_URL: z.string().default("http://localhost:5173").transform(urlList),
    NODE_ENV: z.enum([ "development", "production", "test" ]).default("development"),
    COOKIE_SAMESITE: z.enum([ "lax", "strict", "none" ]).default("lax"),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    AI_DAILY_LIMIT_PER_USER: z.coerce.number().int().positive().default(40),
    AI_DAILY_LIMIT_TOTAL: z.coerce.number().int().positive().default(500),
    CHROME_SANDBOX: z.enum([ "true", "false" ]).default("true").transform((value) => value === "true"),
    // Password reset emails. Without both, the website doesn't offer a reset.
    BREVO_API_KEY: z.string().trim().default(""),
    BREVO_API_URL: z.url().default("https://api.brevo.com"),
    MAIL_FROM: z.string().trim().default("").refine((value) => !value || z.email().safeParse(value).success, "must be an email address"),
    DNS_SERVERS: z.string().default("").transform(list),
}).superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return

    // Catches development settings that were left in place on a live server.
    const unsafe = env.CLIENT_URL.length === 0 || env.CLIENT_URL.some((url) => (
        !url.startsWith("https://") || /\/\/(localhost|127\.)/.test(url)
    ))

    if (unsafe) {
        ctx.addIssue({ code: "custom", path: [ "CLIENT_URL" ], message: "must be the live https:// address of the website in production" })
    }
})

// Render tells the app its own address, so CLIENT_URL is only needed there for a
// custom domain.
const result = envSchema.safeParse({
    ...process.env,
    CLIENT_URL: process.env.CLIENT_URL || process.env.RENDER_EXTERNAL_URL
})

if (!result.success) {
    const problems = result.error.issues.map((issue) => `  - ${issue.path.join(".")} ${issue.message}`)
    throw new Error(`Check the settings in Backend/.env:\n${problems.join("\n")}`)
}

const env = result.data

module.exports = { ...env, isProduction: env.NODE_ENV === "production" }
