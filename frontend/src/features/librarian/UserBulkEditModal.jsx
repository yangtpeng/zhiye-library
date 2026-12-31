import { useState } from 'react'
import { Select, Text } from '@mantine/core'
import { ConfirmModal } from '../../components/common/ConfirmModal.jsx'

const ROLE_DATA = [
  { value: '', label: '保持不变' },
  { value: 'STUDENT', label: '读者（基础权限）' },
  { value: 'STAFF', label: '教职工（内部权限）' },
  { value: 'AUTHOR', label: '作者（创作权限）' },
  { value: 'LIBRARIAN', label: '馆员（管理权限）' },
]

const STATUS_DATA = [
  { value: '', label: '保持不变' },
  { value: 'true', label: '启用' },
  { value: 'false', label: '停用' },
]

/** Bulk role/status update for the selected users; both fields are optional. */
export const UserBulkEditModal = ({ opened, count, onClose, onSubmit, loading }) => {
  const [role, setRole] = useState('')
  const [active, setActive] = useState('')

  const handleConfirm = () => {
    const payload = {}
    if (role) payload.role = role
    if (active !== '') payload.active = active === 'true'
    onSubmit(payload)
  }

  return (
    <ConfirmModal
      opened={opened}
      onClose={onClose}
      onConfirm={handleConfirm}
      loading={loading}
      title="批量调整用户"
      confirmLabel="应用修改"
    >
      <Text size="sm" mb="sm">为已选择的 {count} 个账号调整权限等级或状态。</Text>
      <Select label="权限等级" data={ROLE_DATA} value={role} onChange={(value) => setRole(value || '')} mb="sm" />
      <Select label="状态" data={STATUS_DATA} value={active} onChange={(value) => setActive(value || '')} />
    </ConfirmModal>
  )
}

export default UserBulkEditModal
