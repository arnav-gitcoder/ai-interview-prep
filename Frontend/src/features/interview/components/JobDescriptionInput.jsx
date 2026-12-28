import { useRef, useState } from 'react'
import { readJobDescription } from '../services/interview.api'
import { getErrorMessage } from '../../../services/api'
import { findFileProblem } from '../file'

const MAX_CHARS = 10000

/**
 * The job description, typed or filled in from a file. `reading` is true while a
 * file is read, and the text can't change during that time.
 */
const JobDescriptionInput = ({ value, onChange, reading, onReadingChange }) => {
    const inputRef = useRef(null)
    const [ note, setNote ] = useState("")
    const [ error, setError ] = useState("")

    const choose = async (file) => {
        // Clearing the input lets the user pick the same file again.
        inputRef.current.value = ""

        if (!file) return

        const problem = findFileProblem(file)
        setNote("")
        setError(problem)
        if (problem) return

        onReadingChange(true)
        try {
            const text = await readJobDescription(file)
            onChange(text.slice(0, MAX_CHARS))
            setNote(text.length > MAX_CHARS
                ? `Only the first ${MAX_CHARS} characters of ${file.name} fit. Please check that nothing important is missing.`
                : `Filled in from ${file.name}. Please check the text.`)
        } catch (err) {
            setError(await getErrorMessage(err))
        } finally {
            onReadingChange(false)
        }
    }

    return (
        <>
            <div className='job-upload'>
                <button type='button' className='job-upload__button' disabled={reading} onClick={() => { inputRef.current.click() }}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="16 16 12 12 8 16" /><line x1="12" y1="12" x2="12" y2="21" /><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" /></svg>
                    {reading ? "Reading the file..." : value ? "Replace with a file" : "Upload a file"}
                </button>
                <span className='job-upload__hint'>PDF or DOCX, or paste the text below</span>
                <input
                    ref={inputRef}
                    hidden
                    type='file'
                    aria-label='Upload job description'
                    accept='.pdf,.docx'
                    onChange={(e) => { choose(e.target.files[ 0 ]) }}
                />
            </div>
            {error && <p className='form-error' role='alert'>{error}</p>}
            <p className='job-upload__note' role='status'>{note}</p>
            <textarea
                value={value}
                onChange={(e) => { onChange(e.target.value) }}
                readOnly={reading}
                aria-label='Target job description'
                className='panel__textarea'
                placeholder={`Paste the full job description here...\ne.g. 'Senior Frontend Engineer at Google requires proficiency in React, TypeScript, and large-scale system design...'`}
                maxLength={MAX_CHARS}
            />
            <div className='char-counter'>{value.length} / {MAX_CHARS} chars</div>
        </>
    )
}

export default JobDescriptionInput
