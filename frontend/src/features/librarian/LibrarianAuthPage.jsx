import { authAPI } from '../../services/api'
import { PortalAuthPage } from '../auth/PortalAuthPage.jsx'

export const LibrarianAuthPage = () => (
  <PortalAuthPage
    title="馆员登录"
    loginDescription="处理书稿审批，维护馆藏，并管理借阅与图书请求。"
    loginFn={authAPI.loginLibrarian}
    acceptedRoles={['LIBRARIAN']}
    wrongRoleMessage="此入口仅允许馆员登录"
    registrationVariant="librarian"
  />
)

export default LibrarianAuthPage
