// Each row is a five-flight climb. The last flight pays double victory coins.
// Digits order the enemy wings (ring, jaws, cross, spiral, shoal) and the elite escorts.
const routes = [
  ['00', '01', '102', '120', '04'],
  ['201', '1021', '2301', '3210', '0412'],
  ['1120', '2110', '1230', '2321', '1401'],
  ['3110', '1123', '2331', '1312', '2413'],
  ['2210', '3012', '2123', '2332', '0413'],
  ['3130', '3211', '1322', '3123', '3421'],
  ['3320', '3312', '2310', '3213', '0423'],
  ['3211', '3220', '1323', '3231', '3412'],
]
const seconds = [
  [18, 26, 40, 48, 38],
  [49, 52, 56, 60, 50],
  [55, 58, 60, 65, 52],
  [59, 63, 67, 71, 62],
  [65, 68, 72, 76, 62],
  [70, 75, 80, 85, 70],
  [79, 83, 87, 92, 74],
  [85, 90, 96, 102, 88],
]
const escorts = ['00', '010', '101', '1120', '212', '2213', '323', '3123']
export const MAX_STAGE = routes.length * 5
export const themeFor = (n: number) => (n ? Math.floor((n - 1) / 10) : 0)
export function flightPlan(n: number) {
  const row = n ? Math.floor((n - 1) / 5) : 3,
    slot = n ? (n - 1) % 5 : 2
  const warmup = n === 1 || n === 2
  const hard = slot === 3,
    crown = n > 0 && n % 10 === 0,
    reward = slot === 4
  const bossAt = n ? seconds[row][slot] : 60
  const pressure = warmup ? n : [4, 6, 8, 10, 12, 14, 16, 18][row] + [0, 1, 2, 4, -1][slot]
  return {
    warmup,
    hard,
    crown,
    reward,
    pressure,
    bossAt,
    evolveAt: Math.round(bossAt * 0.45),
    wings: routes[row][slot],
    elites: escorts[row],
    gateInterval: Math.max(8, 16 - pressure * 0.36),
    chainGate: hard || row >= 4,
  }
}
