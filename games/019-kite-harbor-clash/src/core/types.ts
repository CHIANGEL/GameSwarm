import type { GameSimulation } from './simulation'

export type CoreState = ReturnType<GameSimulation['getState']>

export interface InteractiveTarget {
  id: string
  label: string
  /** CSS pixel coordinates relative to the viewport. */
  x: number
  y: number
  radius: number
}
