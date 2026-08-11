import {
  Anchor,
  Badge,
  Button,
  Card,
  Checkbox,
  Modal,
  MultiSelect,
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

/**
 * Desaturated slate-indigo. Deliberately NOT violet: this is a records-heavy
 * administrative product, so the accent stays muted enough to sit behind data.
 * Shade 7 is the primary — 5.2:1 against white, so filled buttons pass AA.
 */
const brand = [
  '#f3f4f8',
  '#e6e8f0',
  '#cbd0e0',
  '#aeb6ce',
  '#949fbd',
  '#8290b1',
  '#7383a6',
  '#5c6b96',
  '#4b5880',
  '#3c4767',
]

export const theme = createTheme({
  primaryColor: 'brand',
  primaryShade: 7,
  defaultRadius: 'sm',
  colors: { brand },
  white: '#ffffff',

  fontFamily:
    'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  fontFamilyMonospace:
    'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Monaco, Consolas, monospace',

  headings: {
    fontFamily:
      'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    fontWeight: '600',
    sizes: {
      h1: { fontSize: '24px', lineHeight: '1.3', fontWeight: '600' },
      h2: { fontSize: '20px', lineHeight: '1.35', fontWeight: '600' },
      h3: { fontSize: '16px', lineHeight: '1.4', fontWeight: '600' },
      h4: { fontSize: '15px', lineHeight: '1.45', fontWeight: '600' },
      h5: { fontSize: '14px', lineHeight: '1.45', fontWeight: '600' },
      h6: { fontSize: '13px', lineHeight: '1.45', fontWeight: '600' },
    },
  },

  // Nothing rounder than 8px anywhere in the product.
  radius: {
    xs: '2px',
    sm: '4px',
    md: '6px',
    lg: '8px',
    xl: '8px',
  },

  // No dramatic elevation: borders carry structure, shadows only hint at overlay.
  shadows: {
    xs: '0 1px 2px rgba(15, 23, 42, 0.06)',
    sm: '0 1px 3px rgba(15, 23, 42, 0.08)',
    md: '0 2px 6px rgba(15, 23, 42, 0.08)',
    lg: '0 4px 12px rgba(15, 23, 42, 0.10)',
    xl: '0 6px 18px rgba(15, 23, 42, 0.12)',
  },

  components: {
    Button: Button.extend({
      defaultProps: { size: 'sm' },
    }),
    Card: Card.extend({
      defaultProps: { withBorder: true, shadow: undefined, radius: 'sm', padding: 'md' },
    }),
    Paper: Paper.extend({
      defaultProps: { withBorder: true, shadow: undefined, radius: 'sm' },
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
        radius: 'sm',
        overlayProps: { blur: 0, backgroundOpacity: 0.45 },
      },
    }),
    Badge: Badge.extend({
      defaultProps: { variant: 'light', radius: 'sm' },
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
