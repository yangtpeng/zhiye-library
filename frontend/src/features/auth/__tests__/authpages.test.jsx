// @vitest-environment jsdom
import './jsdomStoragePolyfill.js'
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { theme } from '../../../theme.js'
import { AuthProvider } from '../../../auth/AuthContext.jsx'
import { StudentAuthPage } from '../../student/StudentAuthPage.jsx'
import { AuthorAuthPage } from '../../author/AuthorAuthPage.jsx'
import { LibrarianAuthPage } from '../../librarian/LibrarianAuthPage.jsx'

// jsdom implements neither matchMedia nor ResizeObserver; Mantine's
// MantineProvider and the Select/Combobox dropdown (used by the registration
// account-type field) touch both even with forceColorScheme set.
beforeAll(() => {
  if (!window.matchMedia) {
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))
  }
  if (!window.ResizeObserver) {
    window.ResizeObserver = class ResizeObserver {
      observe() {}

      unobserve() {}

      disconnect() {}
    }
  }
})

afterEach(() => {
  cleanup()
})

const renderPage = (Page) =>
  render(
    <MantineProvider theme={theme} forceColorScheme="light">
      <MemoryRouter>
        <AuthProvider>
          <Page />
        </AuthProvider>
      </MemoryRouter>
    </MantineProvider>,
  )

describe('portal auth pages', () => {
  it('renders the login form for student/staff', () => {
    renderPage(StudentAuthPage)
    expect(screen.getByRole('heading', { name: '学生 / 教职工登录' })).toBeInTheDocument()
    expect(screen.getByLabelText('用户名')).toBeInTheDocument()
    expect(screen.getByLabelText('密码')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '登录' })).toBeInTheDocument()
  })

  it('renders the login form for authors', () => {
    renderPage(AuthorAuthPage)
    expect(screen.getByRole('heading', { name: '作者登录' })).toBeInTheDocument()
    expect(screen.getByLabelText('用户名')).toBeInTheDocument()
    expect(screen.getByLabelText('密码')).toBeInTheDocument()
  })

  it('renders the login form for librarians', () => {
    renderPage(LibrarianAuthPage)
    expect(screen.queryByRole('button', { name: '创建账户' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '馆员登录' })).toBeInTheDocument()
    expect(screen.getByLabelText('用户名')).toBeInTheDocument()
    expect(screen.getByLabelText('密码')).toBeInTheDocument()
  })

  it('switches to the registration form via "创建账户"', () => {
    renderPage(StudentAuthPage)
    fireEvent.click(screen.getByRole('button', { name: '创建账户' }))
    expect(screen.getByRole('button', { name: '注册' })).toBeInTheDocument()
    expect(screen.getByLabelText('邮箱')).toBeInTheDocument()
  })

  it('shows the account-type dropdown on student registration only', () => {
    renderPage(StudentAuthPage)
    fireEvent.click(screen.getByRole('button', { name: '创建账户' }))
    expect(screen.getByRole('textbox', { name: '账户类型' })).toBeInTheDocument()
  })
})
