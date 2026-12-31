import { List, Text } from '@mantine/core'
import { ConfirmModal } from '../../components/common/ConfirmModal.jsx'

/** Single-book delete confirmation. */
export const BookDeleteDialog = ({ book, loading, onCancel, onConfirm }) => (
  <ConfirmModal
    opened={Boolean(book)}
    onClose={onCancel}
    onConfirm={onConfirm}
    title={`确定永久删除“${book?.title ?? ''}”吗？`}
    confirmLabel="永久删除"
    danger
    loading={loading}
  >
    <Text size="sm">此操作不可逆，且无法撤销。</Text>
    <Text size="sm" c="dimmed" mt={4}>
      The book record and submission data will be permanently removed.
    </Text>
  </ConfirmModal>
)

/** Bulk delete confirmation, listing every title in the selection. */
export const BulkDeleteDialog = ({ opened, books, loading, onCancel, onConfirm }) => (
  <ConfirmModal
    opened={opened}
    onClose={onCancel}
    onConfirm={onConfirm}
    title={`Delete ${books.length} selected books?`}
    confirmLabel="永久删除所选图书"
    danger
    loading={loading}
  >
    <Text size="sm">此操作不可逆，且无法撤销。</Text>
    <Text size="sm" c="dimmed" mt={4}>
      Published books will be deleted only if they are not currently borrowed.
    </Text>
    <List size="sm" mt="sm" spacing={2} withPadding>
      {books.map((book) => (
        <List.Item key={book.id}>{book.title}</List.Item>
      ))}
    </List>
  </ConfirmModal>
)

export default BookDeleteDialog
