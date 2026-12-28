import { authAPI } from '../../services/api'
import { PortalAuthPage } from '../auth/PortalAuthPage.jsx'

// The generic /auth/login endpoint accepts any role, so this is the one
// portal where the client-side accepted-role check actually matters.
export const StudentAuthPage = () => (
  <PortalAuthPage
    title="学生 / 教职工登录"
    loginDescription="检索馆藏、借阅图书，并持续记录自己的阅读历史。"
    loginFn={authAPI.login}
    acceptedRoles={['STUDENT', 'STAFF']}
    wrongRoleMessage="此入口仅允许学生或教职工登录"
    registrationVariant="student"
  />
)

export default StudentAuthPage
