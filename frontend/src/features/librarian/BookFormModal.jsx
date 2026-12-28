import { useEffect, useRef, useState } from 'react'
import {
  Autocomplete,
  Button,
  Group,
  Image,
  Modal,
  NumberInput,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconDownload, IconPhoto, IconUpload } from '@tabler/icons-react'
import { bookService } from '../../services'
import { ApiError, coverPath } from '../../services/api'
import { PREDEFINED_GENRES as BASE_GENRES } from '../../utils/constants'
import { AiGate } from '../../components/common/AiGate.jsx'
import { AuthImage } from '../../components/common/AuthImage.jsx'
import { downloadBookFile } from './downloadFile.js'

const PREDEFINED_GENRES = [...BASE_GENRES, 'Others']
const STATUS_OPTIONS = ['APPROVED', 'PENDING', 'REJECTED']
const FILE_TYPES = [
  'application/pdf',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
]
const FILE_MAX_SIZE = 10 * 1024 * 1024
const COVER_TYPES = ['image/jpeg', 'image/png']
const COVER_MAX_SIZE = 5 * 1024 * 1024

const emptyForm = {
  title: '',
  genres: [],
  otherGenreText: '',
  description: '',
  file: null,
  coverImage: null,
  quantity: 1,
  status: 'APPROVED',
  authorName: '',
}

const notifyError = (err, fallback) => {
  notifications.show({
    title: 'Something went wrong',
    message: err instanceof ApiError ? err.message : fallback,
    color: 'red',
  })
}

/**
 * Add/edit book dialog. `mode` is 'ADD' or 'EDIT'; `book` supplies the
 * existing record (and its file/cover) in edit mode. AI summary generation is
 * gated by AiGate — each style button disables with a tooltip when AI is off.
 */
export const BookFormModal = ({ opened, mode, book, authors, onClose, onSaved }) => {
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [coverPreviewUrl, setCoverPreviewUrl] = useState('')
  const [aiGenerating, setAiGenerating] = useState(null)
  const [aiError, setAiError] = useState('')
  const [summaryAccepted, setSummaryAccepted] = useState(false)
  const [coverViewerOpen, setCoverViewerOpen] = useState(false)
  const fileInputRef = useRef(null)
  const coverInputRef = useRef(null)

  useEffect(() => {
    if (!opened) return
    if (mode === 'EDIT' && book) {
      const parts = (book.genre || '').split(',').map((g) => g.trim()).filter(Boolean)
      const known = parts.filter((g) => BASE_GENRES.includes(g))
      const other = parts.filter((g) => !BASE_GENRES.includes(g))
      setForm({
        title: book.title || '',
        genres: other.length > 0 ? [...known, 'Others'] : [...known],
        otherGenreText: other.join(', '),
        description: book.description || '',
        file: null,
        coverImage: null,
        quantity: book.quantity ?? 1,
        status: book.status || 'APPROVED',
        authorName: '',
      })
    } else {
      setForm(emptyForm)
    }
    setErrors({})
    setAiError('')
    setSummaryAccepted(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
    if (coverInputRef.current) coverInputRef.current.value = ''
  }, [opened, mode, book])

  useEffect(() => {
    if (!form.coverImage) {
      setCoverPreviewUrl('')
      return undefined
    }
    const url = URL.createObjectURL(form.coverImage)
    setCoverPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [form.coverImage])

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }))
    if (name === 'description') setSummaryAccepted(false)
    setErrors((prev) => ({ ...prev, [name]: '' }))
  }

  const toggleGenre = (genre) => {
    setForm((prev) => {
      const has = prev.genres.includes(genre)
      return {
        ...prev,
        genres: has ? prev.genres.filter((g) => g !== genre) : [...prev.genres, genre],
        otherGenreText: genre === 'Others' && has ? '' : prev.otherGenreText,
      }
    })
    setErrors((prev) => ({ ...prev, genres: '', otherGenreText: '' }))
  }

  const handleFileChange = (event) => {
    const file = event.target.files[0]
    if (!file) return
    if (!FILE_TYPES.includes(file.type)) {
      setErrors((prev) => ({ ...prev, file: 'Upload a PDF, TXT, or DOCX file.' }))
      return
    }
    if (file.size > FILE_MAX_SIZE) {
      setErrors((prev) => ({ ...prev, file: 'File size must be under 10MB.' }))
      return
    }
    setForm((prev) => ({ ...prev, file }))
    setErrors((prev) => ({ ...prev, file: '' }))
  }

  const handleCoverChange = (event) => {
    const file = event.target.files[0]
    if (!file) return
    if (!COVER_TYPES.includes(file.type)) {
      setErrors((prev) => ({ ...prev, coverImage: 'Upload a JPG or PNG image.' }))
      return
    }
    if (file.size > COVER_MAX_SIZE) {
      setErrors((prev) => ({ ...prev, coverImage: '封面（选填） must be under 5MB.' }))
      return
    }
    setForm((prev) => ({ ...prev, coverImage: file }))
    setErrors((prev) => ({ ...prev, coverImage: '' }))
  }

  const selectedGenres = () => {
    const selected = form.genres.filter((g) => g !== 'Others')
    if (form.genres.includes('Others') && form.otherGenreText.trim()) selected.push(form.otherGenreText.trim())
    return selected
  }

  const validate = () => {
    const next = {}
    if (!form.title.trim()) next.title = '请输入书名'
    if (form.genres.length === 0) next.genres = '请至少选一个分类'
    if (form.genres.includes('Others') && !form.otherGenreText.trim()) {
      next.otherGenreText = '请输入其他分类'
    }
    if (!form.description.trim()) {
      next.description = '请填写简介'

    } else if (form.description.trim().length > 5000) {
      next.description = '简介不能超过 5000 字'
    }

    if (mode === 'ADD' && !form.authorName.trim()) next.authorName = '请填写作者'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleGenerateSummary = async (style) => {
    if (!form.title.trim()) {
      setErrors((prev) => ({ ...prev, title: 'Enter a title first' }))
      return
    }
    if (mode === 'ADD' && !form.file) {
      setAiError('Upload the book file first to generate a summary from the document.')
      return
    }
    setAiGenerating(style)
    setAiError('')
    setSummaryAccepted(false)
    try {
      const response = await bookService.generateBookSummary({
        title: form.title.trim(),
        genres: selectedGenres(),
        style,
        file: form.file,
      })
      setForm((prev) => ({ ...prev, description: response.data?.summary || '' }))
    } catch (err) {
      setAiError(err instanceof ApiError ? err.message : 'Failed to generate summary')
    } finally {
      setAiGenerating(null)
    }
  }

  const handleAcceptSummary = () => {
    setSummaryAccepted(true)
    setTimeout(() => setSummaryAccepted(false), 2500)
  }

  const handleSubmit = async () => {
    if (!validate()) return
    setSaving(true)
    try {
      const payload = new FormData()
      payload.append('title', form.title.trim())
      selectedGenres().forEach((g) => payload.append('genres', g))
      payload.append('description', form.description.trim())
      if (mode === 'ADD' || form.quantity !== book.quantity) payload.append('quantity', form.quantity)
      if (mode === 'ADD') {
        payload.append('authorName', form.authorName.trim())
      } else {
        payload.append('status', form.status)
      }
      if (form.file) payload.append('file', form.file)
      if (form.coverImage) payload.append('coverImage', form.coverImage)

      if (mode === 'ADD') {
        await bookService.createLibrarianBook(payload)
        notifications.show({ title: 'Done', message: '入库成功。', color: 'green' })
      } else {
        await bookService.updateLibrarianBook(book.id, payload)
        notifications.show({ title: 'Done', message: '馆藏已更新。', color: 'green' })
      }
      onSaved()
    } catch (err) {
      notifyError(err, 'Failed to save book.')
    } finally {
      setSaving(false)
    }
  }

  const authorNames = (authors || []).map((a) => a.fullName || a.username).filter(Boolean)

  const handleDownloadCurrentFile = async () => {
    try {
      await downloadBookFile(book.filePath, book.title)
    } catch (err) {
      notifyError(err, 'Failed to download the file.')
    }
  }

  return (
    <>
      <Modal opened={opened} onClose={onClose} title={mode === 'ADD' ? '图书入库' : '编辑馆藏'} size="xl">
        <Stack gap="sm">
          <SimpleGrid cols={{ base: 1, sm: mode === 'ADD' ? 3 : 2 }}>
            <TextInput
              label="书名"
              required
              value={form.title}
              onChange={(e) => setField('title', e.currentTarget.value)}
              error={errors.title}
            />
            {mode === 'ADD' ? (
              <Autocomplete
                label="作者"
                required
                placeholder="请输入作者姓名"
                data={authorNames}
                value={form.authorName}
                onChange={(value) => setField('authorName', value)}
                error={errors.authorName}
              />
            ) : (
              <Select
                label="状态"
                data={STATUS_OPTIONS.map((value) => ({ value, label: { APPROVED: '已上架', PENDING: '待审核', REJECTED: '未通过' }[value] }))}
                value={form.status}
                allowDeselect={false}
                onChange={(value) => setField('status', value)}
              />
            )}
            <NumberInput
              label="可借册数"
              min={mode === 'ADD' ? 1 : 0}
              value={form.quantity}
              onChange={(value) => setField('quantity', typeof value === 'number' ? value : 1)}
            />
          </SimpleGrid>

          <Stack gap={6}>
            <Text size="sm" fw={500}>分类 <Text span c="red">*</Text></Text>
            <Group gap={6}>
              {PREDEFINED_GENRES.map((genre) => (
                <Button
                  key={genre}
                  size="xs"
                  radius="xl"
                  variant={form.genres.includes(genre) ? 'filled' : 'default'}
                  onClick={() => toggleGenre(genre)}
                >
                  {genre === 'Others' ? '其他' : genre}
                </Button>
              ))}
            </Group>
            {errors.genres ? <Text size="xs" c="red">{errors.genres}</Text> : null}
          </Stack>

          {form.genres.includes('Others') ? (
            <TextInput
              label="其他分类"
              required
              value={form.otherGenreText}
              onChange={(e) => setField('otherGenreText', e.currentTarget.value)}
              error={errors.otherGenreText}
            />
          ) : null}

          <Textarea
            label="内容简介"
            required
            rows={5}
            value={form.description}
            onChange={(e) => setField('description', e.currentTarget.value)}
            error={errors.description}
            description={`${form.description.length}/5000 字`}
          />

          <Group gap="xs" wrap="wrap">
            <Text size="sm" c="dimmed">生成摘要</Text>
            {['short', 'medium', 'detailed'].map((style) => (
              <AiGate key={style} feature="summary" mode="disable">
                <Button
                  size="xs"
                  variant="default"
                  loading={aiGenerating === style}
                  onClick={() => handleGenerateSummary(style)}
                >
                  {{ short: '简短', medium: '标准', detailed: '详细' }[style]}
                </Button>
              </AiGate>
            ))}
            <Button size="xs" variant="light" color="green" onClick={handleAcceptSummary}>
              采用摘要
            </Button>
          </Group>
          {summaryAccepted ? <Text size="xs" c="green">Summary finalized. You can still edit it before saving.</Text> : null}
          {aiError ? <Text size="xs" c="red">{aiError}</Text> : null}

          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <Stack gap={4}>
              <Text size="sm" fw={500}>
                电子文件（选填）
              </Text>
              <Button
                component="label"
                variant="default"
                size="sm"
                leftSection={<IconUpload size={16} stroke={1.5} />}
              >
                {form.file ? form.file.name : '选择文件'}
                <input ref={fileInputRef} type="file" hidden onChange={handleFileChange} />
              </Button>
              {errors.file ? <Text size="xs" c="red">{errors.file}</Text> : null}
            </Stack>

            <Stack gap={4}>
              <Text size="sm" fw={500}>封面（选填）</Text>
              <Button
                component="label"
                variant="default"
                size="sm"
                leftSection={<IconPhoto size={16} stroke={1.5} />}
              >
                {form.coverImage ? form.coverImage.name : '选择封面'}
                <input ref={coverInputRef} type="file" hidden onChange={handleCoverChange} />
              </Button>
              {coverPreviewUrl ? <Image src={coverPreviewUrl} alt="Cover preview" h={80} w="auto" fit="contain" /> : null}
              {errors.coverImage ? <Text size="xs" c="red">{errors.coverImage}</Text> : null}
            </Stack>
          </SimpleGrid>

          {mode === 'EDIT' && book?.filePath ? (
            <Group gap="xs">
              <Button
                size="xs"
                variant="default"
                leftSection={<IconDownload size={14} stroke={1.5} />}
                onClick={handleDownloadCurrentFile}
              >
                下载现有文件
              </Button>
              <Button size="xs" variant="default" onClick={() => setCoverViewerOpen(true)}>
                查看现有封面
              </Button>
            </Group>
          ) : null}

          <Group justify="flex-end" gap="xs" mt="sm">
            <Button variant="default" onClick={onClose} disabled={saving}>取消</Button>
            <Button onClick={handleSubmit} loading={saving}>
              {mode === 'ADD' ? '确认入库' : '保存修改'}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal opened={coverViewerOpen} onClose={() => setCoverViewerOpen(false)} title="Current cover" size="sm">
        {book ? <AuthImage path={coverPath(book.id)} kind="cover" size={320} /> : null}
      </Modal>
    </>
  )
}

export default BookFormModal
