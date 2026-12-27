import { useState } from 'react'
import "../style/home.scss"
import { Link, useNavigate } from 'react-router'
import { useReports } from '../hooks/useReports'
import { generateInterviewReport } from '../services/interview.api'
import { getErrorMessage } from '../../../services/api'
import { describeScore } from '../score'
import ResumeDropzone from '../components/ResumeDropzone'

const MAX_CHARS = 5000

const Home = () => {

    const { reports, error: reportsError } = useReports()
    const [ jobDescription, setJobDescription ] = useState("")
    const [ selfDescription, setSelfDescription ] = useState("")
    const [ resumeFile, setResumeFile ] = useState(null)
    const [ generating, setGenerating ] = useState(false)
    const [ error, setError ] = useState("")

    const navigate = useNavigate()

    const handleGenerateReport = async () => {
        if (!jobDescription.trim()) {
            setError("Please add a job description.")
            return
        }

        if (!resumeFile && !selfDescription.trim()) {
            setError("Please upload a resume or write a short self-description.")
            return
        }

        setError("")
        setGenerating(true)
        try {
            const data = await generateInterviewReport({ jobDescription, selfDescription, resumeFile })
            navigate(`/interview/${data.interviewReport._id}`)
        } catch (err) {
            setError(await getErrorMessage(err))
            setGenerating(false)
        }
    }

    return (
        <div className='home-page'>

            {/* Page Header */}
            <header className='page-header'>
                <h1>Create Your Custom <span className='highlight'>Interview Plan</span></h1>
                <p>Let our AI analyze the job requirements and your unique profile to build a winning strategy.</p>
            </header>

            {/* Main Card */}
            <div className='interview-card'>
                <div className='interview-card__body'>

                    {/* Left Panel - Job Description */}
                    <div className='panel panel--left'>
                        <div className='panel__header'>
                            <span className='panel__icon'>
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></svg>
                            </span>
                            <h2>Target Job Description</h2>
                            <span className='badge badge--required'>Required</span>
                        </div>
                        <textarea
                            value={jobDescription}
                            onChange={(e) => { setJobDescription(e.target.value) }}
                            aria-label='Target job description'
                            className='panel__textarea'
                            placeholder={`Paste the full job description here...\ne.g. 'Senior Frontend Engineer at Google requires proficiency in React, TypeScript, and large-scale system design...'`}
                            maxLength={MAX_CHARS}
                        />
                        <div className='char-counter'>{jobDescription.length} / {MAX_CHARS} chars</div>
                    </div>

                    {/* Vertical Divider */}
                    <div className='panel-divider' />

                    {/* Right Panel - Profile */}
                    <div className='panel panel--right'>
                        <div className='panel__header'>
                            <span className='panel__icon'>
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                            </span>
                            <h2>Your Profile</h2>
                        </div>

                        {/* Upload Resume */}
                        <div className='upload-section'>
                            <div className='section-label'>
                                Upload Resume
                                <span className='badge badge--best'>Best Results</span>
                            </div>
                            <ResumeDropzone file={resumeFile} onChange={setResumeFile} />
                        </div>

                        {/* OR Divider */}
                        <div className='or-divider'><span>AND / OR</span></div>

                        {/* Quick Self-Description */}
                        <div className='self-description'>
                            <label className='section-label' htmlFor='selfDescription'>Quick Self-Description</label>
                            <textarea
                                value={selfDescription}
                                onChange={(e) => { setSelfDescription(e.target.value) }}
                                maxLength={MAX_CHARS}
                                id='selfDescription'
                                name='selfDescription'
                                className='panel__textarea panel__textarea--short'
                                placeholder="Briefly describe your experience, key skills, and years of experience if you don't have a resume handy..."
                            />
                        </div>

                        {/* Info Box */}
                        <div className='info-box'>
                            <span className='info-box__icon'>
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" stroke="#1a1f27" strokeWidth="2" /><line x1="12" y1="16" x2="12.01" y2="16" stroke="#1a1f27" strokeWidth="2" /></svg>
                            </span>
                            <p>Either a <strong>Resume</strong> or a <strong>Self Description</strong> is required to generate a personalized plan.</p>
                        </div>
                    </div>
                </div>

                {error && <p className='form-error form-error--card' role='alert'>{error}</p>}

                {/* Card Footer */}
                <div className='interview-card__footer'>
                    <span className='footer-info' role='status'>
                        {generating
                            ? "Reading your details and writing your plan. This can take a minute or two, so please keep this page open."
                            : <>AI-Powered Strategy Generation &bull; Uses Google Gemini &bull; <Link to='/privacy'>Your data</Link></>}
                    </span>
                    <button
                        type='button'
                        onClick={handleGenerateReport}
                        disabled={generating}
                        className='generate-btn'>
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z" /></svg>
                        {generating ? "Generating, please wait..." : "Generate My Interview Strategy"}
                    </button>
                </div>
            </div>

            {/* Recent Reports List */}
            {reportsError && <p className='form-error' role='alert'>{reportsError}</p>}
            {reports?.length === 0 && <p className='reports-empty'>Your interview plans will appear here.</p>}
            {reports?.length > 0 && (
                <section className='recent-reports'>
                    <h2>My Recent Interview Plans</h2>
                    <ul className='reports-list'>
                        {reports.map(report => (
                            <li key={report._id}>
                                <Link className='report-item' to={`/interview/${report._id}`}>
                                    <h3>{report.title}</h3>
                                    <p className='report-meta'>Generated on {new Date(report.createdAt).toLocaleDateString()}</p>
                                    {typeof report.matchScore === 'number' && <p className={`report-score ${describeScore(report.matchScore).className}`}>Match Score: {report.matchScore}%</p>}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    )
}

export default Home
