import { useState } from 'react'
import '../style/interview.scss'
import { Link, useNavigate, useParams } from 'react-router'
import { useReport } from '../hooks/useReport'
import { DEMO_ID } from '../demo'
import { deleteInterviewReport, generateResumePdf } from '../services/interview.api'
import { getErrorMessage } from '../../../services/api'
import { describeScore } from '../score'
import Loading from '../../../components/Loading'
import AiUsage from '../components/AiUsage'
import CodingRound from '../components/CodingRound'
import MockInterview from '../components/MockInterview'
import PracticeAnswer from '../components/PracticeAnswer'
import Quiz from '../components/Quiz'
import Ratings from '../components/Ratings'



const NAV_ITEMS = [
    { id: 'technical', label: 'Technical Questions', icon: (<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" /></svg>) },
    { id: 'behavioral', label: 'Behavioral Questions', icon: (<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>) },
    { id: 'quiz', label: 'Quick Practice', icon: (<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 11 12 14 22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>) },
    { id: 'mock', label: 'Mock Interview', icon: (<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" y1="19" x2="12" y2="23" /></svg>) },
    { id: 'coding', label: 'Coding Round', icon: (<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 17 10 11 4 5" /><line x1="12" y1="19" x2="20" y2="19" /></svg>) },
    { id: 'roadmap', label: 'Road Map', icon: (<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11" /></svg>) },
]

const MATCH_CRITERIA = [
    { id: 'skills', label: 'Skills' },
    { id: 'experience', label: 'Experience' },
    { id: 'projects', label: 'Projects' },
    { id: 'qualifications', label: 'Qualifications' },
]

// ── Sub-components ────────────────────────────────────────────────────────────
const QuestionCard = ({ item, index, children }) => {
    const [ open, setOpen ] = useState(false)
    return (
        <div className='q-card'>
            <button type='button' className='q-card__header' aria-expanded={open} onClick={() => setOpen(o => !o)}>
                <span className='q-card__index'>Q{index + 1}</span>
                <span className='q-card__question'>{item.question}</span>
                <span className={`q-card__chevron ${open ? 'q-card__chevron--open' : ''}`}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
                </span>
            </button>
            {open && (
                <div className='q-card__body'>
                    <div className='q-card__section'>
                        <span className='q-card__tag q-card__tag--intention'>Intention</span>
                        <p>{item.intention}</p>
                        {item.basedOn && <p className='q-card__based-on'>Based on: {item.basedOn}</p>}
                    </div>
                    {children}
                    <div className='q-card__section'>
                        <span className='q-card__tag q-card__tag--answer'>Model Answer</span>
                        <p>{item.answer}</p>
                    </div>
                </div>
            )}
        </div>
    )
}

const RoadMapDay = ({ day }) => (
    <div className='roadmap-day'>
        <div className='roadmap-day__header'>
            <span className='roadmap-day__badge'>Day {day.day}</span>
            <h3 className='roadmap-day__focus'>{day.focus}</h3>
        </div>
        <ul className='roadmap-day__tasks'>
            {day.tasks.map((task, i) => (
                <li key={i}>
                    <span className='roadmap-day__bullet' />
                    {task}
                </li>
            ))}
        </ul>
    </div>
)

function saveFile(blob, filename) {
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    // Give the browser a moment to start the download.
    setTimeout(() => URL.revokeObjectURL(url), 10000)
}

// ── Main Component ────────────────────────────────────────────────────────────
/**
 * One interview plan. isDemo shows the sample plan, which has no address of its own.
 */
const Interview = ({ isDemo = false }) => {
    const params = useParams()
    const interviewId = isDemo ? DEMO_ID : params.interviewId
    const navigate = useNavigate()
    const { report, answers, mockInterviews, challenges, error, saveAnswer, saveQuizQuestions, saveMockInterview, saveChallenge } = useReport(interviewId)
    const [ activeNav, setActiveNav ] = useState('technical')
    const [ downloading, setDownloading ] = useState(false)
    const [ downloadError, setDownloadError ] = useState("")
    const [ confirming, setConfirming ] = useState(false)
    const [ deleting, setDeleting ] = useState(false)
    const [ deleteError, setDeleteError ] = useState("")
    // Unsent answers, by section and question number
    const [ drafts, setDrafts ] = useState({})

    const handleDownload = async () => {
        setDownloadError("")
        setDownloading(true)
        try {
            const pdf = await generateResumePdf({ interviewReportId: interviewId })
            saveFile(pdf, `resume_${interviewId}.pdf`)
        } catch (err) {
            setDownloadError(await getErrorMessage(err))
        } finally {
            setDownloading(false)
        }
    }

    // The first press asks for confirmation, the second one deletes.
    const handleDelete = async () => {
        if (!confirming) {
            setConfirming(true)
            return
        }

        setDeleteError("")
        setDeleting(true)
        try {
            await deleteInterviewReport(interviewId)
            navigate('/', { replace: true })
        } catch (err) {
            setDeleteError(await getErrorMessage(err))
            setConfirming(false)
            setDeleting(false)
        }
    }

    if (error) {
        return (
            <main className='loading-screen'>
                <h1>{error}</h1>
                <Link to='/'>Back to my plans</Link>
            </main>
        )
    }

    if (!report) {
        return <Loading>Loading your interview plan...</Loading>
    }

    const score = describeScore(report.matchScore)

    const saveDraft = (key, text) => { setDrafts((current) => ({ ...current, [ key ]: text })) }

    const renderQuestion = (section) => (item, index) => {
        const key = `${section}-${index}`

        return (
            <QuestionCard key={key} item={item} index={index}>
                <PracticeAnswer
                    interviewId={interviewId}
                    section={section}
                    questionIndex={index}
                    saved={answers.find((answer) => answer.section === section && answer.questionIndex === index)}
                    draft={drafts[ key ]}
                    onDraft={(text) => { saveDraft(key, text) }}
                    onSaved={saveAnswer}
                />
            </QuestionCard>
        )
    }

    return (
        <div className='interview-page'>
            <div className='interview-layout'>

                {/* ── Left Nav ── */}
                <nav className='interview-nav'>
                    <div className="nav-content">
                        <p className='interview-nav__label'>Sections</p>
                        {NAV_ITEMS.map(item => (
                            <button
                                key={item.id}
                                className={`interview-nav__item ${activeNav === item.id ? 'interview-nav__item--active' : ''}`}
                                onClick={() => setActiveNav(item.id)}
                            >
                                <span className='interview-nav__icon'>{item.icon}</span>
                                {item.label}
                            </button>
                        ))}
                    </div>
                    <div className='resume-download'>
                    {!isDemo && <AiUsage />}
                    {downloadError && <p className='form-error' role='alert'>{downloadError}</p>}
                    <button
                        type='button'
                        onClick={handleDownload}
                        disabled={downloading}
                        className='button primary-button' >
                        <svg height={"0.8rem"} style={{ marginRight: "0.8rem" }} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M10.6144 17.7956 11.492 15.7854C12.2731 13.9966 13.6789 12.5726 15.4325 11.7942L17.8482 10.7219C18.6162 10.381 18.6162 9.26368 17.8482 8.92277L15.5079 7.88394C13.7092 7.08552 12.2782 5.60881 11.5105 3.75894L10.6215 1.61673C10.2916.821765 9.19319.821767 8.8633 1.61673L7.97427 3.75892C7.20657 5.60881 5.77553 7.08552 3.97685 7.88394L1.63658 8.92277C.868537 9.26368.868536 10.381 1.63658 10.7219L4.0523 11.7942C5.80589 12.5726 7.21171 13.9966 7.99275 15.7854L8.8704 17.7956C9.20776 18.5682 10.277 18.5682 10.6144 17.7956ZM19.4014 22.6899 19.6482 22.1242C20.0882 21.1156 20.8807 20.3125 21.8695 19.8732L22.6299 19.5353C23.0412 19.3526 23.0412 18.7549 22.6299 18.5722L21.9121 18.2532C20.8978 17.8026 20.0911 16.9698 19.6586 15.9269L19.4052 15.3156C19.2285 14.8896 18.6395 14.8896 18.4628 15.3156L18.2094 15.9269C17.777 16.9698 16.9703 17.8026 15.956 18.2532L15.2381 18.5722C14.8269 18.7549 14.8269 19.3526 15.2381 19.5353L15.9985 19.8732C16.9874 20.3125 17.7798 21.1156 18.2198 22.1242L18.4667 22.6899C18.6473 23.104 19.2207 23.104 19.4014 22.6899Z"></path></svg>
                        {downloading ? "Writing resume..." : "Download Resume"}
                    </button>
                    <p className='resume-download__note' role='status'>
                        {downloading ? "This can take up to a minute." : "Written by AI from your details. Check every line before you send it."}
                    </p>
                    {deleteError && <p className='form-error' role='alert'>{deleteError}</p>}
                    {!isDemo && (
                        <button type='button' className='delete-report' onClick={handleDelete} onBlur={() => { setConfirming(false) }} disabled={deleting}>
                            {deleting ? "Deleting..." : confirming ? "Press again to delete for good" : "Delete this plan"}
                        </button>
                    )}
                    </div>
                </nav>

                <div className='interview-divider' />

                {/* ── Center Content ── */}
                <main className='interview-content'>
                    {activeNav === 'technical' && (
                        <section>
                            <div className='content-header'>
                                <h2>Technical Questions</h2>
                                <span className='content-header__count'>{report.technicalQuestions.length} questions</span>
                            </div>
                            <div className='q-list'>
                                {report.technicalQuestions.map(renderQuestion('technical'))}
                            </div>
                        </section>
                    )}

                    {activeNav === 'behavioral' && (
                        <section>
                            <div className='content-header'>
                                <h2>Behavioral Questions</h2>
                                <span className='content-header__count'>{report.behavioralQuestions.length} questions</span>
                            </div>
                            <div className='q-list'>
                                {report.behavioralQuestions.map(renderQuestion('behavioral'))}
                            </div>
                        </section>
                    )}

                    {/* These three stay loaded, so a round goes on after a look at another section. */}
                    <section hidden={activeNav !== 'quiz'}>
                        <div className='content-header'>
                            <h2>Quick Practice</h2>
                        </div>
                        <Quiz
                            key={interviewId}
                            interviewId={interviewId}
                            report={report}
                            answers={answers}
                            drafts={drafts}
                            onDraft={saveDraft}
                            onSaved={saveAnswer}
                            onQuestions={saveQuizQuestions}
                        />
                    </section>

                    <section hidden={activeNav !== 'mock'}>
                        <div className='content-header'>
                            <h2>Mock Interview</h2>
                        </div>
                        <MockInterview
                            key={interviewId}
                            interviewId={interviewId}
                            report={report}
                            interviews={mockInterviews}
                            active={activeNav === 'mock'}
                            onSaved={saveMockInterview}
                        />
                    </section>

                    <section hidden={activeNav !== 'coding'}>
                        <div className='content-header'>
                            <h2>Coding Round</h2>
                        </div>
                        <CodingRound
                            key={interviewId}
                            interviewId={interviewId}
                            challenges={challenges}
                            drafts={drafts}
                            onDraft={saveDraft}
                            onSaved={saveChallenge}
                        />
                    </section>

                    {activeNav === 'roadmap' && (
                        <section>
                            <div className='content-header'>
                                <h2>Preparation Road Map</h2>
                                <span className='content-header__count'>{report.preparationPlan.length}-day plan</span>
                            </div>
                            <div className='roadmap-list'>
                                {report.preparationPlan.map((day, i) => (
                                    <RoadMapDay key={i} day={day} />
                                ))}
                            </div>
                        </section>
                    )}
                </main>

                <div className='interview-divider' />

                {/* ── Right Sidebar ── */}
                <aside className='interview-sidebar'>

                    {/* Match Score */}
                    {typeof report.matchScore === 'number' && (
                        <div className='match-score'>
                            <p className='match-score__label'>Match Score</p>
                            <div className={`match-score__ring ${score.className}`}>
                                <span className='match-score__value'>{report.matchScore}</span>
                                <span className='match-score__pct'>%</span>
                            </div>
                            <p className={`match-score__sub ${score.className}`}>{score.label}</p>
                        </div>
                    )}

                    {report.matchCriteria && (
                        <Ratings items={MATCH_CRITERIA.map(({ id, label }) => ({
                            label,
                            rating: report.matchCriteria[ id ].rating,
                            text: report.matchCriteria[ id ].reason
                        }))} />
                    )}

                    <div className='sidebar-divider' />

                    {/* Skill Gaps */}
                    <div className='skill-gaps'>
                        <p className='skill-gaps__label'>Skill Gaps</p>
                        <div className='skill-gaps__list'>
                            {report.skillGaps.length === 0 && <p className='skill-gaps__empty'>No major gaps found.</p>}
                            {report.skillGaps.map((gap, i) => (
                                <span key={i} className={`skill-tag skill-tag--${gap.severity}`}>
                                    {gap.skill}
                                </span>
                            ))}
                        </div>
                    </div>

                </aside>
            </div>
        </div>
    )
}

export default Interview