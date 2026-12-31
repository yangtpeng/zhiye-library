import {
  Anchor,
  Badge,
  Button,
  Card,
  Checkbox,
  Modal,
  MultiSelect,
  Notification,
  NumberInput,
  Paper,
  PasswordInput,
  Select,
  Table,
  Tabs,
  Textarea,
  TextInput,
  Tooltip,
  createTheme,
} from '@mantine/core'

const forest = [
  '#eef2ff', '#dfe6ff', '#c4d0ff', '#a4b5ff', '#8195f2',
  '#667eea', '#5268d6', '#4054b8', '#33458f', '#253264',
]

/**
 * Accent only: highlights, star ratings, the active-nav marker, unread dots.
 * Never a second primary — there is still at most one filled primary per view.
 */
const amber = [
  '#fff1ec', '#ffe3da', '#ffc9ba', '#ffad98', '#ff9078',
  '#f47b61', '#e8664d', '#c94c38', '#a93b2c', '#7d2e25',
]

/**
 * Warm neutrals replacing Mantine's blue-tinted gray. Shade 0 is the paper
 * background, 3/4 are the borders, 6 is dimmed text (5.2:1 on paper).
 */
const parchment = [
  '#fbfaf7', '#f4f1eb', '#ebe7df', '#ded9cf', '#c8c2b8',
  '#918b82', '#6c665e', '#48433d', '#2f2b27', '#1f1c19',
]

/**
 * Dark scheme. Warm charcoal-green rather than neutral black: 9 is the page
 * ground, 7 is every surface (Mantine maps `--mantine-color-body` to dark-7,
 * which Paper/Card/Modal/Menu all read), 4 is the border.
 */
const charcoal = [
  '#e8ebf5', '#c8cde0', '#969db8', '#69718f', '#3f4764',
  '#323a58', '#282f4b', '#20263e', '#191e32', '#111522',
]

/**
 * Status ramps, hue-shifted warm but kept on Mantine's luminance ladder so the
 * light/dark Badge contrast maths still hold. green = approved/active,
 * orange = pending/in-flight, red = rejected/overdue.
 */
const leaf = [
  '#eef7ec',
  '#d9efd5',
  '#b6e0af',
  '#8fce85',
  '#6dbb61',
  '#55a648',
  '#43903a',
  '#377a30',
  '#2d6528',
  '#24511f',
]

const ochre = [
  '#fdf3e8',
  '#fae3cd',
  '#f4c69b',
  '#eda667',
  '#e58b40',
  '#d97528',
  '#c4631d',
  '#a75218',
  '#8a4414',
  '#6f3711',
]

const brick = [
  '#fdf2f0',
  '#fbe2dd',
  '#f6c6bd',
  '#eea79b',
  '#e28b7c',
  '#d47163',
  '#c25a4d',
  '#ab4a3f',
  '#8f3c33',
  '#74302a',
]

const BODY_FONT =
  '"Inter Variable", "Microsoft YaHei", "PingFang SC", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'


export const theme = createTheme({
  primaryColor: 'forest',
  primaryShade: { light: 7, dark: 4 },
  autoContrast: true,
  defaultRadius: 'lg',
  colors: {
    forest,
    amber,
    gray: parchment,
    dark: charcoal,
    green: leaf,
    orange: ochre,
    red: brick,
  },
  white: '#ffffff',
  black: '#192633',

  fontFamily: BODY_FONT,
  fontFamilyMonospace:
    'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Monaco, Consolas, monospace',

  headings: {
    fontFamily: BODY_FONT,
    fontWeight: '600',
    sizes: {
      h1: { fontSize: '26px', lineHeight: '1.25', fontWeight: '600' },
      h2: { fontSize: '21px', lineHeight: '1.3', fontWeight: '600' },
      h3: { fontSize: '17px', lineHeight: '1.35', fontWeight: '600' },
      h4: { fontSize: '15px', lineHeight: '1.45', fontWeight: '600' },
      h5: { fontSize: '14px', lineHeight: '1.45', fontWeight: '600' },
      h6: { fontSize: '13px', lineHeight: '1.45', fontWeight: '600' },
    },
  },

  // Still nothing rounder than 8px anywhere in the product.
  radius: {
    xs: '4px',
    sm: '8px',
    md: '12px',
    lg: '16px',
    xl: '22px',
  },

  // Warm-tinted and shallow: borders still carry the structure, shadows only
  // separate a surface from the paper behind it.
  shadows: {
    xs: '0 1px 2px rgba(28, 35, 66, 0.06)',
    sm: '0 4px 12px rgba(28, 35, 66, 0.08)',
    md: '0 10px 26px rgba(28, 35, 66, 0.10)',
    lg: '0 18px 42px rgba(28, 35, 66, 0.14)',
    xl: '0 28px 70px rgba(28, 35, 66, 0.18)',
  },

  components: {
    Button: Button.extend({
      defaultProps: { size: 'sm' },
    }),
    Card: Card.extend({
      defaultProps: { withBorder: true, shadow: 'xs', radius: 'md', padding: 'md' },
    }),
    Paper: Paper.extend({
      defaultProps: { withBorder: true, shadow: undefined, radius: 'md' },
    }),
    Table: Table.extend({
      defaultProps: {
        highlightOnHover: true,
        withTableBorder: true,
        verticalSpacing: 'xs',
        horizontalSpacing: 'sm',
        fz: 'sm',
      },
    }),
    Modal: Modal.extend({
      defaultProps: {
        centered: true,
        radius: 'md',
        overlayProps: { blur: 0, backgroundOpacity: 0.5 },
      },
    }),
    Badge: Badge.extend({
      defaultProps: { variant: 'light', radius: 'sm' },
    }),
    Notification: Notification.extend({
      defaultProps: { radius: 'md', withBorder: true },
    }),
    Tooltip: Tooltip.extend({
      defaultProps: { withArrow: true, fz: 'xs' },
    }),
    Tabs: Tabs.extend({
      defaultProps: { variant: 'default', keepMounted: false },
    }),
    Anchor: Anchor.extend({
      defaultProps: { underline: 'hover' },
    }),
    TextInput: TextInput.extend({ defaultProps: { size: 'sm' } }),
    PasswordInput: PasswordInput.extend({ defaultProps: { size: 'sm' } }),
    Textarea: Textarea.extend({ defaultProps: { size: 'sm' } }),
    Select: Select.extend({ defaultProps: { size: 'sm' } }),
    MultiSelect: MultiSelect.extend({ defaultProps: { size: 'sm' } }),
    NumberInput: NumberInput.extend({ defaultProps: { size: 'sm' } }),
    Checkbox: Checkbox.extend({ defaultProps: { size: 'sm' } }),
  },
})

/** Status → Badge colour, per the theme contract (green/orange/red/gray only). */
export const statusColor = (status) => {
  const value = String(status || '').toUpperCase()
  if (['APPROVED', 'ACTIVE', 'RETURNED', 'AVAILABLE', 'FULFILLED', 'RESOLVED', 'COMPLETED'].includes(value)) {
    return 'green'
  }
  if (['PENDING', 'BORROWED', 'IN_PROGRESS', 'PROCESSING', 'LIMITED'].includes(value)) {
    return 'orange'
  }
  if (['REJECTED', 'OVERDUE', 'INACTIVE', 'FAILED', 'UNAVAILABLE', 'FLAGGED'].includes(value)) {
    return 'red'
  }
  return 'gray'
}

export default theme
