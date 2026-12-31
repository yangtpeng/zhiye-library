import { useState } from 'react'
import { Alert, Anchor, Button, PasswordInput, Select, Stack, Text, TextInput, Textarea } from '@mantine/core'
import { useForm } from '@mantine/form'
import { IconAlertCircle, IconCircleCheck } from '@tabler/icons-react'
import { authAPI, ApiError } from '../../services/api'
import { isValidEmail, validatePassword } from '../../utils/passwordValidator'
import { PasswordStrengthInput } from './PasswordStrengthInput.jsx'

const ROLE_DATA = [
  { value: 'STUDENT', label: '学生' },
  { value: 'STAFF', label: '教职工' },
]

/**
 * Shared registration form for all three portals. `variant` selects which
 * portal-specific extra field is shown (student: role dropdown, author: bio,
 * librarian: employee id) and fixes the `role` sent to authAPI.register for
 * the non-student variants.
 */
export const RegistrationForm = ({ variant, onRegistered, onCancel }) => {
  const [submitError, setSubmitError] = useState('')
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  const form = useForm({
    initialValues: {
      username: '',
      email: '',
      fullName: '',
      password: '',
      confirmPassword: '',
      role: 'STUDENT',
      bio: '',
      employeeId: '',
    },
    validate: {
      username: (value) => {
        if (value.trim().length === 0) return '请输入用户名'
        if (value.trim().length < 3) return '用户名至少需要 3 个字符'
        return null
      },
      email: (value) => {
        if (value.trim().length === 0) return '请输入邮箱'
        if (!isValidEmail(value)) return '请输入有效的邮箱地址'
        return null
      },
      fullName: (value) => (value.trim().length === 0 ? '请输入姓名' : null),
      password: (value) => {
        const result = validatePassword(value)
        return result.isValid ? null : result.message
      },
      confirmPassword: (value, values) => (value !== values.password ? '两次输入的密码不一致' : null),
      bio: (value) =>
        variant === 'author' && value && value.length > 1000 ? '个人简介不能超过 1000 个字符' : null,
    },
  })

  const handleSubmit = async (values) => {
    setSubmitError('')
    setLoading(true)
    try {
      const payload = {
        username: values.username.trim(),
        email: values.email.trim(),
        password: values.password,
        fullName: values.fullName.trim(),
        role: variant === 'student' ? values.role : variant.toUpperCase(),
      }
      if (variant === 'author') payload.bio = values.bio.trim() || null
      if (variant === 'librarian') payload.employeeId = values.employeeId.trim() || null

      const response = await authAPI.register(payload)
      if (!response.data?.success) {
        setSubmitError(response.data?.message || '注册失败')
        return
      }

      const registeredUsername = values.username.trim()
      setSuccess(true)
      form.reset()
      setTimeout(() => onRegistered(registeredUsername), 1500)
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : '注册失败，请稍后重试')
    } finally {
      setLoading(false)
    }
  }

  const handleTextChange = (name, event) => {
    form.setFieldValue(name, event.currentTarget.value.replace(/^\s+/, ''))
  }

  if (success) {
    return (
      <Alert icon={<IconCircleCheck size={16} stroke={1.5} />} color="green" variant="light">
        注册成功，正在返回登录页面…
      </Alert>
    )
  }

  return (
    <form onSubmit={form.onSubmit(handleSubmit)} noValidate>
      <Stack gap="sm">
        {submitError ? (
          <Alert icon={<IconAlertCircle size={16} stroke={1.5} />} color="red" variant="light">
            {submitError}
          </Alert>
        ) : null}

        <TextInput
          label="用户名"
          placeholder="设置一个唯一用户名"
          autoComplete="username"
          disabled={loading}
          {...form.getInputProps('username')}
          onChange={(event) => handleTextChange('username', event)}
          onBlur={(event) => form.setFieldValue('username', event.currentTarget.value.trim())}
        />
        <TextInput
          label="邮箱"
          type="email"
          placeholder="请输入邮箱地址"
          autoComplete="email"
          disabled={loading}
          {...form.getInputProps('email')}
          onChange={(event) => handleTextChange('email', event)}
        />
        <TextInput
          label="姓名"
          placeholder="请输入姓名"
          autoComplete="name"
          disabled={loading}
          {...form.getInputProps('fullName')}
          onChange={(event) => handleTextChange('fullName', event)}
        />

        {variant === 'student' ? (
          <Select
            label="账户类型"
            data={ROLE_DATA}
            allowDeselect={false}
            disabled={loading}
            {...form.getInputProps('role')}
          />
        ) : null}

        <PasswordStrengthInput
          value={form.values.password}
          onChange={(value) => form.setFieldValue('password', value)}
          error={form.errors.password}
          disabled={loading}
        />
        <PasswordInput
          label="确认密码"
          placeholder="再次输入密码"
          autoComplete="new-password"
          disabled={loading}
          {...form.getInputProps('confirmPassword')}
        />

        {variant === 'author' ? (
          <Textarea
            label="个人简介（选填）"
            placeholder="介绍一下你的创作方向……"
            description={`${form.values.bio.length}/1000 字`}
            autosize
            minRows={3}
            maxLength={1000}
            disabled={loading}
            {...form.getInputProps('bio')}
          />
        ) : null}

        {variant === 'librarian' ? (
          <TextInput
            label="工号（选填）"
            placeholder="请输入工号"
            disabled={loading}
            {...form.getInputProps('employeeId')}
            onChange={(event) => handleTextChange('employeeId', event)}
          />
        ) : null}

        <Button type="submit" fullWidth loading={loading}>
          注册
        </Button>
        <Text size="sm" c="dimmed" ta="center">
          已经有账户？{' '}
          <Anchor component="button" type="button" size="sm" onClick={onCancel} disabled={loading}>
            返回登录
          </Anchor>
        </Text>
      </Stack>
    </form>
  )
}

export default RegistrationForm
