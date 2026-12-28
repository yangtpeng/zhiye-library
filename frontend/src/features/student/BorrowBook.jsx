import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Group, List, Paper, Stack, Text, Title } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconAlertTriangle, IconInfoCircle } from '@tabler/icons-react'
import { borrowService } from '../../services'
import { EmptyState } from '../../components/common/EmptyState.jsx'

const MAX_BORROW_LIMIT = 5

/** Confirmation step shown in place of the Available Books grid once books are selected. */
export const BorrowBook = ({ books = [], userId, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [borrowCount, setBorrowCount] = useState(0)
  const [borrowDurationDays, setBorrowDurationDays] = useState(14)
  const [minSelfReturnSeconds, setMinSelfReturnSeconds] = useState(0)
  const selectedBooks = books.filter((book, index, arr) => book?.id && arr.findIndex((item) => item?.id === book.id) === index)
  const availableBooks = selectedBooks.filter((book) => Number(book.quantity) > 0)
  const unavailableBooks = selectedBooks.filter((book) => !(Number(book.quantity) > 0))
  const remainingLimit = Math.max(0, MAX_BORROW_LIMIT - borrowCount)

  const checkBorrowCount = async () => {
    if (!userId) return
    try {
      const response = await borrowService.getUserActiveBorrowCount(userId)
      const activeCount = Number(response?.data?.count)
      setBorrowCount(Number.isNaN(activeCount) ? 0 : activeCount)
      const durationDays = Number(response?.data?.borrowDurationDays)
      if (!Number.isNaN(durationDays) && durationDays > 0) setBorrowDurationDays(durationDays)
      const minimumSeconds = Number(response?.data?.minSelfReturnSeconds)
      if (!Number.isNaN(minimumSeconds) && minimumSeconds >= 0) setMinSelfReturnSeconds(minimumSeconds)
    } catch {
      // Non-blocking: borrow count display may be stale but borrowing can still proceed.
    }
  }

  useEffect(() => { checkBorrowCount() }, [userId])

  const dueDate = (() => {
    const date = new Date()
    date.setDate(date.getDate() + borrowDurationDays)
    return date
  })()

  const handleConfirmBorrow = async () => {
    if (availableBooks.length === 0 || !userId) {
      setError('借阅信息不完整')
      return
    }
    setLoading(true)
    try {
      const results = await Promise.allSettled(
        availableBooks.map((book) => borrowService.borrowBook(book.id, userId)),
      )
      const successCount = results.filter((result) => result.status === 'fulfilled').length
      const failedCount = results.length - successCount

      if (successCount) {
        notifications.show({ color:'green', message:'已借阅 ' + successCount + ' 本书。' })
        onSuccess?.()
      }
      if (failedCount) {
        const message = results.find((r) => r.status === 'rejected')?.reason?.message || ''
        notifications.show({ color:'red', message:message.includes('already borrowed') ? '本书已在你的借阅中。' : failedCount + ' 本未能借出，请检查额度及库存。' })
      }
    } catch (err) {
      setError(err?.message || 'Failed to borrow book')
    } finally {
      setLoading(false)
    }
  }

  if (!selectedBooks.length) return <EmptyState title="尚未选择图书" />
  return (
    <Paper p="xl" maw={680} mx="auto">
      <Stack gap="md">
        <Title order={2}>确认借阅</Title>
        {error && <Alert color="red" icon={<IconAlertTriangle />}>{error}</Alert>}
        <List spacing={8}>
          {selectedBooks.map((book) => <List.Item key={book.id}>《{book.title}》 · {book.author}</List.Item>)}
        </List>
        <Group><Badge>已借 {borrowCount} / {MAX_BORROW_LIMIT} 本</Badge>
          <Text size="sm">本次借阅 {selectedBooks.length} 本</Text>
        </Group>
        <Alert icon={<IconInfoCircle />} color="forest">
          借期 {borrowDurationDays} 天，预计于 {dueDate.toLocaleDateString('zh-CN')} 到期。
          {minSelfReturnSeconds > 0 && '借出 ' + minSelfReturnSeconds + ' 秒后可以归还。'}
        </Alert>
        {unavailableBooks.length > 0 && <Text c="red">所选图书中有库存不足的书，请重新选择。</Text>}
        {availableBooks.length > remainingLimit && <Text c="red">剩余额度为 {remainingLimit} 本，请减少数量。</Text>}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose} disabled={loading}>取消</Button>
          <Button loading={loading} onClick={handleConfirmBorrow} disabled={unavailableBooks.length > 0 || availableBooks.length > remainingLimit}>确认借阅</Button>
        </Group>
      </Stack>
    </Paper>
  )
}

export default BorrowBook
