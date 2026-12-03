import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../lib/i18n'
import { Modal } from './Modal'

describe('Modal', () => {
  it('renders dialog and calls onClose on Escape', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()

    render(
      <I18nProvider>
        <Modal open onClose={onClose} title="Test Dialog">
          <p>Dialog body</p>
        </Modal>
      </I18nProvider>,
    )

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('Test Dialog')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
