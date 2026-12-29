import type { SaveDebug } from '../../../../shared/save-sdk'
import type { Progress } from '../progress'
import type { HapticEvent } from '../audio/haptics'
import type { CoreState, InteractiveTarget } from '../core/types'

export interface AudioLogEntry {
  timeMs: number
  sound: string
  freqHz?: number
  combo?: number
  gain?: number
  muted: boolean
}

export interface GameDebugBridge {
  save: SaveDebug<Progress>
  version: string
  getState: () => Readonly<CoreState>
  getInteractiveTargets: () => InteractiveTarget[]
  loadLevel: (level: number) => void
  resetLevel: () => void
  getSolutionPaths: () => Record<string, { x: number; y: number }[]>
  getAudioLog: () => ReadonlyArray<AudioLogEntry>
  getHapticsLog: () => ReadonlyArray<HapticEvent>
  getTelemetry: () => Record<string, unknown>
}

declare global {
  interface Window {
    __GAME_DEBUG__?: GameDebugBridge
  }
}

export function attachDebugBridge(bridge: GameDebugBridge): void {
  window.__GAME_DEBUG__ = bridge
}
