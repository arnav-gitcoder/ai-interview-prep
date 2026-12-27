import { useAuth } from "../hooks/useAuth";
import { Navigate } from "react-router";
import Header from "../../../components/Header";
import Loading from "../../../components/Loading";

const Protected = ({ children }) => {
    const { loading, user } = useAuth()


    if (loading) {
        return <Loading />
    }

    if (!user) {
        return <Navigate to='/login' replace />
    }

    return (
        <>
            <Header />
            {children}
        </>
    )
}

export default Protected
