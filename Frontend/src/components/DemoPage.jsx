import { Link } from "react-router"
import { useAuth } from "../features/auth/hooks/useAuth"
import "../style/demo.scss"
import Header from "./Header"

/**
 * Wraps the pages of the sample plan, which are open to everyone.
 */
const DemoPage = ({ children }) => {
    const { user } = useAuth()

    return (
        <>
            <Header isDemo />
            <p className='demo-banner'>
                This is a sample with a made-up candidate. The quiz works, and the AI parts show saved results.{" "}
                {user ? <Link to='/'>Back to my plans</Link> : <Link to='/register'>Create a free account</Link>}
            </p>
            {children}
        </>
    )
}

export default DemoPage
