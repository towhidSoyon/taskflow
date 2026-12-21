import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { EmptyState } from '@/components/feedback/EmptyState'

describe('EmptyState', () => {
  it('renders its title and description', () => {
    render(<EmptyState title="No projects yet" description="Create a project to get started." />)

    expect(screen.getByRole('heading', { name: 'No projects yet' })).toBeInTheDocument()
    expect(screen.getByText('Create a project to get started.')).toBeInTheDocument()
  })
})
