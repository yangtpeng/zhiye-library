/**
 * Shared recharts styling. Muted, low-chroma series so charts read as part of
 * the same product as the tables next to them.
 */
export const chartColors = [
  '#5c6b96',
  '#4f8a8b',
  '#b08442',
  '#a35a63',
  '#5b8c5a',
  '#7b8794',
]

export const seriesColor = (index) => chartColors[index % chartColors.length]

const axisTick = { fontSize: 12, fill: 'var(--mantine-color-gray-6)' }

export const axisProps = {
  tick: axisTick,
  tickLine: false,
  axisLine: { stroke: 'var(--mantine-color-gray-3)' },
  minTickGap: 8,
}

export const gridProps = {
  stroke: 'var(--mantine-color-gray-2)',
  strokeDasharray: '3 3',
  vertical: false,
}

export const tooltipProps = {
  cursor: { fill: 'var(--mantine-color-gray-1)' },
  contentStyle: {
    border: '1px solid var(--mantine-color-gray-3)',
    borderRadius: 4,
    boxShadow: 'none',
    fontSize: 12,
    padding: '6px 8px',
  },
  labelStyle: { fontWeight: 600, marginBottom: 2 },
}

export const legendProps = {
  iconType: 'plainline',
  wrapperStyle: { fontSize: 12, paddingTop: 8 },
}

export const chartMargin = { top: 8, right: 8, bottom: 0, left: -12 }
