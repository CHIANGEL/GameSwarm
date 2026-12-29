import type { HapticEvent } from '../audio/haptics'
import type { CoreState, InteractiveTarget } from '../core/types'
import type { saveDebug } from '../progress'

export interface AudioLogEntry {
  timeMs: number
  sound: string
  freqHz: number
  pitch: number
  voices: number
  layers: number
  combo: number
  gain: number
  muted: boolean
}

export interface GameDebugBridge {
  save: ReturnType<typeof saveDebug>
  version: string
  getState: () => Readonly<CoreState>
  getInteractiveTargets: () => InteractiveTarget[]
  loadLevel: (level: number) => void
  resetLevel: () => void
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
