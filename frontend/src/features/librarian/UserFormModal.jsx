import { useEffect, useState } from 'react'
import { Button, Group, Modal, PasswordInput, Select, Stack, Text, TextInput, Textarea } from '@mantine/core'
import { ConfirmModal } from '../../components/common/ConfirmModal.jsx'

const ROLE_DATA = [
  { value: 'STUDENT', label: '读者（基础权限）' },
  { value: 'STAFF', label: '教职工（内部权限）' },
  { value: 'AUTHOR', label: '作者（创作权限）' },
  { value: 'LIBRARIAN', label: '馆员（管理权限）' },
]

const roleUsesEmployeeId = (role) => role === 'STAFF' || role === 'LIBRARIAN'

const emptyForm = { username: '', fullName: '', email: '', role: 'STUDENT', password: '', employeeId: '', bio: '' }

/**
 * Add/edit user dialog. `mode` is 'CREATE' or 'EDIT'; `user` supplies the
 * initial values in edit mode. Save opens a second ConfirmModal step before
 * calling the API, replacing the old window.confirm().
 */
export const UserFormModal = ({ opened, mode, user, onClose, onSubmit, loading }) => {
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState({})
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    if (!opened) return
    if (mode === 'EDIT' && user) {
      setForm({
        username: user.username || '',
        fullName: user.fullName || '',
        email: user.email || '',
        role: user.role || 'STUDENT',
        password: '',
        employeeId: user.employeeId || '',
        bio: '',
      })
    } else {
      setForm(emptyForm)
    }
    setErrors({})
    setConfirming(false)
  }, [opened, mode, user])

  const set = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }))
    setErrors((prev) => ({ ...prev, [name]: '' }))
  }

  const needsEmployeeId = roleUsesEmployeeId(form.role)
  const needsBio = mode === 'CREATE' && form.role === 'AUTHOR'

  const validate = () => {
    const next = {}
    if (!form.fullName.trim()) next.fullName = '请输入姓名'
    if (!form.email.trim()) next.email = '请输入邮箱'
    if (mode === 'CREATE') {
      if (!form.username.trim()) next.username = '请输入用户名'
      if (!form.password) next.password = '请输入初始密码'
      if (needsEmployeeId && !form.employeeId.trim()) next.employeeId = '该权限等级需要工号'
    }
    if (needsBio && form.bio.trim().length > 2000) next.bio = '个人简介不能超过 2000 个字符'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSaveClick = () => {
    if (validate()) setConfirming(true)
  }

  const handleConfirm = () => {
    const payload = mode === 'CREATE'
      ? {
          username: form.username.trim(),
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          role: form.role,
          password: form.password,
          employeeId: needsEmployeeId ? form.employeeId.trim() : '',
          ...(needsBio ? { bio: form.bio.trim() || null } : {}),
        }
      : {
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          employeeId: needsEmployeeId ? form.employeeId.trim() : '',
          role: form.role,
        }
    onSubmit(payload)
  }

  return (
    <>
      <Modal
        opened={opened && !confirming}
        onClose={onClose}
        title={mode === 'CREATE' ? '添加用户' : `编辑用户：${user?.username || ''}`}
        size="md"
      >
        <Stack gap="sm">
          {mode === 'CREATE' ? (
            <TextInput
              label="用户名"
              value={form.username}
              onChange={(e) => set('username', e.currentTarget.value)}
              error={errors.username}
            />
          ) : (
            <TextInput label="用户名" value={form.username} disabled />
          )}
          <TextInput
            label="姓名"
            value={form.fullName}
            onChange={(e) => set('fullName', e.currentTarget.value)}
            error={errors.fullName}
          />
          <TextInput
            label="邮箱"
            type="email"
            value={form.email}
            onChange={(e) => set('email', e.currentTarget.value)}
            error={errors.email}
          />
          <Select
            label="权限等级"
            data={ROLE_DATA}
            value={form.role}
            allowDeselect={false}
            onChange={(value) => set('role', value)}
          />
          {needsEmployeeId ? (
            <TextInput
              label="工号"
              placeholder="教职工和馆员账号必填"
              value={form.employeeId}
              onChange={(e) => set('employeeId', e.currentTarget.value)}
              error={errors.employeeId}
            />
          ) : null}
          {needsBio ? (
            <Textarea
              label="个人简介"
              placeholder="填写作者简介"
              rows={4}
              maxLength={2000}
              value={form.bio}
              onChange={(e) => set('bio', e.currentTarget.value)}
              error={errors.bio}
            />
          ) : null}
          {mode === 'CREATE' ? (
            <PasswordInput
              label="初始密码"
              value={form.password}
              onChange={(e) => set('password', e.currentTarget.value)}
              error={errors.password}
            />
          ) : null}
          <Group justify="flex-end" gap="xs" mt="sm">
            <Button variant="default" onClick={onClose}>取消</Button>
            <Button onClick={handleSaveClick}>{mode === 'CREATE' ? '创建用户' : '保存修改'}</Button>
          </Group>
        </Stack>
      </Modal>

      <ConfirmModal
        opened={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={handleConfirm}
        loading={loading}
        title={mode === 'CREATE' ? '确认创建账号？' : '确认保存修改？'}
        confirmLabel={mode === 'CREATE' ? '确认创建' : '确认保存'}
      >
        <Text size="sm">
          {mode === 'CREATE'
            ? `为 ${form.username || '该用户'} 创建${form.role === 'STUDENT' ? '读者' : form.role === 'STAFF' ? '教职工' : form.role === 'AUTHOR' ? '作者' : '馆员'}账号？`
            : `保存 ${user?.username} 的修改？`}
        </Text>
      </ConfirmModal>
    </>
  )
}

export default UserFormModal
