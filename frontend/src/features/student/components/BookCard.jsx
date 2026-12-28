import { Badge, Button, Card, Checkbox, Group, Stack, Text } from '@mantine/core'
import { IconFileText } from '@tabler/icons-react'
import { AuthImage } from '../../../components/common/AuthImage.jsx'
import { coverPath } from '../../../services/api'
import { StarDisplay } from '../BookReviewModal.jsx'

const SUMMARY_THRESHOLD = 180

const availabilityBadge = (book) => {
  const quantity = Number(book.quantity) || 0
  if (quantity <= 0) return { label: '已借完', color: 'red' }
  if (quantity <= 2) return { label: '余量较少', color: 'orange' }
  return { label: '可借', color: 'green' }
}

const isLongSummary = (text) => text.length > SUMMARY_THRESHOLD || text.includes('\n')

/** One book tile in the Available Books card grid — the sole grid view in the app. */
export const BookCard = ({
  book,
  selected = false,
  onToggleSelect,
  onBorrow,
  onViewPDF,
  onOpenDetail,
  rating,
  recommended = false,
  recommendReason,
}) => {
  const summary = book.description?.trim() || '暂无简介。'
  const availability = availabilityBadge(book)
  const borrowable = Number(book.quantity) > 0

  return (
    <Card>
      <Stack gap="xs">
        <Group justify="space-between" align="flex-start" wrap="nowrap">
          {onToggleSelect ? (
            <Checkbox
              checked={selected}
              onChange={() => onToggleSelect(book.id)}
              disabled={!borrowable}
              label="选择"
              size="sm"
            />
          ) : <span />}
          <Badge color={recommended ? 'amber' : availability.color}>
            {recommended ? '推荐' : availability.label}
          </Badge>
        </Group>

        <Group justify="space-between" align="flex-start" wrap="nowrap">
          <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
            <Text component={onOpenDetail ? 'button' : 'span'} style={{ background:'none', color:'inherit', border:0, textAlign:'left', padding:0, cursor:onOpenDetail ? 'pointer' : 'default' }} onClick={() => onOpenDetail?.(book)} fw={650} size="md" lineClamp={2}>{book.title}</Text>
            <Text size="xs" c="dimmed">{book.author || '佚名'}</Text>
            <Text size="xs" c="dimmed">{book.genre || '未分类'}</Text>
            {!recommended && book.publishedDate ? (
              <Text size="xs" c="dimmed">出版于 {new Date(book.publishedDate).toLocaleDateString()}</Text>
            ) : null}
            {!recommended ? <Text size="xs" c="dimmed">可借 {book.quantity ?? 0}</Text> : null}
          </Stack>
          <AuthImage path={book.id ? coverPath(book.id) : null} kind="cover" name={book.title} width={56} height={78} />
        </Group>

        {!recommended && rating?.reviewCount > 0 ? (
          <Button
            variant="subtle"
            size="compact-xs"
            justify="flex-start"
            px={0}
            onClick={() => onOpenDetail?.(book, 'reviews')}
          >
            <StarDisplay value={rating.averageRating} count={rating.reviewCount} />
          </Button>
        ) : !recommended ? (
          <Text size="xs" c="dimmed">暂无书评</Text>
        ) : null}

        <Stack gap={2}>
          <Text size="xs" fw={600} c="dimmed" tt="uppercase">
            {recommended ? '推荐理由' : '内容简介'}
          </Text>
          {recommended ? (
            <Text size="xs" c="dimmed" lineClamp={2}>{/[\u4e00-\u9fff]/.test(recommendReason) ? recommendReason : '馆藏精选'}</Text>
          ) : isLongSummary(summary) ? (
            <Button variant="subtle" size="compact-xs" px={0} justify="flex-start" onClick={() => onOpenDetail?.(book, 'summary')}>
              <Text size="xs" c="dimmed" lineClamp={3} ta="left">{summary}</Text>
            </Button>
          ) : (
            <Text size="xs" c="dimmed" lineClamp={3}>{summary}</Text>
          )}
        </Stack>

        <Group gap="xs" mt={4}>
          {!recommended && book.filePath ? (
            <Button variant="default" size="xs" leftSection={<IconFileText size={14} stroke={1.5} />} onClick={() => onViewPDF?.(book)}>
              View PDF
            </Button>
          ) : null}
          <Button size="xs" disabled={!borrowable} onClick={() => onBorrow?.(book)} ml={recommended ? 0 : 'auto'}>
            {borrowable ? '借阅' : '已借完'}
          </Button>
        </Group>
      </Stack>
    </Card>
  )
}

export default BookCard
