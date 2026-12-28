import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { portalPathForRole } from '../auth/AuthContext.jsx'

export function LandingPage() {
  const { role } = useAuth()
  const portal = portalPathForRole(role)
  return <Navigate replace to={portal === '/' ? '/student/login' : portal} />
}
export default LandingPage
