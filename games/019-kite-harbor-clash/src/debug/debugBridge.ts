import type { SaveDebug } from '../../../../shared/save-sdk'
import type { Progress } from '../progress'
import type { HapticEvent } from '../audio/haptics'
import type { CoreState, InteractiveTarget } from '../core/types'
import type { AudioLogEntry } from '../audio/synth'

type DebugState = CoreState & {
  paused: boolean
  tutorial: boolean
  mapOpen: boolean
  helpOpen: boolean
  returnStage: number | null
  muted: boolean
}

export interface GameDebugBridge {
  save: SaveDebug<Progress>
  version: string
  getState: () => Readonly<DebugState>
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
