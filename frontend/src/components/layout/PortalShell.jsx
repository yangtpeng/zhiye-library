import { useNavigate } from 'react-router-dom'
import {
  AppShell,
  Badge,
  Box,
  Burger,
  Divider,
  Group,
  Menu,
  NavLink,
  Text,
  UnstyledButton,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { IconChevronDown, IconLogout } from '@tabler/icons-react'
import { AuthImage } from '../common/AuthImage.jsx'
import { avatarPath } from '../../services/api'
import { useAuth } from '../../auth/useAuth'

/**
 * Chrome shared by all three portals: product bar, per-portal navigation and a
 * content column. Portals supply `navItems` and own everything below the header.
 */
export const PortalShell = ({
  portalName,
  navItems = [],
  activeTab,
  onTabChange,
  headerActions,
  onLogout,
  children,
}) => {
  const navigate = useNavigate()
  const { fullName, username, userId, role, logout } = useAuth()
  const [opened, { toggle }] = useDisclosure(false)
  const hasNav = navItems.length > 0
  const displayName = fullName || username || 'Account'

  const handleLogout = () => {
    if (onLogout) {
      onLogout()
      return
    }
    logout()
    navigate('/')
  }

  return (
    <AppShell
      header={{ height: 52 }}
      navbar={hasNav ? { width: 220, breakpoint: 'sm', collapsed: { mobile: !opened } } : undefined}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            {hasNav ? <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" /> : null}
            <Text fw={600} size="sm">
              Library Management
            </Text>
            {portalName ? (
              <>
                <Divider orientation="vertical" my={12} />
                <Text size="sm" c="dimmed">
                  {portalName}
                </Text>
              </>
            ) : null}
          </Group>

          <Group gap="xs" wrap="nowrap">
            {headerActions}
            <Menu position="bottom-end" width={200} withinPortal>
              <Menu.Target>
                <UnstyledButton>
                  <Group gap="xs" wrap="nowrap">
                    <AuthImage
                      path={userId ? avatarPath(userId) : null}
                      kind="avatar"
                      name={displayName}
                      size={28}
                    />
                    <Box visibleFrom="sm">
                      <Text size="sm" lh={1.2}>
                        {displayName}
                      </Text>
                    </Box>
                    <IconChevronDown size={14} stroke={1.5} />
                  </Group>
                </UnstyledButton>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>{role || 'Signed in'}</Menu.Label>
                <Menu.Item
                  leftSection={<IconLogout size={16} stroke={1.5} />}
                  onClick={handleLogout}
                >
                  Sign out
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
      </AppShell.Header>

      {hasNav ? (
        <AppShell.Navbar p="xs">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.value}
                active={item.value === activeTab}
                label={item.label}
                leftSection={Icon ? <Icon size={16} stroke={1.5} /> : null}
                rightSection={
                  item.badge ? (
                    <Badge size="sm" circle>
                      {item.badge}
                    </Badge>
                  ) : null
                }
                onClick={() => {
                  onTabChange?.(item.value)
                  if (opened) toggle()
                }}
              />
            )
          })}
        </AppShell.Navbar>
      ) : null}

      <AppShell.Main>{children}</AppShell.Main>
    </AppShell>
  )
}

export default PortalShell
