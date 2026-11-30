/**
 * A tiny error boundary for the two visible contributions. A crashing slot
 * entry otherwise blanks the surface with no clue, which is exactly how the
 * locale-`this` bug looked; here the message stays on screen instead.
 *
 * @module @starhub/dsh-fat-fish/client/boundary
 */

import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import style from './widget.module.css'

interface BoundaryProps {
  children: ReactNode
  /** Short label shown before the error message. */
  label: string
}

interface BoundaryState {
  message: string | undefined
}

/** Renders its children, or a readable error card when they throw. */
export class SlotBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { message: undefined }

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { message: error instanceof Error ? error.message : String(error) }
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('[starhub-fat-fish] slot entry crashed', error, info.componentStack)
  }

  render(): ReactNode {
    if (this.state.message === undefined) return this.props.children
    return <div className={style.crash}>
      <strong>{this.props.label}</strong>
      <span>{this.state.message}</span>
    </div>
  }
}
