const HttpError = require("./httpError")

/**
 * Returns the parsed data, or throws a 400 with the first problem found.
 */
function validate(schema, data) {
    const result = schema.safeParse(data ?? {})

    if (!result.success) {
        throw new HttpError(400, result.error.issues[ 0 ].message)
    }

    return result.data
}

module.exports = validate
