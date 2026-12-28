import { useEffect, useMemo, useState } from 'react'
import { Badge, Button, Group, Select, Skeleton, Stack, Text, TextInput } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconPlus, IconRefresh, IconBooks, IconStack2, IconAlertCircle } from '@tabler/icons-react'
import { bookService, librarianService } from '../../services'
import { ApiError } from '../../services/api'
import { DataTable } from '../../components/common/DataTable.jsx'
import { SearchToolbar } from '../../components/common/SearchToolbar.jsx'
import { PageHeader } from '../../components/common/PageHeader.jsx'
import { EmptyState } from '../../components/common/EmptyState.jsx'
import { ConfirmModal } from '../../components/common/ConfirmModal.jsx'
import { statusColor } from '../../theme.js'
import { BookFormModal } from './BookFormModal.jsx'
import { BookHistoryModal } from './BookHistoryModal.jsx'
import { BulkDeleteBooksModal, BulkEditBooksModal } from './BookBulkModals.jsx'

const states = { APPROVED: '已上架', PENDING: '待审核', REJECTED: '未通过' }
const STATUS_OPTIONS = ['APPROVED', 'PENDING', 'REJECTED']
const SOURCE_OPTIONS = [
  { value: 'ALL', label: '全部来源' },
  { value: 'AUTHOR_SUBMISSION', label: '作者投稿' },
  { value: 'LIBRARIAN_MANUAL', label: '馆员录入' },
  { value: 'REQUEST_DOWNLOAD', label: '下载入库' },
]

const notifyError = (err, fallback) => {
  notifications.show({
    title: '操作失败',
    message: err instanceof ApiError ? err.message : fallback,
    color: 'red',
  })
}

const notifySuccess = (message) => notifications.show({ title: '操作完成', message, color: 'green' })

/** Full catalog CRUD for the librarian: filters, bulk ops, and per-book actions. */
export const ManagePublishedBooks = () => {
  const [books, setBooks] = useState([])
  const [authors, setAuthors] = useState([])
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState({ status: 'APPROVED', source: 'ALL', genre: '', author: '', query: '' })
  const [selectedIds, setSelectedIds] = useState([])

  const [formOpen, setFormOpen] = useState(false)
  const [formMode, setFormMode] = useState('ADD')
  const [formBook, setFormBook] = useState(null)

  const [historyBook, setHistoryBook] = useState(null)
  const [deleteBook, setDeleteBook] = useState(null)
  const [bulkEditOpen, setBulkEditOpen] = useState(false)
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [bulkLoading, setBulkLoading] = useState(false)

  const loadAuthors = async () => {
    try {
      const res = await librarianService.getAllUsers({ role: 'AUTHOR', active: true })
      setAuthors(Array.isArray(res.data) ? res.data : [])
    } catch {
      setAuthors([])
    }
  }

  const loadBooks = async () => {
    setLoading(true)
    try {
      const params = {}
      if (filters.status !== 'ALL') params.status = filters.status
      if (filters.source !== 'ALL') params.source = filters.source
      if (filters.genre.trim()) params.genre = filters.genre.trim()
      if (filters.author.trim()) params.author = filters.author.trim()
      if (filters.query.trim()) params.query = filters.query.trim()
      const res = await bookService.getManageBooks(params)
      setBooks(Array.isArray(res.data) ? res.data : [])
      setSelectedIds([])
    } catch (err) {
      notifyError(err, 'Failed to load books.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAuthors()
  }, [])

  useEffect(() => {
    loadBooks()
  }, [filters.status, filters.source, filters.genre, filters.author, filters.query])

  const filteredBooks = useMemo(() => books, [books])

  const openAdd = () => {
    setFormMode('ADD')
    setFormBook(null)
    setFormOpen(true)
  }

  const openEdit = (book) => {
    setFormMode('EDIT')
    setFormBook(book)
    setFormOpen(true)
  }

  const handleSaved = async () => {
    setFormOpen(false)
    await loadBooks()
  }

  const handleDelete = async () => {
    if (!deleteBook) return
    setBulkLoading(true)
    try {
      await bookService.deleteLibrarianBook(deleteBook.id)
      notifySuccess('图书已删除。')
      setDeleteBook(null)
      await loadBooks()
    } catch (err) {
      notifyError(err, 'Failed to delete book.')
    } finally {
      setBulkLoading(false)
    }
  }

  const handleBulkDelete = async () => {
    setBulkLoading(true)
    try {
      await bookService.bulkDeleteBooks(selectedIds)
      notifySuccess('批量删除 completed.')
      setBulkDeleteOpen(false)
      setSelectedIds([])
      await loadBooks()
    } catch (err) {
      notifyError(err, '批量删除 failed.')
    } finally {
      setBulkLoading(false)
    }
  }

  const handleBulkEdit = async (payload) => {
    setBulkLoading(true)
    try {
      await bookService.bulkUpdateBooks({ bookIds: selectedIds, ...payload })
      notifySuccess('Bulk update completed.')
      setBulkEditOpen(false)
      setSelectedIds([])
      await loadBooks()
    } catch (err) {
      notifyError(err, 'Bulk update failed.')
    } finally {
      setBulkLoading(false)
    }
  }

  const columns = [
    { key: 'title', label: '书名', render: (b) => <Text fw={600} size="sm">{b.title}</Text> },
    { key: 'author', label: '作者', render: (b) => b.author || 'Unknown' },
    { key: 'genre', label: '分类', render: (b) => b.genre || 'Uncategorized' },
    { key: 'status', label: '状态', render: (b) => <Badge color={statusColor(b.status)}>{states[b.status]}</Badge> },
    { key: 'source', label: '来源', render: (b) => <Badge color="gray">{SOURCE_OPTIONS.find((s) => s.value === b.source)?.label || '作者投稿'}</Badge> },
    { key: 'quantity', label: '可借册数' },
    {
      key: 'actions',
      label: '操作',
      render: (b) => (
        <Group gap={4} wrap="nowrap">
          <Button size="xs" variant="default" onClick={() => openEdit(b)}>编辑</Button>
          <Button size="xs" variant="default" onClick={() => setHistoryBook(b)}>变更记录</Button>
          <Button size="xs" color="red" variant="light" onClick={() => setDeleteBook(b)}>删除</Button>
        </Group>
      ),
    },
  ]

  return (
    <Stack gap="md">
      <PageHeader
        title="图书管理"

        actions={(
          <Group gap="xs">
            <Button variant="default" leftSection={<IconRefresh size={16} stroke={1.5} />} onClick={loadBooks}>
              刷新
            </Button>
            <Button leftSection={<IconPlus size={16} stroke={1.5} />} onClick={openAdd}>新书入库</Button>
          </Group>
        )}
      />

      <div className="inventory">
        {[
          [IconBooks, '匹配书目', books.length, '种', 'forest'],
          [IconStack2, '可借库存', books.reduce((sum, b) => sum + (b.status === 'APPROVED' ? b.quantity : 0), 0), '册', 'blue'],
          [IconAlertCircle, '余量不超过 2 册', books.filter((b) => b.status === 'APPROVED' && b.quantity <= 2).length, '种', 'orange'],
        ].map(([Icon, title, value, unit, color]) => (
          <div key={title}>
            <Icon size={24} stroke={1.7} color={'var(--mantine-color-' + color + '-6)'} />
            <div><Text size="xs" c="dimmed">{title}</Text><strong>{loading ? '…' : value}</strong> {unit}</div>
          </div>
        ))}
      </div>
      <SearchToolbar
        value={filters.query}
        onChange={(value) => setFilters((prev) => ({ ...prev, query: value }))}
        placeholder="搜索书名、作者或分类"
      >
        <Select
          value={filters.status}
          onChange={(value) => setFilters((prev) => ({ ...prev, status: value || 'ALL' }))}
          data={[{ value: 'ALL', label: '全部状态' }, ...STATUS_OPTIONS.map((s) => ({ value: s, label: states[s] }))]}
          allowDeselect={false}
          w={140}
        />
        <Select
          value={filters.source}
          onChange={(value) => setFilters((prev) => ({ ...prev, source: value || 'ALL' }))}
          data={SOURCE_OPTIONS}
          allowDeselect={false}
          w={170}
        />
        <TextInput
          value={filters.genre}
          onChange={(e) => setFilters((prev) => ({ ...prev, genre: e.currentTarget.value }))}
          placeholder="按分类筛选"
          w={160}
        />
        <TextInput
          value={filters.author}
          onChange={(e) => setFilters((prev) => ({ ...prev, author: e.currentTarget.value }))}
          placeholder="按作者筛选"
          w={160}
        />
      </SearchToolbar>

      {selectedIds.length > 0 ? (
        <Group gap="xs">
          <Text size="sm" c="dimmed">{selectedIds.length} 本已选</Text>
          <Button size="xs" variant="default" onClick={() => setBulkEditOpen(true)}>批量编辑</Button>
          <Button size="xs" color="red" variant="light" onClick={() => setBulkDeleteOpen(true)}>批量删除</Button>
        </Group>
      ) : null}

      {loading ? (
        <Skeleton height={280} radius="sm" />
      ) : filteredBooks.length === 0 ? (
        <EmptyState title="未找到图书" description="请更换关键词或筛选条件。" />
      ) : (
        <DataTable
          columns={columns}
          rows={filteredBooks}
          selection={{ selected: selectedIds, onChange: setSelectedIds }}
          emptyLabel="未找到图书."
        />
      )}

      <BookFormModal
        opened={formOpen}
        mode={formMode}
        book={formBook}
        authors={authors}
        onClose={() => setFormOpen(false)}
        onSaved={handleSaved}
      />

      <BookHistoryModal opened={!!historyBook} book={historyBook} onClose={() => setHistoryBook(null)} />

      <ConfirmModal
        opened={!!deleteBook}
        onClose={() => setDeleteBook(null)}
        onConfirm={handleDelete}
        loading={bulkLoading}
        danger
        title="删除图书"
        confirmLabel="删除"
        message={`确认删除《${deleteBook?.title}》？删除后无法撤销。`}
      />

      <BulkEditBooksModal
        opened={bulkEditOpen}
        count={selectedIds.length}
        loading={bulkLoading}
        onClose={() => setBulkEditOpen(false)}
        onSubmit={handleBulkEdit}
      />

      <BulkDeleteBooksModal
        opened={bulkDeleteOpen}
        count={selectedIds.length}
        loading={bulkLoading}
        onClose={() => setBulkDeleteOpen(false)}
        onSubmit={handleBulkDelete}
      />
    </Stack>
  )
}

export default ManagePublishedBooks
