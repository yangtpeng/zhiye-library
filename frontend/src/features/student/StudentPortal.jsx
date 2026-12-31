import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ActionIcon, Center, Loader, Modal, Tooltip } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import {
  IconBell,
  IconBookmark,
  IconBooks,
  IconClipboardList,
  IconHistory,
  IconSettings,
  IconStar,
} from '@tabler/icons-react'
import { PortalShell } from '../../components/layout/PortalShell.jsx'
import { useAuth } from '../../auth/useAuth'
import { clearPortalSession, loadPortalSession, PORTAL_SESSION_KEYS, savePortalSession } from '../../utils/portalSession'
import { AvailableBooks } from './AvailableBooks.jsx'
import { BorrowBook } from './BorrowBook.jsx'
import { BorrowedBooksPanel } from './BorrowedBooksPanel.jsx'
import { MyReviews } from './MyReviews.jsx'
import { BookRequestForm } from './BookRequestForm.jsx'
import { StudentNotificationBoard } from './StudentNotificationBoard.jsx'
import { StudentManageProfile } from './StudentManageProfile.jsx'
import { LibraryAgent } from './LibraryAgent.jsx'

const ReadingHistory = lazy(() => import('./ReadingHistory.jsx'))

const SESSION_KEY = PORTAL_SESSION_KEYS.student

const NAV_ITEMS = [
  { value: 'available', label: '馆藏检索', icon: IconBooks },
  { value: 'borrowed', label: '我的借阅', icon: IconBookmark },
  { value: 'notifications', label: '消息中心', icon: IconBell },
  { value: 'history', label: '阅读历史', icon: IconHistory },
  { value: 'reviews', label: '我的书评', icon: IconStar },
  { value: 'request', label: '图书荐购', icon: IconClipboardList },
]

export const StudentPortal = () => {
  const navigate = useNavigate()
  const { userId, fullName, username, role, updateAuth, logout } = useAuth()

  const [activeTab, setActiveTab] = useState('available')
  const [selectedBooks, setSelectedBooks] = useState([])
  const [openReaderRecordId, setOpenReaderRecordId] = useState(null)
  const [unreadCount, setUnreadCount] = useState(0)
  const [showProfile, setShowProfile] = useState(false)
  const restoredRef = useRef(false)

  useEffect(() => {
    const session = loadPortalSession(SESSION_KEY)
    if (session) {
      const restoredTab = session.activeTab || 'available'
      const restoredBooks = Array.isArray(session.selectedBooks) ? session.selectedBooks : []
      const restoredRecordId = session.openReaderRecordId || null
      setActiveTab(restoredTab)
      setSelectedBooks(restoredBooks)
      setOpenReaderRecordId(restoredRecordId)
      if (restoredTab !== 'available' || restoredBooks.length > 0 || restoredRecordId) {
        notifications.show({ message: '已恢复上次的借阅页面。', autoClose: 3500 })
      }
    }
    restoredRef.current = true
  }, [])

  useEffect(() => {
    if (!restoredRef.current) return
    savePortalSession(SESSION_KEY, { activeTab, selectedBooks, openReaderRecordId })
  }, [activeTab, selectedBooks, openReaderRecordId])

  const handleTabChange = (tab) => {
    if (tab !== 'available') setSelectedBooks([])
    setActiveTab(tab)
  }

  const handleLogout = () => {
    clearPortalSession(SESSION_KEY)
    logout()
    navigate('/')
  }

  const handleForceLogout = () => {
    setShowProfile(false)
    clearPortalSession(SESSION_KEY)
    logout()
    navigate('/student/login')
  }

  const navItems = NAV_ITEMS.map((item) => (
    item.value === 'notifications' && unreadCount > 0 ? { ...item, badge: unreadCount } : item
  ))

  return (
    <PortalShell
      portalName="读者工作台"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      onLogout={handleLogout}
      headerActions={(<>
      <LibraryAgent userId={userId} onBorrow={(book) => {
        setActiveTab('available')
        setSelectedBooks([book])
      }} />
        <Tooltip label="账号设置">
          <ActionIcon variant="default" onClick={() => setShowProfile(true)} aria-label="账号设置">
            <IconSettings size={16} stroke={1.5} />
          </ActionIcon>
        </Tooltip>
      </>)}
    >
      {activeTab === 'available' ? (
        selectedBooks.length > 0 ? (
          <BorrowBook
            books={selectedBooks}
            userId={userId}
            onClose={() => setSelectedBooks([])}
            onSuccess={() => handleTabChange('borrowed')}
          />
        ) : (
          <AvailableBooks userId={userId} onSelectBooks={setSelectedBooks} />
        )
      ) : null}

      {activeTab === 'borrowed' ? (
        <BorrowedBooksPanel
          userId={userId}
          restoreRecordId={openReaderRecordId}
          onReaderRecordChange={setOpenReaderRecordId}
        />
      ) : null}

      {activeTab === 'notifications' ? (
        <StudentNotificationBoard userId={userId} onUnreadCountChange={setUnreadCount} />
      ) : null}

      {activeTab === 'history' ? (
        <Suspense fallback={<Center h="40vh"><Loader size="sm" /></Center>}>
          <ReadingHistory userId={userId} />
        </Suspense>
      ) : null}

      {activeTab === 'reviews' ? <MyReviews userId={userId} /> : null}

      {activeTab === 'request' ? <BookRequestForm userId={userId} /> : null}

      <Modal opened={showProfile} onClose={() => setShowProfile(false)} title="账号设置" size="md">
        <StudentManageProfile
          userId={userId}
          fullName={fullName}
          username={username}
          role={role}
          onProfileUpdated={(patch) => updateAuth(patch)}
          onForceLogout={handleForceLogout}
          onClose={() => setShowProfile(false)}
        />
      </Modal>

    </PortalShell>
  )
}

export default StudentPortal
