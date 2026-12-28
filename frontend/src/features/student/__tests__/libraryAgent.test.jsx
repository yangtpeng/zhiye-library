// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { theme } from '../../../theme.js'
import { LibraryAgent } from '../LibraryAgent.jsx'

vi.mock('../../../services', () => ({
  bookService: {
    getAllBooks: vi.fn().mockResolvedValue({
      data: [{
        id: 7,
        title: '分布式系统基础',
        author: '林默',
        genre: '计算机科学',
        quantity: 2,
        averageRating: 4.8,
      }],
    }),
  },
}))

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

afterEach(() => cleanup())

describe('LibraryAgent', () => {
  it('searches the live catalogue and sends a book into the borrow flow', async () => {
    const onBorrow = vi.fn()
    render(
      <MantineProvider theme={theme} forceColorScheme="light">
        <LibraryAgent onBorrow={onBorrow} />
      </MantineProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: '打开馆藏助手' }))
    fireEvent.click(await screen.findByRole('button', { name: '找一本关于计算机的书' }))

    expect(await screen.findByText('分布式系统基础')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '加入借阅' }))
    expect(onBorrow).toHaveBeenCalledWith(expect.objectContaining({ id: 7, title: '分布式系统基础' }))
    await waitFor(() => expect(screen.queryByText('馆藏助手')).not.toBeInTheDocument())
  })
})
