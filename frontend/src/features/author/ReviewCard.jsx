import { useRef, useState } from 'react'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Group,
  Paper,
  Stack,
  Text,
  Textarea,
  Tooltip,
} from '@mantine/core'
import { IconAlertCircle, IconFlag, IconFlagOff, IconMessage } from '@tabler/icons-react'
import { reviewService } from '../../services'
import { ConfirmModal } from '../../components/common/ConfirmModal.jsx'
import { SentimentBadge, StarRating } from './ReviewPrimitives.jsx'
import { formatReviewDate } from './authorUtils.js'

export const REPLY_TEMPLATES = [
  { label: '感谢读者', text: '感谢你花时间阅读并评价我的作品！你的支持对我意义重大。' },
  { label: '回应认可', text: '很高兴你喜欢这本书！你的鼓励让我更有动力继续创作。' },
  { label: '回应反馈', text: 'Thank you for your honest feedback. I take all reader opinions seriously and will keep your thoughts in mind for future work.' },
  { label: '回应批评', text: '很抱歉这本书没有完全达到你的期待。感谢你分享想法，这会帮助我继续成长。' },
  { label: '邀请继续阅读', text: '感谢你的书评！如果你喜欢这本书，也欢迎继续看看我在图书馆的其他作品。' },
]

const REPLY_MAX = 1000
const FLAG_REASON_MAX = 500

const FlagModal = ({ opened, onCancel, onConfirm }) => {
  const [reason, setReason] = useState('')

  return (
    <ConfirmModal
      opened={opened}
      onClose={onCancel}
      onConfirm={() => onConfirm(reason)}
      title="举报不当书评"
      confirmLabel="举报书评"
      danger
    >
      <Text size="sm" c="dimmed">
        这条书评将提交给馆员审核，你也可以补充说明具体问题。
      </Text>
      <Textarea
        mt="sm"
        rows={3}
        maxLength={FLAG_REASON_MAX}
        placeholder="原因（选填）"
        value={reason}
        onChange={(event) => setReason(event.currentTarget.value)}
        description={`${reason.length} / ${FLAG_REASON_MAX}`}
      />
    </ConfirmModal>
  )
}

/** One reader review with the author's reply and moderation controls. */
export const ReviewCard = ({ review, authorId, sentiment, onUpdate }) => {
  const [replyOpen, setReplyOpen] = useState(false)
  const [replyText, setReplyText] = useState(review.authorReply || '')
  const [replyLoading, setReplyLoading] = useState(false)
  const [replyError, setReplyError] = useState('')
  const [flagOpen, setFlagOpen] = useState(false)
  const [flagLoading, setFlagLoading] = useState(false)
  const [actionError, setActionError] = useState('')
  const textareaRef = useRef(null)

  const hasReply = Boolean(review.authorReply)

  const openReply = () => {
    setReplyText(review.authorReply || '')
    setReplyError('')
    setReplyOpen(true)
    setTimeout(() => textareaRef.current?.focus(), 50)
  }

  const handlePostReply = async () => {
    const text = replyText.trim()
    if (!text) {
      setReplyError('回复不能为空')
      return
    }
    if (text.length > REPLY_MAX) {
      setReplyError(`Reply must not exceed ${REPLY_MAX} characters`)
      return
    }

    setReplyLoading(true)
    setReplyError('')
    try {
      const response = await reviewService.replyToReview(review.reviewId, authorId, text)
      onUpdate(response.data)
      setReplyOpen(false)
    } catch (err) {
      setReplyError(err?.message || '发布回复失败')
    } finally {
      setReplyLoading(false)
    }
  }

  const handleDeleteReply = async () => {
    setReplyLoading(true)
    setActionError('')
    try {
      const response = await reviewService.deleteReply(review.reviewId, authorId)
      onUpdate(response.data)
      setReplyOpen(false)
    } catch (err) {
      setActionError(err?.message || '删除回复失败')
    } finally {
      setReplyLoading(false)
    }
  }

  const handleFlag = async (reason) => {
    setFlagOpen(false)
    setFlagLoading(true)
    setActionError('')
    try {
      const response = await reviewService.flagReview(review.reviewId, authorId, reason)
      onUpdate(response.data)
    } catch (err) {
      setActionError(err?.message || '举报书评失败')
    } finally {
      setFlagLoading(false)
    }
  }

  const handleUnflag = async () => {
    setFlagLoading(true)
    setActionError('')
    try {
      const response = await reviewService.unflagReview(review.reviewId, authorId)
      onUpdate(response.data)
    } catch (err) {
      setActionError(err?.message || '取消举报失败')
    } finally {
      setFlagLoading(false)
    }
  }

  return (
    <Paper withBorder p="md" bg={review.flagged ? 'var(--mantine-color-red-light)' : undefined}>
      <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
        <Group gap="xs" wrap="nowrap">
          <Avatar size={32} radius="xl" color="forest">
            {(review.reviewerName || '?')[0].toUpperCase()}
          </Avatar>
          <Stack gap={0}>
            <Text size="sm" fw={500}>
              {review.reviewerName || '匿名用户'}
            </Text>
            <Text size="xs" c="dimmed">
              {formatReviewDate(review.createdAt)}
            </Text>
          </Stack>
        </Group>
        <Group gap="xs" wrap="nowrap">
          <StarRating rating={review.rating} />
          <SentimentBadge sentiment={sentiment} />
          {review.flagged ? (
            <Tooltip label={review.flagReason || '已标记待审核'}>
              <Badge size="xs" color="red" leftSection={<IconFlag size={12} stroke={1.5} />}>
                已举报
              </Badge>
            </Tooltip>
          ) : null}
        </Group>
      </Group>

      {review.reviewText ? (
        <Text size="sm" mt="sm">
          {review.reviewText}
        </Text>
      ) : null}

      {hasReply && !replyOpen ? (
        <Paper withBorder p="sm" mt="sm" bg="var(--app-inset)">
          <Text size="xs" fw={600} c="dimmed" tt="uppercase" lts={0.4}>
            你的回复
          </Text>
          <Text size="sm" mt={4}>
            {review.authorReply}
          </Text>
          <Group justify="space-between" mt="xs">
            <Text size="xs" c="dimmed">
              {formatReviewDate(review.authorReplyAt)}
            </Text>
            <Group gap={4}>
              <Button size="compact-xs" variant="subtle" color="gray" onClick={openReply}>
                编辑
              </Button>
              <Button
                size="compact-xs"
                variant="subtle"
                color="red"
                loading={replyLoading}
                onClick={handleDeleteReply}
              >
                删除
              </Button>
            </Group>
          </Group>
        </Paper>
      ) : null}

      {replyOpen ? (
        <Stack gap="xs" mt="sm">
          <Text size="sm" fw={500}>
            {hasReply ? '编辑回复' : '写回复'}
          </Text>
          <Group gap={4} wrap="wrap">
            <Text size="xs" c="dimmed">
              快捷模板：
            </Text>
            {REPLY_TEMPLATES.map((template) => (
              <Button
                key={template.label}
                size="compact-xs"
                variant="default"
                title={template.text}
                disabled={replyLoading}
                onClick={() => {
                  setReplyText(template.text)
                  setReplyError('')
                  setTimeout(() => textareaRef.current?.focus(), 50)
                }}
              >
                {template.label}
              </Button>
            ))}
          </Group>
          <Textarea
            ref={textareaRef}
            rows={3}
            maxLength={REPLY_MAX}
            value={replyText}
            placeholder="请输入对这条书评的认真回复……"
            onChange={(event) => {
              setReplyText(event.currentTarget.value)
              setReplyError('')
            }}
            error={replyError}
            description={`${replyText.length} / ${REPLY_MAX}`}
          />
          <Group justify="flex-end" gap="xs">
            <Button variant="default" size="compact-sm" onClick={() => setReplyOpen(false)} disabled={replyLoading}>
              取消
            </Button>
            <Button size="compact-sm" loading={replyLoading} onClick={handlePostReply}>
              {hasReply ? '更新回复' : '发布回复'}
            </Button>
          </Group>
        </Stack>
      ) : null}

      {actionError ? (
        <Alert color="red" variant="light" mt="sm" icon={<IconAlertCircle size={16} stroke={1.5} />}>
          {actionError}
        </Alert>
      ) : null}

      <Group gap={4} mt="sm">
        {!replyOpen && !hasReply ? (
          <Button
            size="compact-xs"
            variant="subtle"
            color="gray"
            leftSection={<IconMessage size={16} stroke={1.5} />}
            onClick={openReply}
          >
            回复
          </Button>
        ) : null}
        {review.reviewText ? (
          review.flagged ? (
            <Button
              size="compact-xs"
              variant="subtle"
              color="gray"
              leftSection={<IconFlagOff size={16} stroke={1.5} />}
              loading={flagLoading}
              onClick={handleUnflag}
            >
              取消举报
            </Button>
          ) : (
            <Button
              size="compact-xs"
              variant="subtle"
              color="red"
              leftSection={<IconFlag size={16} stroke={1.5} />}
              loading={flagLoading}
              onClick={() => setFlagOpen(true)}
            >
              举报
            </Button>
          )
        ) : null}
      </Group>

      <FlagModal opened={flagOpen} onCancel={() => setFlagOpen(false)} onConfirm={handleFlag} />
    </Paper>
  )
}

export default ReviewCard
