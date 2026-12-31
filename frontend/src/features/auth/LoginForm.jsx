import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Alert, Anchor, Button, PasswordInput, Stack, Text, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { IconAlertCircle, IconCircleCheck } from '@tabler/icons-react'
import { portalPathForRole } from '../../auth/AuthContext.jsx'
import { useAuth } from '../../auth/useAuth'
import { ApiError } from '../../services/api'

/**
 * Shared login form. `loginFn` is one of authAPI.login / loginAuthor /
 * loginLibrarian; `acceptedRoles` gates which returned role is allowed to
 * proceed on this portal (the generic /auth/login endpoint accepts any role,
 * so the student portal is the one that actually depends on this check).
 */
export const LoginForm = ({
  loginFn,
  acceptedRoles,
  wrongRoleMessage,
  prefillUsername,
  registeredNotice,
  onSwitchToRegister,
}) => {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const form = useForm({
    initialValues: { username: prefillUsername || '', password: '' },
    validate: {
      username: (value) => (value.trim().length === 0 ? '请输入用户名' : null),
      password: (value) => (value.length === 0 ? '请输入密码' : null),
    },
  })

  const handleSubmit = async (values) => {
    setError('')
    setLoading(true)
    try {
      const response = await loginFn({ username: values.username.trim(), password: values.password })
      const data = response.data
      if (!data?.success) {
        setError(data?.message || '登录失败')
        return
      }
      const role = String(data.role || '').toUpperCase()
      if (!acceptedRoles.includes(role)) {
        setError(wrongRoleMessage)
        return
      }
      login({
        token: data.token,
        userId: data.userId,
        username: data.username || values.username.trim(),
        fullName: data.fullName,
        role,
      })
      navigate(portalPathForRole(role))
    } catch (err) {
      setError(err instanceof ApiError && [400, 401, 403].includes(err.status) ? '请检查用户名和密码。' : '登录失败，请检查图书馆服务是否已启动。')
    } finally {
      setLoading(false)
    }
  }

  const handleUsernameChange = (event) => {
    // Usernames never need leading whitespace. Removing it while typing also
    // makes pasted values match what is sent to the server.
    form.setFieldValue('username', event.currentTarget.value.replace(/^\s+/, ''))
  }

  const handleUsernamePaste = (event) => {
    const pasted = event.clipboardData?.getData('text/plain')
    if (pasted == null) return
    event.preventDefault()
    form.setFieldValue('username', pasted.trim())
  }

  return (
    <form onSubmit={form.onSubmit(handleSubmit)} noValidate>
      <Stack gap="sm">
        {registeredNotice ? (
          <Alert icon={<IconCircleCheck size={16} stroke={1.5} />} color="green" variant="light">
            注册成功，请使用新账户登录。
          </Alert>
        ) : null}
        {error ? (
          <Alert icon={<IconAlertCircle size={16} stroke={1.5} />} color="red" variant="light">
            {error}
          </Alert>
        ) : null}
        <TextInput
          label="用户名"
          placeholder="请输入用户名"
          autoComplete="username"
          disabled={loading}
          {...form.getInputProps('username')}
          onChange={handleUsernameChange}
          onPaste={handleUsernamePaste}
          onBlur={(event) => form.setFieldValue('username', event.currentTarget.value.trim())}
        />
        <PasswordInput
          label="密码"
          placeholder="请输入密码"
          autoComplete="current-password"
          disabled={loading}
          {...form.getInputProps('password')}
        />
        <Button type="submit" fullWidth loading={loading}>
          登录
        </Button>
        <Text size="sm" c="dimmed" ta="center">
          {onSwitchToRegister ? <>还没有账户？{' '}
          <Anchor component="button" type="button" size="sm" onClick={onSwitchToRegister} disabled={loading}>
            创建账户
          </Anchor></> : '馆员账号由图书馆分配'}
        </Text>
      </Stack>
    </form>
  )
}

export default LoginForm
