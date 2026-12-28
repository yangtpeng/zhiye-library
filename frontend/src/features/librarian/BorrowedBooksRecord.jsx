import { useEffect, useMemo, useState } from 'react'
import { Badge, Button, Checkbox, Group, Select, Skeleton, Stack } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconDownload, IconRefresh } from '@tabler/icons-react'
import { borrowService } from '../../services'
import { ApiError } from '../../services/api'
import { formatDateTime, getDueDate } from '../../utils/helpers'
import { DataTable } from '../../components/common/DataTable.jsx'
import { SearchToolbar } from '../../components/common/SearchToolbar.jsx'
import { PageHeader } from '../../components/common/PageHeader.jsx'
import { EmptyState } from '../../components/common/EmptyState.jsx'
import { statusColor } from '../../theme.js'
import { downloadCsv } from './downloadFile.js'

const isOverdue = (record) => {
  if ((record?.status || '').toUpperCase() !== 'BORROWED') return false
  const dueDate = getDueDate(record)
  return !!dueDate && Date.now() > dueDate.getTime()
}

const isActiveBorrowing = (record) => (record?.status || '').toUpperCase() === 'BORROWED' && !isOverdue(record)

/** Read-only borrowing ledger across every user, with overdue computation and CSV export. */
export const BorrowedBooksRecord = () => {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('ALL')
  const [overdueOnly, setOverdueOnly] = useState(false)

  const loadRecords = async () => {
    setLoading(true)
    try {
      const response = await borrowService.getAllBorrowingRecords()
      setRecords(Array.isArray(response.data) ? response.data : [])
    } catch (err) {
      notifications.show({
        title: 'Something went wrong',
        message: err instanceof ApiError ? err.message : 'Failed to load borrowing records.',
        color: 'red',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadRecords()
  }, [])

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return records
      .filter((record) => {
        if (status === 'ALL') return true
        if (status === 'ACTIVE') return isActiveBorrowing(record)
        if (status === 'OVERDUE') return isOverdue(record)
        return (record.status || '').toUpperCase() === status
      })
      .filter((record) => {
        if (!keyword) return true
        return (record.book?.title || '').toLowerCase().includes(keyword)
          || (record.user?.username || '').toLowerCase().includes(keyword)
      })
      .filter((record) => (overdueOnly ? isOverdue(record) : true))
      .sort((a, b) => new Date(b.borrowedDate || 0) - new Date(a.borrowedDate || 0))
  }, [records, query, status, overdueOnly])

  const exportCsv = () => {
    downloadCsv([
      ['书名', '借阅人', '借出日期', '应还日期', '归还日期', '状态', '逾期'],
      ...filtered.map((record) => [
        record.book?.title || '-',
        record.user?.username || '-',
        formatDateTime(record.borrowedDate),
        formatDateTime(getDueDate(record)),
        formatDateTime(record.returnDate),
        record.status || '-',
        isOverdue(record) ? 'YES' : 'NO',
      ]),
    ], 'borrowed-books-records.csv')
  }

  const columns = [
    { key: 'bookTitle', label: '书名', render: (r) => r.book?.title || '-' },
    { key: 'username', label: '借阅人', render: (r) => r.user?.username || '-' },
    { key: 'borrowedDate', label: '借出日期', render: (r) => formatDateTime(r.borrowedDate) },
    { key: 'dueDate', label: '应还日期', render: (r) => formatDateTime(getDueDate(r)) },
    { key: 'returnDate', label: '归还日期', render: (r) => formatDateTime(r.returnDate) },
    { key: 'status', label: '状态', render: (r) => <Badge color={statusColor(r.status)}>{r.status === 'RETURNED' ? '已归还' : '借阅中'}</Badge> },
    {
      key: 'overdue',
      label: '逾期',
      render: (r) => <Badge color={isOverdue(r) ? 'red' : 'gray'}>{isOverdue(r) ? '是' : '否'}</Badge>,
    },
  ]

  return (
    <Stack gap="md">
      <PageHeader
        title="全馆借阅记录"
        description=""
        actions={(
          <Group gap="xs">
            <Button variant="default" leftSection={<IconRefresh size={16} stroke={1.5} />} onClick={loadRecords}>
              刷新
            </Button>
            <Button leftSection={<IconDownload size={16} stroke={1.5} />} onClick={exportCsv}>
              导出 CSV
            </Button>
          </Group>
        )}
      />

      <SearchToolbar value={query} onChange={setQuery} placeholder="搜索书名或借阅人">
        <Select
          value={status}
          onChange={(value) => setStatus(value || 'ALL')}
          data={[
            { value: 'ALL', label: '全部状态' },
            { value: 'ACTIVE', label: '借阅中' },
            { value: 'OVERDUE', label: '已逾期' },
            { value: 'RETURNED', label: '已归还' },
          ]}
          allowDeselect={false}
          w={190}
        />
        <Checkbox
          label="仅看逾期"
          checked={overdueOnly}
          onChange={(e) => setOverdueOnly(e.currentTarget.checked)}
        />
      </SearchToolbar>

      {loading ? (
        <Skeleton height={280} radius="sm" />
      ) : filtered.length === 0 ? (
        <EmptyState title="暂无借阅记录" />
      ) : (
        <DataTable columns={columns} rows={filtered} emptyLabel="暂无借阅记录" />
      )}
    </Stack>
  )
}

export default BorrowedBooksRecord
