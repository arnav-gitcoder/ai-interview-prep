const multer = require("multer")
const HttpError = require("../utils/httpError")
const log = require("../utils/log")
const { MAX_FILE_SIZE_MB } = require("./file.middleware")


function notFound(req, res) {
    res.status(404).json({ message: "Not found." })
}


function toHttpError(err) {
    if (err instanceof HttpError) {
        return err
    }

    if (err instanceof multer.MulterError) {
        return err.code === "LIMIT_FILE_SIZE"
            ? new HttpError(413, `The resume must be smaller than ${MAX_FILE_SIZE_MB} MB.`)
            : new HttpError(400, "The upload could not be read. Please try again.")
    }

    // Errors from express.json(), such as malformed JSON
    if (err.type?.startsWith("entity.")) {
        return new HttpError(err.status, "The request could not be read.")
    }

    // Two requests tried to save the same thing at the same moment.
    if (err.code === 11000) {
        return new HttpError(409, "This was already saved by another request. Please refresh the page.")
    }

    return null
}


// Express recognises an error handler by its four parameters.
function errorHandler(err, req, res, next) {
    if (res.headersSent) {
        return next(err)
    }

    const httpError = toHttpError(err)

    if (!httpError) {
        log.error("request_failed", err, { id: req.id })
    }

    res.status(httpError?.status ?? 500).json({
        message: httpError?.message ?? "Something went wrong on the server. Please try again."
    })
}

module.exports = { notFound, errorHandler }
