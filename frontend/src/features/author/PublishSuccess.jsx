import { Button, Group, Stack, Text, ThemeIcon, Timeline, Title } from '@mantine/core'
import { IconBook2, IconCheck, IconClock } from '@tabler/icons-react'

const STEPS = [
  { title: '已提交', description: '图书已进入审核队列', icon: IconCheck },
  { title: '审核中', description: '馆员将审核你的投稿', icon: IconClock },
  { title: '已发布', description: '审核通过后将向读者开放', icon: IconBook2 },
]

/** Step 3 of the publishing flow. */
export const PublishSuccess = ({ title, onBackToDashboard }) => (
  <Stack gap="md">
    <Group gap="sm" wrap="nowrap">
      <ThemeIcon variant="light" color="green" size={32} radius="sm">
        <IconCheck size={16} stroke={1.5} />
      </ThemeIcon>
      <Title order={3}>图书提交成功！</Title>
    </Group>

    <Stack gap={2}>
      <Text fw={600}>&quot;{title}&quot;</Text>
      <Text size="sm" c="dimmed">
        已提交，等待馆员审核
      </Text>
    </Stack>

    <Timeline active={0} bulletSize={24} lineWidth={2}>
      {STEPS.map(({ title: stepTitle, description, icon: Icon }) => (
        <Timeline.Item key={stepTitle} bullet={<Icon size={16} stroke={1.5} />} title={stepTitle}>
          <Text size="xs" c="dimmed">
            {description}
          </Text>
        </Timeline.Item>
      ))}
    </Timeline>

    <Text size="sm" c="dimmed">
      You can track the status in your dashboard while it is being reviewed.
    </Text>

    <Group justify="flex-end">
      <Button onClick={onBackToDashboard}>返回工作台</Button>
    </Group>
  </Stack>
)

export default PublishSuccess
