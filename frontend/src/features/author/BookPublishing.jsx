import { useCallback, useState } from 'react'
import {
  Alert,
  Button,
  Checkbox,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core'
import { IconAlertCircle, IconFile, IconPhoto } from '@tabler/icons-react'
import { bookService } from '../../services'
import { PREDEFINED_GENRES as BASE_GENRES } from '../../utils/constants'
import { AiSummaryButtons } from './AiSummaryButtons.jsx'
import { FileDropZone } from './FileDropZone.jsx'
import { BookPublishPreview } from './BookPublishPreview.jsx'
import { PublishSuccess } from './PublishSuccess.jsx'
import { useBookDraft } from './useBookDraft.js'
import { isAiUnavailableError } from './authorUtils.js'

const PREDEFINED_GENRES = [...BASE_GENRES, 'Others']

const BOOK_FILE_TYPES = [
  'application/pdf',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
]
const BOOK_FILE_MAX_BYTES = 10 * 1024 * 1024
const COVER_TYPES = ['image/jpeg', 'image/png']
const COVER_MAX_BYTES = 5 * 1024 * 1024

const EMPTY_FORM = {
  title: '',
  genres: [],
  otherGenreText: '',
  description: '',
  file: null,
  coverImage: null,
}

const friendlySubmitError = (message) => {
  if (!message) return '提交图书失败'
  if (message.toLowerCase().includes('author not found')) {
    return '作者登录状态已失效，请退出后重新登录再试'
  }
  return message
}

/** Three-step publishing flow: form → preview → success. */
export const BookPublishing = ({ authorId, authorName, onSubmitSuccess, onCancel }) => {
  const [step, setStep] = useState(1)
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [submitStage, setSubmitStage] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [generating, setGenerating] = useState(null)
  const [aiError, setAiError] = useState('')
  const [summaryAccepted, setSummaryAccepted] = useState(false)

  const restoreDraft = useCallback((draft) => {
    setForm((prev) => ({ ...prev, ...draft, file: null, coverImage: null }))
  }, [])

  const draft = useBookDraft({ authorId, values: form, active: step < 3, onRestore: restoreDraft })

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }))
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }))
  }

  const selectedGenres = () => {
    const chosen = form.genres.filter((genre) => genre !== 'Others')
    if (form.genres.includes('Others') && form.otherGenreText.trim()) {
      chosen.push(form.otherGenreText.trim())
    }
    return chosen
  }

  const toggleGenre = (genre) => {
    setForm((prev) => {
      const has = prev.genres.includes(genre)
      return {
        ...prev,
        genres: has ? prev.genres.filter((item) => item !== genre) : [...prev.genres, genre],
        otherGenreText: genre === 'Others' && has ? '' : prev.otherGenreText,
      }
    })
    if (errors.genres || errors.otherGenreText) {
      setErrors((prev) => ({ ...prev, genres: '', otherGenreText: '' }))
    }
  }

  const handleBookFile = (file) => {
    if (!BOOK_FILE_TYPES.includes(file.type)) {
      setErrors((prev) => ({ ...prev, file: '请上传 PDF、TXT 或 DOCX 文件' }))
      return
    }
    if (file.size > BOOK_FILE_MAX_BYTES) {
      setErrors((prev) => ({ ...prev, file: '文件大小不能超过 10MB' }))
      return
    }
    setField('file', file)
  }

  const handleCoverFile = (file) => {
    if (!COVER_TYPES.includes(file.type)) {
      setErrors((prev) => ({ ...prev, coverImage: '请上传 JPG 或 PNG 图片' }))
      return
    }
    if (file.size > COVER_MAX_BYTES) {
      setErrors((prev) => ({ ...prev, coverImage: '封面图片大小不能超过 5MB' }))
      return
    }
    setField('coverImage', file)
  }

  const handleGenerate = async (style) => {
    if (!form.title.trim()) {
      setErrors((prev) => ({ ...prev, title: '请先填写书名，再生成简介' }))
      return
    }

    setGenerating(style)
    setAiError('')
    setSummaryAccepted(false)
    try {
      const response = await bookService.generateBookSummary({
        title: form.title.trim(),
        genres: selectedGenres(),
        style,
      })
      setField('description', response.data?.summary || '')
    } catch (err) {
      if (!isAiUnavailableError(err)) {
        setAiError(err?.message || '简介生成失败，请稍后重试')
      }
    } finally {
      setGenerating(null)
    }
  }

  const validate = () => {
    const next = {}
    if (!form.title.trim()) next.title = '书名不能为空'
    if (form.genres.length === 0) next.genres = '请至少选择一个分类'
    if (form.genres.includes('Others') && !form.otherGenreText.trim()) {
      next.otherGenreText = '请在“其他”中填写自定义分类'
    }
    if (!form.description.trim()) next.description = '简介不能为空'
    else if (form.description.trim().length < 50) next.description = '简介至少需要 50 个字符'
    else if (form.description.length > 5000) next.description = '简介不能超过 5000 个字符'
    if (!form.file) next.file = '请上传图书文件'

    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async () => {
    if (!validate()) return
    if (!authorId) {
      setErrors((prev) => ({ ...prev, submit: '作者登录状态无效，请重新登录' }))
      return
    }

    setLoading(true)
    setSubmitStage('正在上传并保存图书……')
    setErrors((prev) => ({ ...prev, submit: '' }))
    try {
      const payload = new FormData()
      payload.append('authorId', String(authorId))
      payload.append('title', form.title)
      payload.append('description', form.description)
      selectedGenres().forEach((genre) => payload.append('genres', genre))
      payload.append('file', form.file)
      if (form.coverImage) payload.append('coverImage', form.coverImage)

      await bookService.submitBook(payload)

      draft.clear()
      setStep(3)
      setPreviewOpen(false)
      setErrors({})
    } catch (err) {
      setErrors({ submit: friendlySubmitError(err?.message) })
    } finally {
      setLoading(false)
      setSubmitStage('')
    }
  }

  if (step === 3) {
    return (
      <PublishSuccess
        title={form.title}
        onBackToDashboard={() => {
          setForm(EMPTY_FORM)
          setStep(1)
          onSubmitSuccess?.()
          onCancel?.()
        }}
      />
    )
  }

  const genreSummary = selectedGenres()

  return (
    <Stack gap="md">
      {errors.submit ? (
        <Alert color="red" variant="light" icon={<IconAlertCircle size={16} stroke={1.5} />}>
          {errors.submit}
        </Alert>
      ) : null}

      <Paper withBorder p="sm">
        <Group justify="space-between" gap="sm" wrap="wrap">
          <Text size="xs" c="dimmed">
            自动保存{draft.savedAt ? `（最近保存于 ${new Date(draft.savedAt).toLocaleTimeString()}）` : '（进行中）'}
          </Text>
          <Button
            size="compact-xs"
            variant="subtle"
            color="gray"
            onClick={() => {
              setForm(EMPTY_FORM)
              setErrors({})
              draft.clear('草稿已清除。')
            }}
          >
            放弃草稿
          </Button>
        </Group>
        {draft.notice ? (
          <Text size="xs" c="dimmed" mt={4}>
            {draft.notice}
          </Text>
        ) : null}
      </Paper>

      <TextInput
        label="书名"
        withAsterisk
        placeholder="请输入书名"
        value={form.title}
        onChange={(event) => setField('title', event.currentTarget.value)}
        error={errors.title}
      />

      <TextInput label="作者姓名" value={authorName || ''} disabled />

      <Stack gap={6}>
        <Text size="sm" fw={500}>
          分类 <Text span size="xs" c="dimmed">可多选</Text>
        </Text>
        <SimpleGrid cols={{ base: 2, sm: 3, md: 4 }} spacing="xs" verticalSpacing={4}>
          {PREDEFINED_GENRES.map((genre) => (
            <Checkbox
              key={genre}
              label={genre}
              checked={form.genres.includes(genre)}
              onChange={() => toggleGenre(genre)}
            />
          ))}
        </SimpleGrid>
        {form.genres.includes('Others') ? (
          <TextInput
            label="请补充说明"
            withAsterisk
            placeholder="请输入自定义分类"
            value={form.otherGenreText}
            onChange={(event) => setField('otherGenreText', event.currentTarget.value)}
            error={errors.otherGenreText}
          />
        ) : null}
        {errors.genres ? (
          <Text size="xs" c="red">
            {errors.genres}
          </Text>
        ) : null}
        {genreSummary.length > 0 ? (
          <Text size="xs" c="dimmed">
            已选择分类：{genreSummary.join('、')}
          </Text>
        ) : null}
      </Stack>

      <Stack gap={6}>
        <Group justify="space-between" align="flex-end" gap="sm" wrap="wrap">
          <Text size="sm" fw={500}>
            内容简介 <Text span size="xs" c="dimmed">至少 50 个字符</Text>
          </Text>
          <AiSummaryButtons
            label="AI 生成"
            generating={generating}
            disabled={loading}
            onGenerate={handleGenerate}
          />
        </Group>

        {aiError ? (
          <Alert color="red" variant="light" icon={<IconAlertCircle size={16} stroke={1.5} />}>
            {aiError}
          </Alert>
        ) : null}

        <Textarea
          rows={6}
          placeholder="请输入图书简介，也可以使用 AI 自动生成"
          value={form.description}
          onChange={(event) => {
            setField('description', event.currentTarget.value)
            setSummaryAccepted(false)
          }}
          error={errors.description}
        />

        <Group justify="space-between" gap="sm" wrap="wrap">
          <Text size="xs" c={form.description.length > 5000 ? 'red' : 'dimmed'}>
            {form.description.length} / 5000 characters
          </Text>
          {form.description.length >= 50 && !summaryAccepted ? (
            <Button
              size="compact-xs"
              variant="default"
              onClick={() => {
                setSummaryAccepted(true)
                setTimeout(() => setSummaryAccepted(false), 3000)
              }}
            >
              采用此简介
            </Button>
          ) : null}
        </Group>

        {summaryAccepted ? (
          <Text size="xs" c="green">
            简介已生成，你仍可以在提交前继续编辑。
          </Text>
        ) : null}
      </Stack>

      <Stack gap={6}>
        <Text size="sm" fw={500}>
          上传图书文件 <Text span size="xs" c="dimmed">PDF、TXT 或 DOCX，最大 10MB</Text>
        </Text>
        <FileDropZone
          inputId="book-file"
          accept=".pdf,.txt,.doc,.docx"
          file={form.file}
          onSelect={handleBookFile}
          onClear={() => setField('file', null)}
          prompt="点击上传，或将文件拖放到这里"
          replaceLabel="更换文件"
          icon={IconFile}
        />
        {errors.file ? (
          <Text size="xs" c="red">
            {errors.file}
          </Text>
        ) : null}
      </Stack>

      <Stack gap={6}>
        <Text size="sm" fw={500}>
          上传封面图片（可选） <Text span size="xs" c="dimmed">JPG 或 PNG，最大 5MB</Text>
        </Text>
        <FileDropZone
          inputId="cover-image-file"
          accept=".jpg,.jpeg,.png,image/jpeg,image/png"
          file={form.coverImage}
          onSelect={handleCoverFile}
          onClear={() => setField('coverImage', null)}
          prompt="点击上传封面图片"
          replaceLabel="更换图片"
          icon={IconPhoto}
        />
        {errors.coverImage ? (
          <Text size="xs" c="red">
            {errors.coverImage}
          </Text>
        ) : null}
      </Stack>

      <Group justify="flex-end" gap="xs">
        {onCancel ? (
          <Button variant="default" onClick={onCancel} disabled={loading}>
            取消
          </Button>
        ) : null}
        <Button
          onClick={() => {
            if (validate()) setPreviewOpen(true)
          }}
          disabled={loading}
        >
          预览并提交
        </Button>
      </Group>

      <BookPublishPreview
        opened={previewOpen}
        onClose={() => setPreviewOpen(false)}
        onSubmit={handleSubmit}
        loading={loading}
        submitStage={submitStage}
        submitError={errors.submit}
        authorName={authorName}
        values={form}
        genres={genreSummary}
      />
    </Stack>
  )
}

export default BookPublishing
