import { Button, Divider, Group, Modal, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { BookReviewsPanel } from '../BookReviewModal.jsx'

/**
 * Combined "quick read summary" + "community reviews" modal. The old UI had
 * two separate popups (a summary preview and a lighter reviews-only popup)
 * that showed overlapping information; this merges them into one dense panel
 * reachable from either trigger, per CONTRACTS §10 (avoid duplicate modal UI).
 */
export const BookDetailModal = ({ book, onClose, onBorrow, onWriteReview }) => {
  if (!book) return null
  const borrowable = Number(book.quantity) > 0

  return (
    <Modal opened onClose={onClose} title={book.title} size="lg">
      <Stack gap="md">
        <SimpleGrid cols={2} spacing="xs">
          <Stack gap={0}>
            <Text size="xs" c="dimmed">作者</Text>
            <Text size="sm" fw={600}>{book.author || '未知作者'}</Text>
          </Stack>
          <Stack gap={0}>
            <Text size="xs" c="dimmed">分类</Text>
            <Text size="sm" fw={600}>{book.genre || '未分类'}</Text>
          </Stack>
          {book.publishedDate ? (
            <Stack gap={0}>
              <Text size="xs" c="dimmed">出版日期</Text>
              <Text size="sm" fw={600}>{new Date(book.publishedDate).toLocaleDateString()}</Text>
            </Stack>
          ) : null}
          <Stack gap={0}>
            <Text size="xs" c="dimmed">可借册数</Text>
            <Text size="sm" fw={600}>{book.quantity ?? 0}</Text>
          </Stack>
        </SimpleGrid>

        <Stack gap={4}>
          <Title order={4}>内容简介</Title>
          <Text size="sm">{book.description?.trim() || '暂无内容简介。'}</Text>
        </Stack>

        <Divider />

        <Stack gap={4}>
          <Title order={4}>评分与书评</Title>
          <BookReviewsPanel bookId={book.id} />
        </Stack>

        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={() => onWriteReview?.(book)}>写书评</Button>
          <Button disabled={!borrowable} onClick={() => onBorrow?.(book)}>
            {borrowable ? '借阅这本书' : '暂不可借'}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}

export default BookDetailModal
