import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import App from '../App'
import AuthScreen from '../components/AuthScreen'
import { enableDemoMode, resetDemo } from '../lib/store'

describe('App integration (demo mode)', () => {
  it('shows dashboard, marks attendance and uses debounced search + delete confirmation', async () => {
    resetDemo()
    render(<App />)
    expect(await screen.findByText('Overall Attendance')).toBeInTheDocument()
    expect(await screen.findByText(/You can miss/i)).toBeInTheDocument()
    expect(screen.getByText(/Leave planner/i)).toBeInTheDocument()
    expect(screen.getByText(/Attendance history/i)).toBeInTheDocument()
    expect(screen.getByText(/Up next|No more classes today/i)).toBeInTheDocument()

    // Quick mark uses batched upsert + optimistic UI
    fireEvent.click(screen.getByRole('button', { name: /Save attendance/i }))
    await waitFor(() => expect(screen.getByText(/Marked 5 subjects as present/i)).toBeInTheDocument())

    // Navigate to Subjects and exercise debounced search + delete confirmation dialog
    fireEvent.click(screen.getAllByRole('button', { name: 'Subjects' })[0])
    const search = await screen.findByLabelText('Search subjects')
    fireEvent.change(search, { target: { value: 'Database' } })
    await waitFor(() => expect(screen.queryByText('Data Structures')).not.toBeInTheDocument())
    expect(screen.getByText('Database Systems')).toBeInTheDocument()

    fireEvent.click(screen.getByLabelText('Delete Database Systems'))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('restores the demo session across reloads', async () => {
    enableDemoMode()
    render(<App />)
    expect(await screen.findByText('Overall Attendance')).toBeInTheDocument()
  })

  it('validates sign-in input and offers demo mode on AuthScreen', () => {
    const onAuthenticated = vi.fn()
    render(<AuthScreen onAuthenticated={onAuthenticated} />)
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'not-an-email' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Sign in' })[1])
    expect(screen.getByRole('alert')).toHaveTextContent('valid email address')
    fireEvent.click(screen.getByRole('button', { name: /Explore demo mode/i }))
    expect(onAuthenticated).toHaveBeenCalledWith(expect.objectContaining({ id: 'demo' }))
  })
})
