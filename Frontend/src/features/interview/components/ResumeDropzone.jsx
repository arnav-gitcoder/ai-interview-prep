import { useRef, useState } from 'react'

const MAX_FILE_SIZE_MB = 5

function findProblem(file) {
    if (!/\.(pdf|docx)$/i.test(file.name)) {
        return "Please choose a PDF or DOCX file."
    }

    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
        return `The resume must be smaller than ${MAX_FILE_SIZE_MB} MB.`
    }

    return ""
}

const ResumeDropzone = ({ file, onChange }) => {
    const inputRef = useRef(null)
    const [ error, setError ] = useState("")
    const [ dragging, setDragging ] = useState(false)

    const choose = (chosen) => {
        // Clearing the input lets the user pick the same file again.
        inputRef.current.value = ""

        if (!chosen) return

        const problem = findProblem(chosen)
        setError(problem)
        if (!problem) onChange(chosen)
    }

    const handleDrop = (e) => {
        e.preventDefault()
        setDragging(false)
        choose(e.dataTransfer.files[ 0 ])
    }

    return (
        <>
            <label
                className={`dropzone ${dragging ? 'dropzone--active' : ''}`}
                onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                onDragLeave={() => { setDragging(false) }}
                onDrop={handleDrop}
            >
                <span className='dropzone__icon'>
                    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 16 12 12 8 16" /><line x1="12" y1="12" x2="12" y2="21" /><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" /></svg>
                </span>
                <span className='dropzone__title'>{file ? file.name : "Click to upload or drag & drop"}</span>
                <span className='dropzone__subtitle'>{file ? "Click to choose a different file" : `PDF or DOCX (Max ${MAX_FILE_SIZE_MB}MB)`}</span>
                <input
                    ref={inputRef}
                    className='dropzone__input'
                    type='file'
                    aria-label='Upload resume'
                    accept='.pdf,.docx'
                    onChange={(e) => { choose(e.target.files[ 0 ]) }}
                />
            </label>
            {file && (
                <button type='button' className='dropzone-remove' onClick={() => { onChange(null) }}>Remove file</button>
            )}
            {error && <p className='form-error' role='alert'>{error}</p>}
        </>
    )
}

export default ResumeDropzone
