import { Component } from 'react'
import { logger } from '../lib/logger'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    logger.error('ui_crash', { error: error?.message, component: info?.componentStack?.slice(0, 300) })
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center px-4">
          <div className="card p-8 max-w-md w-full text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#FF9500]/15 text-[#FF9500] flex items-center justify-center mx-auto mb-4 font-black text-xl">!</div>
            <h1 className="text-xl font-bold">Something went wrong</h1>
            <p className="text-sm text-neutral-400 mt-2">Your data is safe. Try reloading the app.</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-6 bg-[#FF9500] hover:bg-[#ff7a00] text-black font-bold text-sm rounded-xl px-5 py-2.5"
            >
              Reload Attendex
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
