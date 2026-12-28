import { useState } from 'react'
import { Link } from 'react-router-dom'
import { IconBook2 } from '@tabler/icons-react'
import { ColorSchemeToggle } from '../../components/common/ColorSchemeToggle.jsx'
import { LoginForm } from './LoginForm.jsx'
import { RegistrationForm } from './RegistrationForm.jsx'
import classes from './portalAuthPage.module.css'

const roles = { student: '读者', librarian: '馆员', author: '作者' }

export const PortalAuthPage = ({
  title,
  loginDescription,
  loginFn,
  acceptedRoles,
  wrongRoleMessage,
  registrationVariant,
}) => {
  const [mode, setMode] = useState('login')
  const [prefillUsername, setPrefillUsername] = useState('')
  const [registeredNotice, setRegisteredNotice] = useState(false)

  const handleSwitchToRegister = () => {
    setRegisteredNotice(false)
    setMode('register')
  }

  const handleSwitchToLogin = () => {
    setRegisteredNotice(false)
    setPrefillUsername('')
    setMode('login')
  }

  const handleRegistered = (username) => {
    setPrefillUsername(username)
    setRegisteredNotice(true)
    setMode('login')
  }

  return (
    <main className={classes.shell}>
      <div className={classes.hall} role="img" aria-label="图书馆阅览室" />
      <div className={classes.panel}>
        <header><span><IconBook2 size={29} />知页图书馆</span><ColorSchemeToggle variant="subtle" /></header>
        <div className={classes.form}>
          <nav aria-label="切换身份">
            {Object.entries(roles).map(([id, label]) => (
              <Link key={id} to={'/' + id + '/login'} aria-current={registrationVariant === id ? 'page' : undefined}>{label}</Link>
            ))}
          </nav>
          <h1>{mode === 'login' ? title : '创建' + roles[registrationVariant] + '账户'}</h1>
          {mode === 'login' && <p>{loginDescription}</p>}
          {mode === 'login' ? (
            <LoginForm loginFn={loginFn} acceptedRoles={acceptedRoles} wrongRoleMessage={wrongRoleMessage}
              prefillUsername={prefillUsername} registeredNotice={registeredNotice}
              onSwitchToRegister={registrationVariant === 'librarian' ? null : handleSwitchToRegister} />
          ) : (
            <RegistrationForm variant={registrationVariant} onRegistered={handleRegistered} onCancel={handleSwitchToLogin} />
          )}
        </div>
      </div>
    </main>
  )
}

export default PortalAuthPage
