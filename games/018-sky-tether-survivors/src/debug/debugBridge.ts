import type { InteractiveTarget } from '../core/types'
import type { HapticEvent } from '../audio/haptics'
import type { ProceduralAudio } from '../audio/synth'

interface GameDebugBridge {
  save: ReturnType<typeof import('../profile').saveBridge>
  version: string
  getState(): Record<string, unknown>
  getInteractiveTargets(): InteractiveTarget[]
  loadLevel(stage: number, seed?: number): void
  resetLevel(): void
  getAudioLog(): ReturnType<ProceduralAudio['getLog']>
  getHapticsLog(): HapticEvent[]
  getTelemetry(): Record<string, unknown>
  setTimeScale(speed: number): void
}
declare global {
  interface Window {
    __GAME_DEBUG__?: GameDebugBridge
  }
}
export function attachDebugBridge(bridge: GameDebugBridge) {
  window.__GAME_DEBUG__ = bridge
}
