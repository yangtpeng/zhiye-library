import { useNavigate } from 'react-router-dom'
import { Box, Button, Card, Container, Group, SimpleGrid, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { IconBooks, IconFeather, IconShieldLock } from '@tabler/icons-react'

const ROLES = [
  {
    id: 'student',
    label: 'Student / Staff',
    description: 'Browse the catalogue, borrow and read books, track your reading history.',
    icon: IconBooks,
    path: '/student',
  },
  {
    id: 'author',
    label: 'Author',
    description: 'Submit books for approval, follow their performance and reply to reviews.',
    icon: IconFeather,
    path: '/author',
  },
  {
    id: 'librarian',
    label: 'Librarian',
    description: 'Approve submissions, manage the collection, users and book requests.',
    icon: IconShieldLock,
    path: '/librarian',
  },
]

export const LandingPage = () => {
  const navigate = useNavigate()

  return (
    <Box bg="var(--mantine-color-gray-0)" mih="100vh">
      <Container size="lg" py={64}>
        <Stack gap="xl">
          <Stack gap={6}>
            <Text size="xs" c="dimmed" tt="uppercase" fw={600} lts={0.6}>
              Library Management System
            </Text>
            <Title order={1}>Sign in to your portal</Title>
            <Text size="sm" c="dimmed" maw={560}>
              Three portals share one catalogue: readers borrow, authors publish, librarians
              approve. Pick the portal that matches your account.
            </Text>
          </Stack>

          <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
            {ROLES.map((role) => {
              const Icon = role.icon
              return (
                <Card key={role.id} withBorder radius="sm" padding="lg">
                  <Stack gap="sm" align="flex-start" h="100%">
                    <ThemeIcon variant="light" color="brand" size={32} radius="sm">
                      <Icon size={16} stroke={1.5} />
                    </ThemeIcon>
                    <Title order={3}>{role.label}</Title>
                    <Text size="sm" c="dimmed" style={{ flexGrow: 1 }}>
                      {role.description}
                    </Text>
                    <Button variant="default" onClick={() => navigate(role.path)}>
                      Continue
                    </Button>
                  </Stack>
                </Card>
              )
            })}
          </SimpleGrid>

          <Group gap={6}>
            <Text size="xs" c="dimmed">
              Demo deployment — accounts are self-registered from each portal&apos;s login page.
            </Text>
          </Group>
        </Stack>
      </Container>
    </Box>
  )
}

export default LandingPage
