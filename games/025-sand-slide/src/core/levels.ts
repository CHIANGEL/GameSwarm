import type { Board, Gate, Side } from './types.ts';
import { decode } from './geometry.ts';

// Curated pool references are seed × 10000 + trial (scripts/compose.mjs).
export const levels = [
  { waveTier: 'intro', layout: ['022 002 122 202 312', '.BBD.', '.BCD.', '.AAA.', 'EEH.I', 'G..JJ'] },
  // Lv 2 · 20228
  { waveTier: 'threshold', layout: ['032 102 332 002 222', 'AA.CE', '.A.C.', 'DBJCG', 'DBBF.', 'DBII.'] },
  // Lv 3 · 20292
  { waveTier: 'peaked', layout: ['132 232 332 202 032', 'CC.GG', '.BAJJ', 'BBB.D', '.EELD', 'F.E.D'] },
  // Lv 4 · 10970
  { waveTier: 'threshold', layout: ['012 102 312 132 222', 'FE.BB', 'EEDDJ', '.E.D.', 'H.CCC', 'AAGOO'] },
  // Lv 5 · 10316
  { waveTier: 'peaked', layout: ['032 302 122 332 212', '.AAJG', 'CIBJD', 'CBBHD', 'COB.E', 'NN.EE'] },
  // Lv 6 · 10052
  { waveTier: 'breather', layout: ['002 122 032 212 312', '.B.MI', 'BBB.C', 'KDJCC', 'FDAAO', 'ED.HG'] },
  // Lv 7 · 20187
  { waveTier: 'peaked', layout: ['322 132 002 232 202', 'AAAJ.', 'EECBI', 'ELDBB', 'HDDD.', '.G..F'] },
  // Lv 8 · 10452
  { waveTier: 'threshold', layout: ['232 032 322 132 202', 'FCC.H', 'OBJLI', 'BBBEE', 'AAAED', '..G.D'] },
  // Lv 9 · 21041
  { waveTier: 'breather', layout: ['302 102 222 332 032', 'FDDD.', 'B.DJJ', 'BCC..', 'BEGA.', 'IEAAH'] },
  // Lv 10 · 10446
  { waveTier: 'peaked', layout: ['302 022 332 212 112', 'HAAB.', '.ABBF', 'JDDDF', 'IOD..', 'CCCGE'] },
  // Lv 11 · 10543
  { waveTier: 'threshold', layout: ['112 012 322 202 232', 'OG.IJ', 'AAMEF', '.LEEE', 'C.DDD', 'CCB.H'] },
  // Lv 12 · 20499
  { waveTier: 'peaked', layout: ['012 212 132 322 102', 'BBB.F', 'EEEH.', 'C...I', 'DD.AG', 'LDAAA'] },
  // Lv 13 · 21157
  { waveTier: 'breather', layout: ['332 102 132 202 022', '.IM.J', '.CEEH', 'A.EFD', 'ABBBD', '..B.D'] },
  // Lv 14 · 20073
  { waveTier: 'peaked', layout: ['202 102 002 312 232', 'EKBBB', 'E..BM', 'EII.F', 'AAJCD', 'AH.CG'] },
  // Lv 15 · 30240
  {
    waveTier: 'threshold',
    layout: ['312 232 002 042 132', 'NLH.D', 'NEEDD', 'MEBBB', 'MACBI', 'K.C.F', '..CGG'],
  },
  // Lv 16 · 30485
  {
    waveTier: 'breather',
    layout: ['102 202 242 332 002', 'M.EFN', '.EEC.', 'D.ICO', 'LJJCB', 'AAA.B', 'GAHHB'],
  },
  // Lv 17 · 30570
  {
    waveTier: 'peaked',
    layout: ['302 332 012 102 242', '.JA.C', 'IJAAC', 'FMB.C', '.BB.D', 'GNB.D', 'O.HEK'],
  },
  // Lv 18 · 30489
  {
    waveTier: 'threshold',
    layout: ['332 232 002 302 102', 'DCCJ.', 'DC..G', 'DOMA.', '..EEE', 'IBFEK', 'HBNN.'],
  },
  // Lv 19 · 30612
  {
    waveTier: 'peaked',
    layout: ['242 002 042 132 332', 'AJG.M', 'AAG.E', 'DDCIE', 'DH.IE', 'F..B.', 'OKBBB'],
  },
  // Lv 20 · 30250
  {
    waveTier: 'threshold',
    layout: ['222 332 042 302 102', 'HL.EE', 'JAAA.', 'CNAG.', 'CBMFI', '.BKD.', '.BDDO'],
  },
  // Lv 21 · 44277
  {
    waveTier: 'breather',
    layout: ['142 102 022 232 342', 'CCOA.G', '.CAAAG', 'N.LL.H', 'FF.DDJ', '.EEED.', 'BMMSKI'],
  },
  // Lv 22 · 40872
  {
    waveTier: 'peaked',
    layout: ['312 102 242 002 042', 'AANOCC', 'LENOKC', '.E.DKS', 'JB.DD.', '.BPDGI', 'HB.F.I'],
  },
  // Lv 23 · 40636
  {
    waveTier: 'threshold',
    layout: ['002 312 132 242 042', '..EEEF', 'LLAE.F', 'OOH.CC', 'DDDMGC', '..KKI.', 'NNJBBB'],
  },
  // Lv 24 · 40245
  {
    waveTier: 'peaked',
    layout: ['032 302 342 222 142', 'B.ASMI', 'BAAAOI', 'JCCC.H', '.G.N..', 'EKK.DL', 'EE.FDD'],
  },
  // Lv 25 · 41559
  {
    waveTier: 'breather',
    layout: ['342 102 302 042 232', '.DKEEE', '.DK.EH', 'MD.BBB', 'FGGORR', '.A.CLL', 'J.CCII'],
  },
  // Lv 26 · 50249
  {
    waveTier: 'peaked',
    layout: ['302 032 132 342 242', 'CCCPEE', 'BB.GDE', 'HBN.DD', 'HFFODK', '.MIO.R', '..A.JL'],
  },
  // Lv 27 · 41026
  {
    waveTier: 'threshold',
    layout: ['042 212 142 002 322', 'QQJL..', 'OPDKHF', 'BDDD.F', 'N.AGEC', 'RAAEEC', 'R.IM.C'],
  },
  // Lv 28 · 41164
  {
    waveTier: 'peaked',
    layout: ['102 002 042 322 202', 'I.JMEF', '.B.EEF', 'KBPL.R', 'HNCTDG', '.UCDDO', 'AAA.DQ'],
  },
  // Lv 29 · 42463
  {
    waveTier: 'threshold',
    layout: ['102 302 212 042 142', 'L.AAAD', 'CJJQ.D', 'CCIKED', '.B.EEM', 'ORPPE.', 'FTHHNG'],
  },
  // Lv 30 · 50464
  {
    waveTier: 'peaked',
    layout: ['302 342 032 242 142', '.C.BBB', 'KCC.ES', 'MCUDEE', 'I.LLFN', '.JAAGP', 'RQHA.O'],
  },
] as const;

const sides: Side[] = ['left', 'top', 'right', 'bottom'];
// Letters spaced five apart represent separate pieces of the same color.
// Each gate descriptor is side, first lane (zero based), width in lanes.
export function levelBoard(level: number): Board {
  const [ports, ...grid] = levels[level - 1].layout;
  const gates: Gate[] = ports.split(' ').map((s) => ({ side: sides[+s[0]], start: +s[1], size: +s[2] }));
  return decode(grid, gates);
}
