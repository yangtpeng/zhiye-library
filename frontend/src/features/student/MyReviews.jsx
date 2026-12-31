import { useEffect, useState } from 'react'
import { Button, Skeleton, Stack, Text, Title } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconStar } from '@tabler/icons-react'
import { reviewService } from '../../services'
import { DataTable } from '../../components/common/DataTable.jsx'
import { EmptyState } from '../../components/common/EmptyState.jsx'
import { BookReviewModal, StarDisplay } from './BookReviewModal.jsx'

export const MyReviews = ({ userId }) => {
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingReview, setEditingReview] = useState(null)

  const loadReviews = async () => {
    if (!userId) return
    setLoading(true)
    try {
      const res = await reviewService.getReviewsByUser(userId)
      setReviews(Array.isArray(res.data.reviews) ? res.data.reviews : [])
    } catch {
      notifications.show({ color: 'red', message: '书评加载失败，请稍后重试。' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadReviews() }, [userId])

  const columns = [
    {
      key: 'book',
      label: '图书',
      render: (review) => (
        <Stack gap={0}>
          <Text size="sm" fw={600}>{review.bookTitle || '未知图书'}</Text>
          {review.bookAuthor ? <Text size="xs" c="dimmed">作者：{review.bookAuthor}</Text> : null}
        </Stack>
      ),
    },
    { key: 'rating', label: '评分', render: (review) => <StarDisplay value={review.rating} /> },
    { key: 'reviewText', label: '书评', render: (review) => <Text size="sm" lineClamp={2}>{review.reviewText || '—'}</Text> },
    { key: 'createdAt', label: '提交时间', render: (review) => (review.createdAt ? new Date(review.createdAt).toLocaleDateString() : '—') },
    {
      key: 'actions',
      label: '操作',
      render: (review) => (
        <Button size="compact-xs" variant="default" onClick={() => setEditingReview(review)}>编辑书评</Button>
      ),
    },
  ]

  return (
    <Stack gap="md">
      <Title order={3}>我的书评</Title>

      {loading ? (
        <Skeleton height={280} radius="sm" />
      ) : reviews.length === 0 ? (
        <EmptyState
          icon={IconStar}
          title="暂无书评"
          description="你还没有评价过图书。借阅并阅读一本书后，就可以留下书评。"
        />
      ) : (
        <DataTable columns={columns} rows={reviews} rowKey="reviewId" emptyLabel="暂无书评。" />
      )}

      {editingReview ? (
        <BookReviewModal
          bookId={editingReview.bookId}
          bookTitle={editingReview.bookTitle || '图书'}
          userId={userId}
          existingReview={editingReview}
          onClose={() => setEditingReview(null)}
          onSaved={loadReviews}
        />
      ) : null}
    </Stack>
  )
}

export default MyReviews
