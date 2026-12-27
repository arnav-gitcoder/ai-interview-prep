/**
 * Writes one JSON object per line, which hosting services can search.
 *
 * Never pass resumes, answers, emails, tokens or request bodies in here.
 */
function write(level, event, details) {
    if (process.env.NODE_ENV === "test") return

    const line = JSON.stringify({ time: new Date().toISOString(), level, event, ...details })

    console[ level === "info" ? "log" : "error" ](line)
}

/**
 * Describes an error for the log. Database messages can quote the user's data
 * (a duplicate email, for example), so those keep only their name and code.
 */
function describeError(err) {
    const isDatabaseError = /^(Mongo|Mongoose|Validation|Cast|BSON)/.test(err.name)

    return {
        error: err.name,
        code: err.code,
        message: isDatabaseError ? undefined : err.message?.slice(0, 300),
        fields: err.errors ? Object.keys(err.errors) : undefined,
        at: err.stack?.split("\n").filter((line) => line.trim().startsWith("at ")).slice(0, 5).map((line) => line.trim())
    }
}

module.exports = {
    info: (event, details) => write("info", event, details),
    warn: (event, details) => write("warn", event, details),
    error: (event, err, details) => write("error", event, { ...describeError(err), ...details })
}
