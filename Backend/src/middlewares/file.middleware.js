const multer = require("multer")

const MAX_FILE_SIZE_MB = 5

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: MAX_FILE_SIZE_MB * 1024 * 1024,
        files: 1
    }
})


module.exports = { upload, MAX_FILE_SIZE_MB }
