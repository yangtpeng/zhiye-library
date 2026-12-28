import { useEffect, useRef, useState } from 'react'
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Divider,
  Drawer,
  Group,
  Loader,
  Paper,
  ScrollArea,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Title,
  Tooltip,
} from '@mantine/core'
import {
  IconArrowUpRight,
  IconBooks,
  IconBulb,
  IconMessageChatbot,
  IconRobot,
  IconSend,
  IconX,
} from '@tabler/icons-react'
import { bookService, borrowService } from '../../services'
import { useAiCapability } from '../../ai/AiCapabilityContext.jsx'
import apiClient from '../../services/api'
import classes from './libraryAgent.module.css'

const QUICK_PROMPTS = [
  '推荐几本现在可以借的书',
  '怎么借阅图书？',
  '找一本关于计算机的书',
]

const STOP_WORDS = ['帮我', '请问', '有没有', '想看', '想读', '查找', '找', '推荐', '现在', '可以借', '可借', '图书', '书籍', '关于', '适合', '还有', '哪些', '几本', '低库存', '库存偏低', '偏低', '余量较少', '已借完', '热门', '的']

const normaliseBooks = (payload) => {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.content)) return payload.content
  if (Array.isArray(payload?.books)) return payload.books
  return []
}

const searchableText = (book) => [book.title, book.author, book.genre, book.description].filter(Boolean).join(' ').toLowerCase()

const getKeywords = (query) => STOP_WORDS.reduce((value, word) => value.replaceAll(word, ' '), query.toLowerCase().replace(/[一二三四五六两1-6]本/g, ' '))
  .split(/[\s,，。！？!?、]+/)
  .map((word) => word.trim().replace(/的?书$|的$|[《》]/g, ''))
  .filter(Boolean)

const available = (book) => Number(book.quantity ?? book.availableCopies ?? 0) > 0

const getAnswer = (query, books) => {
  const value = query.toLowerCase()
  if (value.includes('怎么借') || value.includes('借阅规则') || value.includes('借书')) {
    return {
      text: '你可以在馆藏页搜索图书，点击“借阅”后进入确认流程。系统会自动检查馆藏状态、可用副本和你的借阅上限，确认后会生成借阅记录。',
      books: [],
    }
  }

  const low = /低库存|库存偏低|余量较少/.test(query)
  const out = query.includes('已借完')
  const recommend = /推荐|热门|可以借|可借/.test(query)
  const keywords = getKeywords(query)
  const count = query.match(/([一二三四五六两1-6])本/)?.[1]?.replace('两', '二')
  const limit = count ? Number(count) || '〇一二三四五六'.indexOf(count) : low ? 6 : 3
  const results = books.filter((book) => {
    if (low && book.quantity > 2) return false
    if (out && available(book)) return false
    if (recommend && !available(book)) return false
    const text = searchableText(book)
    return keywords.length ? keywords.some((term) => text.includes(term)) : low || out || recommend
  }).sort((a, b) => low ? a.quantity - b.quantity : (b.averageRating || 0) - (a.averageRating || 0))
  return {
    text: results.length ? '匹配到 ' + results.length + ' 本，列出其中 ' + Math.min(results.length, limit) + ' 本。'
      : '没有匹配的馆藏。请试试书名、作者或分类。',
    books: results.slice(0, limit),
  }
}

const AgentBookResult = ({ book, onBorrow }) => (
  <Paper className={classes.bookResult} withBorder>
    <Group justify="space-between" align="flex-start" gap="sm" wrap="nowrap">
      <Box className={classes.bookGlyph}>
        <IconBooks size={17} stroke={1.6} />
      </Box>
      <Box className={classes.bookInfo}>
        <Text className={classes.bookTitle} lineClamp={2}>{book.title || '未命名图书'}</Text>
        <Text className={classes.bookMeta}>{book.author || '未知作者'} · {book.genre || '未分类'}</Text>
        <Group gap={6} mt={8}>
          <Badge size="xs" color={available(book) ? 'green' : 'red'}>
            {available(book) ? `可借 ${book.quantity ?? book.availableCopies}` : '暂不可借'}
          </Badge>
          {book.averageRating ? <Text className={classes.rating}>评分 {Number(book.averageRating).toFixed(1)}</Text> : null}
        </Group>
      </Box>
    </Group>
    {book.description && <Text mt={6} size="xs" c="dimmed" lineClamp={3}>{book.description}</Text>}
    {onBorrow && <Button
      className={classes.bookAction}
      variant="subtle"
      size="compact-xs"
      disabled={!available(book)}
      rightSection={<IconArrowUpRight size={14} />}
      onClick={() => onBorrow(book)}
    >
      加入借阅
    </Button>}
  </Paper>
)

const AgentMessage = ({ message, onBorrow }) => (
  <div className={message.role === 'user' ? classes.userMessage : classes.agentMessage}>
    <Text className={classes.messageText}>{message.text}</Text>
    {message.books?.length ? (
      <Stack gap="xs" mt="sm">
        {message.books.map((book) => <AgentBookResult key={book.id} book={book} onBorrow={onBorrow} />)}
      </Stack>
    ) : null}
  </div>
)

export const LibraryAgent = ({ onBorrow, librarian = false, userId }) => {
  const [opened, setOpened] = useState(false)
  const [query, setQuery] = useState('')
  const [loadingBooks, setLoadingBooks] = useState(false)
  const [messages, setMessages] = useState([])
  const { available: cloud } = useAiCapability('agent')
  const [status, setStatus] = useState('')
  const viewport = useRef(null)
  const prompts = librarian ? ['哪些书库存偏低', '已借完的书', '计算机图书'] :
    userId ? [...QUICK_PROMPTS, '我的借阅到期日'] : QUICK_PROMPTS

  useEffect(() => {
    if (viewport.current) viewport.current.scrollTop = viewport.current.scrollHeight
  }, [messages, opened])

  const submitQuery = async (value = query) => {
    const trimmed = value.trim()
    if (!trimmed || loadingBooks) return
    setQuery('')
    setLoadingBooks(true)
    setMessages((m) => [...m, { role: 'user', text: trimmed }])
    let answer
    try {
      if (!librarian && userId && /到期|我借|我的借阅/.test(trimmed)) {
        const { data } = await borrowService.getUserActiveBorrowings(userId)
        answer = { text: data.length ? data.map((r) => '《' + r.book.title + '》应还日期 ' + new Date(r.dueDate).toLocaleDateString('zh-CN')).join('；') : '你目前没有在借的书。' }
        setStatus('我的借阅')
      } else if (/怎么借|借阅规则|如何借/.test(trimmed)) {
        answer = getAnswer('怎么借', [])
        setStatus('借阅指南')
      } else {
        if (cloud) {
          try {
            const res = await apiClient.post('/agent/chat', { query: trimmed }, { timeout: 42000 })
            answer = res.data
            setStatus('千问 · 馆藏检索')
          } catch (err) {
            if ([401, 403].includes(err.status)) throw err
          }
        }
        if (!answer) {
          const { data } = await bookService.getAllBooks()
          if (![data, data?.content, data?.books].some(Array.isArray)) throw new Error()
          const books = normaliseBooks(data)
          answer = getAnswer(trimmed, books)
          setStatus((cloud ? '千问不可用，已使用本地检索' : '本地检索') + ' · ' + books.length + ' 种')
        }
      }
    } catch {
      setStatus('连接失败')
      answer = { text: '无法读取馆藏，请检查登录状态与服务连接后重试。' }
    } finally {
      setLoadingBooks(false)
    }
    setMessages((m) => [...m, { role: 'agent', ...answer }])
  }

  const handleBorrow = (book) => {
    onBorrow?.(book)
    setMessages((previous) => [...previous, {
      role: 'agent',
      text: `已把《${book.title}》加入借阅确认。你可以在下一步检查借阅信息并完成确认。`,
    }])
    setOpened(false)
  }

  return (
    <>
      <Tooltip label="打开馆藏助手" position="bottom">
        <ActionIcon className={classes.floatingButton} size={50} radius="lg" aria-label="打开馆藏助手" onClick={() => setOpened(true)}>
          <IconMessageChatbot size={18} stroke={1.6} />
        </ActionIcon>
      </Tooltip>

      <Drawer
        opened={opened}
        onClose={() => setOpened(false)}
        position="right"
        size="min(430px, 100vw)"
        padding={0}
        withCloseButton={false}
        classNames={{ content: classes.drawerContent, body: classes.drawerBody }}
      >
        <div className={classes.drawerHeader}>
          <Group justify="space-between" wrap="nowrap">
            <Group gap="sm" wrap="nowrap">
              <ThemeIcon className={classes.agentMark} size={38} radius="sm">
                <IconRobot size={20} stroke={1.6} />
              </ThemeIcon>
              <Box>
                <Group gap={7} align="center">
                  <Title order={3} className={classes.drawerTitle}>馆藏助手</Title>
                </Group>
                <Text className={classes.drawerSubtitle}>{status || (cloud ? '千问检索 · 提问将发往百炼' : '本地馆藏检索')}</Text>
              </Box>
            </Group>
            <ActionIcon variant="subtle" aria-label="关闭馆藏助手" onClick={() => setOpened(false)}>
              <IconX size={18} />
            </ActionIcon>
          </Group>
        </div>

        <ScrollArea viewportRef={viewport} className={classes.messageArea} type="auto" offsetScrollbars>
          <Stack gap="md" p="md">
            <div className={classes.contextNote}>
              <IconBulb size={15} />
              <Text>{librarian ? '查询已上架书目，查看可借数量和低库存图书。' : '告诉我书名、作者或感兴趣的主题。借阅前会请你确认。'}</Text>
            </div>
            {messages.map((message, index) => <AgentMessage key={`${message.role}-${index}`} message={message} onBorrow={librarian ? null : handleBorrow} />)}
            {loadingBooks ? (
              <Group className={classes.loadingRow} gap="xs"><Loader size="xs" /><Text>正在读取馆藏……</Text></Group>
            ) : null}
          </Stack>
        </ScrollArea>

        <div className={classes.composer}>
          <Text className={classes.quickLabel}>你可以这样问</Text>
          <Group gap={6} wrap="wrap" mb="sm">
            {prompts.map((prompt) => (
              <Button key={prompt} variant="light" size="compact-xs" onClick={() => submitQuery(prompt)}>
                {prompt}
              </Button>
            ))}
          </Group>
          <Divider mb="sm" />
          <TextInput
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (!event.nativeEvent.isComposing && event.key === 'Enter') submitQuery()
            }}
            placeholder="输入你想找的书或问题……"
            maxLength={500} aria-label="向馆藏助手提问"
            rightSection={(
              <ActionIcon variant="filled" color="forest" aria-label="发送问题" onClick={() => submitQuery()} disabled={!query.trim()}>
                <IconSend size={16} />
              </ActionIcon>
            )}
          />
          <Text className={classes.composerHint}>{cloud ? '千问处理找书问题，库存来自本馆数据库。' : '本地检索模式 · 未启用千问'}</Text>
        </div>
      </Drawer>
    </>
  )
}

export default LibraryAgent
