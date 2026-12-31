import { formatRating } from './authorUtils.js'

const esc = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`

/** Builds the exported report: header, SUMMARY, PUBLISHED BOOKS, BORROW TRENDS. */
export const buildStatsCsv = (stats, trendData, trendPeriod) => {
  const { summary, books } = stats

  const rows = [
    ['AUTHOR STATISTICS REPORT'],
    [`Exported: ${new Date().toLocaleString()}`],
    [],
    ['SUMMARY'],
    ['Metric', 'Value'],
    ['图书总数', summary.totalBooks],
    ['已发布', summary.publishedBooks],
    ['待审核', summary.pendingBooks],
    ['未通过', summary.rejectedBooks],
    ['总借阅量', summary.totalBorrows],
    ['Total 完成阅读', summary.totalCompletedReads ?? 0],
    ['书评总数', summary.totalReviews],
    ['Overall 平均评分', summary.overallAverageRating ?? '暂无'],
    [],
    ['PUBLISHED BOOKS'],
    ['书名', '分类', '总借阅量', '当前借阅', '独立读者', '完成阅读', '平均评分', '书评管理', '上架日期'],
    ...books
      .filter((book) => book.status === 'APPROVED')
      .sort((a, b) => b.totalBorrows - a.totalBorrows)
      .map((book) => [
        esc(book.title),
        esc(book.genre),
        book.totalBorrows,
        book.activeBorrows,
        book.uniqueReaders,
        book.completedReads ?? 0,
        book.averageRating != null ? formatRating(book.averageRating) : '暂无',
        book.reviewCount,
        book.publishedDate || '暂无',
      ]),
  ]

  if (trendData.length > 0) {
    rows.push([], [`BORROW TRENDS (${trendPeriod.toUpperCase()})`], ['Period', '次借阅'])
    trendData.forEach((point) => rows.push([point.period, point.count]))
  }

  return rows.map((row) => (Array.isArray(row) ? row.join(',') : row)).join('\n')
}

export const downloadStatsCsv = (stats, trendData, trendPeriod, authorId) => {
  const csv = buildStatsCsv(stats, trendData, trendPeriod)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `author-stats-${authorId}-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
