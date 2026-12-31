import { useEffect, useState } from 'react'
import { Badge, Button, Group, Progress, Select, Skeleton, SimpleGrid, Stack, Tabs, Text, TextInput, Title } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconHistory } from '@tabler/icons-react'
import { readingHistoryService } from '../../services'
import { DataTable } from '../../components/common/DataTable.jsx'
import { StatCard } from '../../components/common/StatCard.jsx'
import { EmptyState } from '../../components/common/EmptyState.jsx'
import { PREDEFINED_GENRES } from '../../utils/constants'
import { statusColor } from '../../theme.js'
import { ReadingInsights } from './components/ReadingInsights.jsx'
import { ReadingAchievements } from './components/ReadingAchievements.jsx'
import { getLastBookmark } from './utils/readerStorage.js'
import { exportReadingHistoryCSV, exportReadingHistoryPDF } from './utils/readingHistoryExport.js'

const formatDate = (dateStr) => {
  if (!dateStr) return '—'
  const date = new Date(dateStr)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export const ReadingHistory = ({ userId }) => {
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [section, setSection] = useState('list')

  const [searchTerm, setSearchTerm] = useState('')
  const [genreFilter, setGenreFilter] = useState('')
  const [authorFilter, setAuthorFilter] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const loadHistory = async (overrideParams) => {
    if (!userId) return
    setLoading(true)
    try {
      let params
      if (overrideParams !== undefined) {
        params = overrideParams
      } else {
        params = {}
        if (startDate) params.startDate = `${startDate}T00:00:00`
        if (endDate) params.endDate = `${endDate}T23:59:59`
        if (authorFilter.trim()) params.author = authorFilter.trim()
        if (genreFilter) params.genre = genreFilter
      }
      const res = await readingHistoryService.getReadingHistory(userId, params)
      setHistory(Array.isArray(res.data.history) ? res.data.history : [])
    } catch {
      notifications.show({ color: 'red', message: '阅读历史加载失败，请稍后重试。' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadHistory() }, [userId])

  const handleClearFilters = () => {
    setSearchTerm('')
    setGenreFilter('')
    setAuthorFilter('')
    setStartDate('')
    setEndDate('')
    setStatusFilter('all')
    loadHistory({})
  }

  const filteredHistory = history.filter((item) => {
    const keyword = searchTerm.trim().toLowerCase()
    if (keyword) {
      const title = (item.bookTitle || '').toLowerCase()
      const author = (item.author || '').toLowerCase()
      if (!title.includes(keyword) && !author.includes(keyword)) return false
    }
    if (statusFilter !== 'all' && (item.status || '').toUpperCase() !== statusFilter) return false
    return true
  })

  const totalBooksRead = history.filter((r) => (r.status || '').toUpperCase() === 'RETURNED').length
  const activeBorrowings = history.filter((r) => (r.status || '').toUpperCase() === 'BORROWED').length
  const avgDuration = totalBooksRead > 0
    ? Math.round(history.filter((r) => (r.status || '').toUpperCase() === 'RETURNED')
      .reduce((sum, r) => sum + (r.readingDurationDays || 0), 0) / totalBooksRead)
    : 0

  const columns = [
    { key: 'bookTitle', label: '书名', render: (item) => item.bookTitle || '—' },
    { key: 'author', label: '作者', render: (item) => item.author || '—' },
    { key: 'genre', label: '分类', render: (item) => item.genre || '—' },
    { key: 'borrowedDate', label: '借阅日期', render: (item) => formatDate(item.borrowedDate) },
    { key: 'returnDate', label: '归还日期', render: (item) => formatDate(item.returnDate) },
    { key: 'readingDurationDays', label: '阅读时长', render: (item) => (item.readingDurationDays != null ? `${item.readingDurationDays}d` : '—') },
    {
      key: 'status',
      label: '状态',
      render: (item) => <Badge color={statusColor(item.status)}>{(item.status || '').toUpperCase() === 'RETURNED' ? '已归还' : '借阅中'}</Badge>,
    },
    {
      key: 'readingProgress',
      label: '阅读进度',
      render: (item) => (
        <Group gap={6} wrap="nowrap" w={90}>
          <Progress value={Math.max(0, Math.min(100, Number(item.readingProgress) || 0))} size="sm" style={{ flex: 1 }} />
          <Text size="xs" c="dimmed">{Math.max(0, Math.min(100, Number(item.readingProgress) || 0))}%</Text>
        </Group>
      ),
    },
    {
      key: 'bookmark',
      label: '书签',
      render: (item) => {
        const lastBookmark = getLastBookmark(userId, item.recordId)
        return lastBookmark ? <Text size="xs">p.{lastBookmark.page}</Text> : <Text size="xs" c="dimmed">—</Text>
      },
    },
  ]

  return (
    <Stack gap="lg">
      <Title order={3}>阅读历史</Title>

      <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
        <StatCard label="累计借阅" value={history.length} />
        <StatCard label="已归还" value={totalBooksRead} />
        <StatCard label="当前借阅" value={activeBorrowings} />
        <StatCard label="平均阅读时长" value={`${avgDuration}d`} />
      </SimpleGrid>

      <Tabs value={section} onChange={setSection}>
        <Tabs.List>
          <Tabs.Tab value="list">历史记录</Tabs.Tab>
          <Tabs.Tab value="insights">阅读分析</Tabs.Tab>
          <Tabs.Tab value="achievements">阅读成就</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="list" pt="md">
          <Stack gap="md">
            <Stack gap="sm" component="form" onSubmit={(e) => { e.preventDefault(); loadHistory() }}>
              <Group gap="sm" wrap="wrap">
                <TextInput label="搜索" placeholder="输入书名或作者……" value={searchTerm} onChange={(e) => setSearchTerm(e.currentTarget.value)} w={200} />
                <TextInput label="作者" placeholder="按作者筛选……" value={authorFilter} onChange={(e) => setAuthorFilter(e.currentTarget.value)} w={180} />
                <Select
                  label="分类"
                  value={genreFilter || null}
                  onChange={(value) => setGenreFilter(value || '')}
                  data={PREDEFINED_GENRES.map((g) => ({ value: g, label: g }))}
                  placeholder="全部分类"
                  clearable
                  w={180}
                />
                <Select
                  label="状态"
                  value={statusFilter}
                  onChange={(value) => setStatusFilter(value || 'all')}
                  data={[{ value: 'all', label: '全部' }, { value: 'RETURNED', label: '已归还' }, { value: 'BORROWED', label: '借阅中' }]}
                  w={140}
                  allowDeselect={false}
                />
              </Group>
              <Group gap="sm" wrap="wrap" align="flex-end">
                <TextInput label="借阅日期起" type="date" value={startDate} onChange={(e) => setStartDate(e.currentTarget.value)} w={160} />
                <TextInput label="借阅日期止" type="date" value={endDate} onChange={(e) => setEndDate(e.currentTarget.value)} w={160} />
                <Button type="submit">应用筛选</Button>
                <Button variant="default" onClick={handleClearFilters}>清除</Button>
              </Group>
            </Stack>

            {filteredHistory.length > 0 ? (
              <Group gap="xs">
                <Text size="sm" c="dimmed">导出：</Text>
                <Button variant="default" size="xs" onClick={() => exportReadingHistoryCSV(filteredHistory)}>CSV</Button>
                <Button variant="default" size="xs" onClick={() => exportReadingHistoryPDF(filteredHistory)}>PDF</Button>
              </Group>
            ) : null}

            {loading ? (
              <Skeleton height={280} radius="sm" />
            ) : filteredHistory.length === 0 ? (
              <EmptyState
                icon={IconHistory}
                title="暂无阅读历史"
                description={history.length === 0 ? '暂无借阅记录，开始阅读吧！' : '没有符合筛选条件的记录。'}
              />
            ) : (
              <>
                <Text size="xs" c="dimmed">Showing {filteredHistory.length} of {history.length} records</Text>
                <DataTable columns={columns} rows={filteredHistory} rowKey="recordId" emptyLabel="暂无借阅记录。" />
              </>
            )}
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="insights" pt="md">
          {history.length === 0 ? (
            <EmptyState icon={IconHistory} title="暂无数据" description="借阅图书后即可查看阅读分析。" />
          ) : (
            <ReadingInsights history={history} />
          )}
        </Tabs.Panel>

        <Tabs.Panel value="achievements" pt="md">
          <ReadingAchievements history={history} />
        </Tabs.Panel>
      </Tabs>
    </Stack>
  )
}

export default ReadingHistory
