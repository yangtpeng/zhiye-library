import { useState } from 'react'
import { IconBook2, IconShieldLock } from '@tabler/icons-react'
import { ColorSchemeToggle } from '../../components/common/ColorSchemeToggle.jsx'
import { ApiError, authAPI } from '../../services/api'
import { LoginForm } from './LoginForm.jsx'
import { RegistrationForm } from './RegistrationForm.jsx'
import classes from './portalAuthPage.module.css'

/** One public entry point. The account role determines the destination after sign-in. */
export const UnifiedAuthPage = () => {
  const [mode, setMode] = useState('login')
  const [prefillUsername, setPrefillUsername] = useState('')
  const [registeredNotice, setRegisteredNotice] = useState(false)

  const handleRegistered = (username) => {
    setPrefillUsername(username)
    setRegisteredNotice(true)
    setMode('login')
  }

  const loginWithAnyRole = async (credentials) => {
    try {
      return await authAPI.login(credentials)
    } catch (error) {
      // Older local packages expose role-specific endpoints. Keep the page
      // unified while remaining compatible until the backend is rebuilt.
      if (!(error instanceof ApiError) || error.status !== 403) throw error
      try {
        return await authAPI.loginLibrarian(credentials)
      } catch (librarianError) {
        if (!(librarianError instanceof ApiError) || librarianError.status !== 403) throw librarianError
        return authAPI.loginAuthor(credentials)
      }
    }
  }

  return (
    <main className={classes.shell}>
      <div className={classes.hall} role="img" aria-label="知页图书馆数字阅览空间">
        <div className={classes.hallGlow} />
        <div className={classes.hallContent}>
          <div className={classes.hallKicker}>ZHIYE / LIBRARY SYSTEM</div>
          <div className={classes.hallTitle}>把每一次检索<br />变成一次发现</div>
          <div className={classes.hallMeta}>
            <strong>04</strong>
            <span>角色自动识别<br />智能借阅 · Agent 助手</span>
          </div>
        </div>
        <div className={classes.hallStamp}>知页<br />图书馆</div>
      </div>
      <div className={classes.panel}>
        <header>
          <span><IconBook2 size={29} />知页图书馆</span>
          <ColorSchemeToggle variant="subtle" />
        </header>
        <div className={classes.form}>
          <div className={classes.eyebrow}><IconShieldLock size={15} />统一身份入口</div>
          <h1>{mode === 'login' ? '登录知页图书馆' : '创建读者账户'}</h1>
          {mode === 'login' ? (
            <p>使用一个账号进入对应工作台，系统会自动识别你的权限等级。</p>
          ) : null}
          {mode === 'login' ? (
            <LoginForm
              loginFn={loginWithAnyRole}
              acceptedRoles={['STUDENT', 'STAFF', 'AUTHOR', 'LIBRARIAN']}
              wrongRoleMessage="当前账号没有可用的工作台权限。"
              prefillUsername={prefillUsername}
              registeredNotice={registeredNotice}
              onSwitchToRegister={() => {
                setRegisteredNotice(false)
                setMode('register')
              }}
            />
          ) : (
            <RegistrationForm
              variant="student"
              onRegistered={handleRegistered}
              onCancel={() => {
                setRegisteredNotice(false)
                setPrefillUsername('')
                setMode('login')
              }}
            />
          )}
          {mode === 'login' ? (
            <div className={classes.roleNote}>
              <span>账号权限自动识别</span>
              <span>读者 · 教职工 · 作者 · 馆员</span>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  )
}

export default UnifiedAuthPage
