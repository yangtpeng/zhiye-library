import { Paper, Stack, Text, ThemeIcon } from '@mantine/core'
import { IconInbox } from '@tabler/icons-react'

/**
 * The single empty-state used everywhere: a bordered panel, a muted icon, one
 * line of explanation and at most one action.
 */
export const EmptyState = ({
  icon: Icon = IconInbox,
  title = 'Nothing here yet',
  description,
  action,
  compact = false,
}) => (
  <Paper withBorder radius="sm" p={compact ? 'md' : 'xl'}>
    <Stack align="center" gap="xs">
      <ThemeIcon variant="light" color="gray" size={36} radius="sm">
        <Icon size={18} stroke={1.5} />
      </ThemeIcon>
      <Text fw={600} size="sm">
        {title}
      </Text>
      {description ? (
        <Text size="sm" c="dimmed" ta="center" maw={420}>
          {description}
        </Text>
      ) : null}
      {action}
    </Stack>
  </Paper>
)

export default EmptyState
