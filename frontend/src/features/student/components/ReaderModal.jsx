import { Suspense, lazy } from 'react'
import { Alert, Box, Button, Center, Group, Loader, Modal, Paper, ScrollArea, Stack, Text, TextInput } from '@mantine/core'
import { IconAlertTriangle, IconMapPin, IconTrash } from '@tabler/icons-react'
import { formatDateTime } from '../../../utils/helpers'

const PDFReaderModal = lazy(() => import('../../reader/PDFReaderModal.jsx'))

const BookmarkRow = ({ bookmark, onGoTo, onDelete }) => (
  <Paper withBorder p="xs" radius="sm">
    <Stack gap={2}>
      <Text size="sm" fw={600}>第 {bookmark.page} 页{bookmark.label ? ` · ${bookmark.label}` : ''}</Text>
      <Text size="xs" c="dimmed">{formatDateTime(bookmark.createdAt)}</Text>
      <Group gap="xs" mt={2}>
        <Button size="compact-xs" variant="default" leftSection={<IconMapPin size={12} stroke={1.5} />} onClick={() => onGoTo(bookmark)}>
          跳转到页面
        </Button>
        <Button size="compact-xs" variant="subtle" color="red" leftSection={<IconTrash size={12} stroke={1.5} />} onClick={() => onDelete(bookmark.id)}>
          删除
        </Button>
      </Group>
    </Stack>
  </Paper>
)

const HighlightRow = ({ highlight, onGoTo, onDelete }) => (
  <Paper withBorder p="xs" radius="sm">
    <Stack gap={2}>
      <Text size="xs" fw={600}>第 {highlight.position?.pageNumber || '-'} 页</Text>
      <Text size="xs" lineClamp={3}>{highlight.content?.text || '区域高亮'}</Text>
      {highlight.comment?.text ? <Text size="xs" c="dimmed" fs="italic">备注：{highlight.comment.text}</Text> : null}
      <Text size="xs" c="dimmed">{formatDateTime(highlight.createdAt)}</Text>
      <Group gap="xs" mt={2}>
        <Button size="compact-xs" variant="default" leftSection={<IconMapPin size={12} stroke={1.5} />} onClick={() => onGoTo(highlight)}>
          跳转到高亮
        </Button>
        <Button size="compact-xs" variant="subtle" color="red" leftSection={<IconTrash size={12} stroke={1.5} />} onClick={() => onDelete(highlight.id)}>
          删除
        </Button>
      </Group>
    </Stack>
  </Paper>
)

/** Full-screen PDF reader with a bookmarks/highlights side panel. Pure UI — all state lives in BorrowedBooksPanel. */
export const ReaderModal = ({
  record,
  url,
  loading,
  error,
  bookmarks,
  bookmarkLabel,
  onBookmarkLabelChange,
  onAddBookmark,
  onScrollToBookmark,
  onRemoveBookmark,
  highlights,
  highlightQuery,
  onHighlightQueryChange,
  onAddHighlight,
  onAnalyzeSelectedText,
  textAnalysis,
  analysisLoading,
  onScrollToHighlight,
  onRemoveHighlight,
  onScrollRefReady,
  onDocumentLoad,
  lastSavedAt,
  onClose,
}) => (
  <Modal opened onClose={onClose} title={record?.book?.title || '在线阅读'} fullScreen>
    {loading ? (
      <Center h="70vh"><Loader size="sm" /></Center>
    ) : error ? (
      <Alert color="red" icon={<IconAlertTriangle size={16} stroke={1.5} />}>{error}</Alert>
    ) : (
      <Group align="flex-start" gap="md" wrap="nowrap" h="calc(100vh - 120px)">
        <Box style={{ flex: 1, minWidth: 0, height: '100%' }}>
          <Suspense fallback={<Center h="100%"><Loader size="sm" /></Center>}>
            <PDFReaderModal
              url={url}
              highlights={highlights}
              onAddHighlight={onAddHighlight}
              onAnalyzeText={onAnalyzeSelectedText}
              analysisLoading={analysisLoading}
              onScrollRefReady={onScrollRefReady}
              onDocumentLoad={onDocumentLoad}
            />
          </Suspense>
        </Box>

        <ScrollArea w={320} h="100%" type="auto">
          <Stack gap="md" pr="xs">
            <Stack gap="xs">
              <Text fw={600} size="sm">书签</Text>
              <Text size="xs" c="dimmed">跳转到想要标记的页面，然后在下方保存书签。</Text>
              <Group gap="xs" wrap="nowrap">
                <TextInput
                  value={bookmarkLabel}
                  onChange={(e) => onBookmarkLabelChange(e.currentTarget.value)}
                  placeholder="标签（选填）"
                  onKeyDown={(e) => { if (e.key === 'Enter') onAddBookmark() }}
                  style={{ flex: 1 }}
                />
                <Button size="sm" onClick={onAddBookmark}>添加</Button>
              </Group>
              <Stack gap="xs">
                {bookmarks.length === 0 ? (
                  <Text size="xs" c="dimmed">暂无书签。</Text>
                ) : (
                  bookmarks.map((bookmark) => (
                    <BookmarkRow key={bookmark.id} bookmark={bookmark} onGoTo={onScrollToBookmark} onDelete={onRemoveBookmark} />
                  ))
                )}
              </Stack>
            </Stack>

            <Stack gap="xs">
              <Text fw={600} size="sm">文本高亮</Text>
              <Text size="xs" c="dimmed">选中 PDF 中的文字即可高亮。按住 Alt 并拖动可以创建区域高亮。</Text>
              <TextInput
                value={highlightQuery}
                onChange={(e) => onHighlightQueryChange(e.currentTarget.value)}
                placeholder="按文字、备注或页码筛选高亮"
              />
              <Stack gap="xs">
                {highlights.length === 0 ? (
                  <Text size="xs" c="dimmed">暂无高亮内容。</Text>
                ) : (
                  highlights.map((highlight) => (
                    <HighlightRow key={highlight.id} highlight={highlight} onGoTo={onScrollToHighlight} onDelete={onRemoveHighlight} />
                  ))
                )}
              </Stack>
            </Stack>

            {textAnalysis ? (
              <Paper withBorder p="sm" radius="md">
                <Stack gap="xs">
                  <Text fw={600} size="sm">AI 阅读解读</Text>
                  <Text size="xs" c="dimmed" lineClamp={4}>{textAnalysis.text}</Text>
                  <Text size="xs" fw={600}>摘要</Text>
                  <Text size="sm">{textAnalysis.summary}</Text>
                  <Text size="xs" fw={600}>关键词</Text>
                  <Text size="sm" c="dimmed">{textAnalysis.keywords?.join(' · ') || '暂无'}</Text>
                  <Text size="xs" fw={600}>通俗解读</Text>
                  <Text size="sm">{textAnalysis.interpretation}</Text>
                </Stack>
              </Paper>
            ) : null}

            {lastSavedAt ? <Text size="xs" c="dimmed">最近保存于 {formatDateTime(lastSavedAt)}</Text> : null}
          </Stack>
        </ScrollArea>
      </Group>
    )}
  </Modal>
)

export default ReaderModal
