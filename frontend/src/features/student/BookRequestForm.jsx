import { useEffect, useState } from 'react'
import { Badge, Button, Group, MultiSelect, Paper, Skeleton, Stack, Tabs, Text, Textarea, TextInput, Title } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconClipboardList } from '@tabler/icons-react'
import { bookRequestService } from '../../services'
import { ApiError } from '../../services/api'
import { DataTable } from '../../components/common/DataTable.jsx'
import { EmptyState } from '../../components/common/EmptyState.jsx'
import { PREDEFINED_GENRES } from '../../utils/constants'
import { statusColor } from '../../theme.js'

const EMPTY_FORM = { title: '', author: '', genres: [], keywords: '', reason: '' }

export const BookRequestForm = ({ userId }) => {
  const [form, setForm] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [duplicateWarning, setDuplicateWarning] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showForm, setShowForm] = useState(false)

  const [requests, setRequests] = useState([])
  const [loadingRequests, setLoadingRequests] = useState(true)
  const [statusFilter, setStatusFilter] = useState('ALL')

  const loadRequests = async () => {
    if (!userId) return
    setLoadingRequests(true)
    try {
      const res = await bookRequestService.getUserRequests(userId)
      setRequests(Array.isArray(res.data.requests) ? res.data.requests : [])
    } catch {
      notifications.show({ color: 'red', message: '荐购记录加载失败，请稍后重试。' })
    } finally {
      setLoadingRequests(false)
    }
  }

  useEffect(() => { loadRequests() }, [userId])

  const setField = (name, value) => {
    setForm((f) => ({ ...f, [name]: value }))
    if (formError) setFormError('')
    if (duplicateWarning) setDuplicateWarning('')
  }

  const validate = () => {
    if (!form.title.trim()) return '请填写书名。'
    if (form.title.trim().length > 255) return '书名不能超过 255 个字符。'
    if (!form.author.trim()) return '请填写作者。'
    if (form.author.trim().length > 255) return '作者名不能超过 255 个字符。'
    if (!form.reason.trim()) return '请填写荐购理由。'
    return null
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const validationError = validate()
    if (validationError) { setFormError(validationError); return }

    const lowerTitle = form.title.trim().toLowerCase()
    const lowerAuthor = form.author.trim().toLowerCase()
    const clientDuplicate = requests.find(
      (r) => (r.status || 'PENDING').toUpperCase() === 'PENDING'
        && r.title.trim().toLowerCase() === lowerTitle
        && r.author.trim().toLowerCase() === lowerAuthor,
    )
    if (clientDuplicate) {
      setDuplicateWarning(`你已经提交过《${form.title}》的荐购申请，请等待馆员审核，或先取消原申请。`)
      return
    }

    setSubmitting(true)
    setFormError('')
    setDuplicateWarning('')
    try {
      await bookRequestService.submitRequest({
        userId,
        title: form.title.trim(),
        author: form.author.trim(),
        genre: form.genres.length > 0 ? form.genres.join(', ') : null,
        keywords: form.keywords.trim() || null,
        reason: form.reason.trim(),
      })
      notifications.show({ color: 'green', message: '荐购申请已提交，馆员会尽快审核。' })
      setForm(EMPTY_FORM)
      setShowForm(false)
      loadRequests()
    } catch (err) {
      const message = err instanceof ApiError ? err.message : '荐购申请提交失败，请稍后重试。'
      if (err instanceof ApiError && err.status === 409) {
        setDuplicateWarning(message)
      } else {
        setFormError(message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const filteredRequests = requests.filter((r) => statusFilter === 'ALL' || (r.status || '').toUpperCase() === statusFilter)
  const statusCounts = requests.reduce((acc, r) => {
    const s = (r.status || 'PENDING').toUpperCase()
    acc[s] = (acc[s] || 0) + 1
    return acc
  }, {})

  const columns = [
    {
      key: 'title',
      label: '荐购内容',
      render: (req) => (
        <Stack gap={0}>
          <Text size="sm" fw={600}>&quot;{req.title}&quot; by {req.author}</Text>
          {req.genre ? <Text size="xs" c="dimmed">{req.genre}</Text> : null}
          {req.keywords ? <Text size="xs" c="dimmed">关键词：{req.keywords}</Text> : null}
        </Stack>
      ),
    },
    {
      key: 'status',
      label: '状态',
      render: (req) => (
        <Group gap={4}>
          <Badge color={statusColor(req.status)}>{(req.status || 'PENDING')}</Badge>
          {req.priority && req.priority !== 'NORMAL' ? <Badge color="red">紧急</Badge> : null}
        </Group>
      ),
    },
    {
      key: 'reason',
      label: '理由',
      render: (req) => (
        <Stack gap={0}>
          <Text size="sm" lineClamp={2}>{req.reason}</Text>
          {req.rejectionReason ? <Text size="xs" c="red">拒绝理由：{req.rejectionReason}</Text> : null}
        </Stack>
      ),
    },
    {
      key: 'createdAt',
      label: '提交时间',
      render: (req) => (req.createdAt ? new Date(req.createdAt).toLocaleDateString() : '—'),
    },
  ]

  return (
    <Stack gap="md">
      <Title order={3}>图书荐购</Title>

      <Group>
        <Button
          onClick={() => { setShowForm((v) => !v); setForm(EMPTY_FORM); setFormError(''); setDuplicateWarning('') }}
        >
          {showForm ? '取消荐购' : '新建荐购'}
        </Button>
      </Group>

      {duplicateWarning ? <Text size="sm" c="orange">{duplicateWarning}</Text> : null}

      {showForm ? (
        <Paper withBorder p="md">
          <form onSubmit={handleSubmit}>
            <Stack gap="sm">
              {formError ? <Text size="sm" c="red">{formError}</Text> : null}
              <Group grow>
                <TextInput
                  label="书名"
                  required
                  value={form.title}
                  onChange={(e) => setField('title', e.currentTarget.value)}
                  maxLength={255}
                  disabled={submitting}
                  placeholder="例如：了不起的盖茨比"
                />
                <TextInput
                  label="作者"
                  required
                  value={form.author}
                  onChange={(e) => setField('author', e.currentTarget.value)}
                  maxLength={255}
                  disabled={submitting}
                  placeholder="例如：F. Scott Fitzgerald"
                />
              </Group>
              <Group grow align="flex-start">
                <MultiSelect
                  label="分类（选填）"
                  data={PREDEFINED_GENRES}
                  value={form.genres}
                  onChange={(value) => setField('genres', value)}
                  disabled={submitting}
                  placeholder="选择分类……"
                  clearable
                  searchable
                />
                <TextInput
                  label="关键词 / 检索提示（选填）"
                  value={form.keywords}
                  onChange={(e) => setField('keywords', e.currentTarget.value)}
                  maxLength={255}
                  disabled={submitting}
                  placeholder="例如：小波矩阵"
                />
              </Group>
              <Textarea
                label="荐购理由"
                required
                rows={4}
                value={form.reason}
                onChange={(e) => setField('reason', e.currentTarget.value)}
                disabled={submitting}
                placeholder="为什么希望图书馆收录这本书？它能为读者带来什么帮助？"
              />
              <Group>
                <Button type="submit" loading={submitting}>提交荐购</Button>
              </Group>
            </Stack>
          </form>
        </Paper>
      ) : null}

      <Stack gap="xs">
        <Group justify="space-between">
          <Title order={4}>我的荐购记录（{requests.length}）</Title>
        </Group>
        <Tabs value={statusFilter} onChange={setStatusFilter}>
          <Tabs.List>
            {['ALL', 'PENDING', 'APPROVED', 'REJECTED'].map((s) => (
              <Tabs.Tab key={s} value={s}>
                {{ ALL: '全部', PENDING: '待审核', APPROVED: '已通过', REJECTED: '已拒绝' }[s]}{s !== 'ALL' && statusCounts[s] ? `（${statusCounts[s]}）` : ''}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs>

        {loadingRequests ? (
          <Skeleton height={220} radius="sm" />
        ) : filteredRequests.length === 0 ? (
          <EmptyState
            icon={IconClipboardList}
            title="暂无荐购记录"
            description={requests.length === 0 ? '还没有荐购记录，提交你的第一条申请吧！' : '当前筛选条件下没有荐购记录。'}
          />
        ) : (
          <DataTable columns={columns} rows={filteredRequests} rowKey="requestId" emptyLabel="暂无荐购记录。" />
        )}
      </Stack>
    </Stack>
  )
}

export default BookRequestForm
