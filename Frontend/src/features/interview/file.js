export const MAX_FILE_SIZE_MB = 5

/**
 * Says what is wrong with a chosen file, or returns an empty text. The server
 * checks the content as well.
 */
export function findFileProblem(file) {
    if (!/\.(pdf|docx)$/i.test(file.name)) {
        return "Please choose a PDF or DOCX file."
    }

    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
        return `The file must be smaller than ${MAX_FILE_SIZE_MB} MB.`
    }

    return ""
}
