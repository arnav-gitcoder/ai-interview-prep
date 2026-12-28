import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import "../auth.form.scss"
import { useAuth } from '../hooks/useAuth'
import { getErrorMessage } from '../../../services/api'
import Loading from '../../../components/Loading'

const Register = () => {

    const { user, loading, handleRegister } = useAuth()

    const [ username, setUsername ] = useState("")
    const [ email, setEmail ] = useState("")
    const [ password, setPassword ] = useState("")
    const [ error, setError ] = useState("")
    const [ submitting, setSubmitting ] = useState(false)

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError("")
        setSubmitting(true)
        try {
            await handleRegister({ username, email, password })
        } catch (err) {
            setError(await getErrorMessage(err))
        } finally {
            setSubmitting(false)
        }
    }

    if (loading) {
        return <Loading />
    }

    if (user) {
        return <Navigate to='/' replace />
    }

    return (
        <main className='auth-page'>
            <div className="form-container">
                <h1>Register</h1>

                <form onSubmit={handleSubmit}>

                    <div className="input-group">
                        <label htmlFor="username">Username</label>
                        <input
                            value={username}
                            onChange={(e) => { setUsername(e.target.value) }}
                            type="text" id="username" name='username' placeholder='Enter username'
                            autoComplete='username' minLength={3} maxLength={30} required />
                    </div>
                    <div className="input-group">
                        <label htmlFor="email">Email</label>
                        <input
                            value={email}
                            onChange={(e) => { setEmail(e.target.value) }}
                            type="email" id="email" name='email' placeholder='Enter email address'
                            autoComplete='email' required />
                    </div>
                    <div className="input-group">
                        <label htmlFor="password">Password</label>
                        <input
                            value={password}
                            onChange={(e) => { setPassword(e.target.value) }}
                            type="password" id="password" name='password' placeholder='At least 8 characters'
                            autoComplete='new-password' minLength={8} required />
                    </div>

                    {error && <p className='form-error' role='alert'>{error}</p>}

                    <p className='form-hint'>By registering, you agree to how we handle your data. <Link to="/privacy">Read how</Link></p>

                    <button className='button primary-button' disabled={submitting}>
                        {submitting ? "Creating your account..." : "Register"}
                    </button>

                </form>

                <Link to="/demo" className='demo-link'>Try the demo, no account needed</Link>
                <p>Already have an account? <Link to="/login">Login</Link> </p>
            </div>
        </main>
    )
}

export default Register
