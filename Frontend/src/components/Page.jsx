import { Suspense } from "react"
import { Outlet, ScrollRestoration } from "react-router"
import Loading from "./Loading"

/**
 * Wraps every page: shows a message while its code loads, and starts at the top.
 */
const Page = () => (
    <Suspense fallback={<Loading />}>
        <Outlet />
        <ScrollRestoration />
    </Suspense>
)

export default Page
