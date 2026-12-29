import type { SaveDebug } from '../../../../shared/save-sdk'
import type { ProceduralAudio } from '../audio/synth'
import type { CanvasRenderer } from '../render/canvasRenderer'
import type { Progress } from '../progress'
import type { HapticEvent } from '../audio/haptics'
import type { CoreState, InteractiveTarget, Point } from '../core/types'

export interface AudioLogEntry {
  timeMs: number
  sound: string
  freqHz: number
  pitch: number
  voices: number
  layers: number
  durationMs: number
  combo: number
  gain: number
  muted: boolean
}

interface FeedbackState {
  paused: boolean
  muted: boolean
  hapticsEnabled: boolean
}

export interface DebugState extends CoreState, FeedbackState {
  modal: 'rules' | 'waves' | null
  guide?: string
  fastForward: boolean
  dragging: boolean
  angle: number
  // Board entities use game coordinates. These three fields use CSS pixels.
  gun: Point
  trajectory: Point[]
  controls: Record<string, Point>
  scale: number
}

export interface Telemetry extends FeedbackState {
  frameMs: { p50: number; p95: number }
  samples: number
  firstRewardSec: number | null
  dragCancels: number
  misTaps: number
  shots: number
  launches: number
  accelerations: number
}

export interface GameDebugBridge {
  version: string
  save: SaveDebug<Progress>
  getState: () => Readonly<DebugState>
  getInteractiveTargets: () => InteractiveTarget[]
  loadLevel: (level: number) => void
  resetLevel: () => void
  getAudioStats: () => ReturnType<ProceduralAudio['getStats']>
  getEffects: () => ReturnType<CanvasRenderer['getEffects']>
  getAudioLog: () => ReadonlyArray<AudioLogEntry>
  getHapticsLog: () => ReadonlyArray<HapticEvent>
  getTelemetry: () => Telemetry
}

declare global {
  interface Window {
    __GAME_DEBUG__?: GameDebugBridge
  }
}

export function attachDebugBridge(bridge: GameDebugBridge): void {
  window.__GAME_DEBUG__ = bridge
}
