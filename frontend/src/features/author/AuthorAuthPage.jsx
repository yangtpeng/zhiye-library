import { authAPI } from '../../services/api'
import { PortalAuthPage } from '../auth/PortalAuthPage.jsx'

export const AuthorAuthPage = () => (
  <PortalAuthPage
    title="作者登录"
    loginDescription="提交书稿，跟进审核进度，并查看作品表现。"
    loginFn={authAPI.loginAuthor}
    acceptedRoles={['AUTHOR']}
    wrongRoleMessage="此入口仅允许作者登录"
    registrationVariant="author"
  />
)

export default AuthorAuthPage
