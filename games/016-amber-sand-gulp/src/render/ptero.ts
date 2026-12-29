import { layer } from './art'

// The drawing grid is a 3x detail view of the reference, starting at (84, 945).
// Keep the intake fixed even when the neck stretches or the jaw opens wider.
const intakeX = (356 - 84) * 3
const intakeY = (1121 - 945) * 3
const unit = 1 / (3 * 1.89)

type Context = CanvasRenderingContext2D
type Ink = string | CanvasGradient
type Stop = [number, string]
type Paint = () => void

// Build the vector parts once per canvas. Gradients stay in the same local
// coordinates as their paths, including when the caller changes resolution.
function createParts(ctx: Context) {
  function ramp(g: CanvasGradient, stops: Stop[]) {
    for (const [at, color] of stops) g.addColorStop(at, color)
    return g
  }
  function linear(x: number, y: number, u: number, v: number, ...stops: Stop[]) {
    return ramp(ctx.createLinearGradient(x, y, u, v), stops)
  }
  function radial(x: number, y: number, r: number, ...stops: Stop[]) {
    return ramp(ctx.createRadialGradient(x, y, 0, x, y, r), stops)
  }
  function fill(d: string | Path2D, ...inks: Ink[]): Paint {
    const path = typeof d === 'string' ? new Path2D(d) : d
    return () => {
      for (const ink of inks) {
        ctx.fillStyle = ink
        ctx.fill(path)
      }
    }
  }
  function group(...parts: Paint[]): Paint {
    return () => {
      for (const draw of parts) draw()
    }
  }
  function inside(path: Path2D, ...parts: Paint[]): Paint {
    const paint = group(...parts)
    return () => {
      ctx.save()
      ctx.clip(path)
      paint()
      ctx.restore()
    }
  }
  function oval(x: number, y: number, w: number, h: number, ink: Ink, tilt = 0) {
    const p = new Path2D()
    p.ellipse(x, y, w, h, tilt, 0, Math.PI * 2)
    return fill(p, ink)
  }
  // Elliptical falloffs for contact shadows, bounced light and soft highlights.
  const disc = new Path2D()
  disc.arc(0, 0, 1, 0, Math.PI * 2)
  function soft(x: number, y: number, w: number, h: number, tilt: number, ...stops: Stop[]): Paint {
    const draw = fill(disc, radial(0, 0, 1, ...stops))
    const sin = Math.sin(tilt),
      cos = Math.cos(tilt)
    return () => {
      ctx.save()
      ctx.transform(w * cos, w * sin, -h * sin, h * cos, x, y)
      draw()
      ctx.restore()
    }
  }
  function light(x: number, y: number, w: number, h: number, tilt = 0, color = '#fff5ff') {
    return soft(x, y, w, h, tilt, [0, color], [1, color.slice(0, 7) + '00'])
  }

  const shadow = group(
    soft(653, 880, 284, 88, -0.18, [0, '#532337b0'], [0.71, '#592b286a'], [1, '#7c422400']),
    soft(496, 943, 267, 57, 0.015, [0, '#33142bf5'], [0.64, '#421825bc'], [1, '#92431b00']),
    soft(337, 920, 137, 27, 0.19, [0, '#491a17e8'], [0.69, '#693018aa'], [1, '#85380700']),
    soft(699, 915, 103, 36, 0.1, [0, '#301127e6'], [0.54, '#3e1526be'], [1, '#69212100']),
    soft(512, 986, 192, 31, 0.1, [0, '#401626c9'], [0.58, '#51222989'], [1, '#6a2f1b00']),
    light(549, 1011, 61, 11, -0.06, '#34112aeb'),
  )

  const tailSkin = new Path2D(
    'M421 715 C370 714 343 765 310 794 Q273 829 187 803 C166 796 151 787 144 801 C133 817 168 860 219 898 C264 931 324 946 410 944 Z',
  )
  const tail = group(
    fill(
      'M196 817 Q218 778 248 821 L255 810 Q256 775 292 798 L309 796 Q284 737 338 746 Q339 698 373 721 L408 844 L206 842Z',
      linear(297, 754, 343, 817, [0, '#b181ec'], [0.29, '#9463c9'], [0.58, '#70429f'], [1, '#42206d']),
      radial(295, 816, 46, [0, '#421465b3'], [1, '#47156800']),
    ),
    fill(
      tailSkin,
      linear(
        232,
        807,
        209,
        897,
        [0, '#c693ff'],
        [0.17, '#ab7ae8'],
        [0.55, '#9261c6'],
        [0.87, '#67368e'],
        [1, '#431f5c'],
      ),
      linear(264, 834, 352, 881, [0, '#43197300'], [0.56, '#4914775c'], [1, '#321348eb']),
    ),
    inside(
      tailSkin,
      fill(
        'M151 825 Q239 914 351 901 L401 952 L165 945Z',
        linear(278, 888, 271, 937, [0, '#e5b6da'], [0.5, '#bc82aa'], [1, '#703556']),
      ),
      light(189, 825, 57, 14, 0.49, '#faebff94'),
      light(326, 857, 84, 34, -1.11, '#3f176985'),
      oval(264, 830, 15, 7, '#6634ab70', -0.44),
      oval(291, 812, 7, 4, '#6836b961', -0.48),
    ),
  )

  const backLeg = group(
    fill(
      'M628 752 C689 737 726 781 733 824 Q741 811 756 801 C780 782 852 790 825 847 C812 879 788 917 765 934 Q738 949 704 928 C663 907 644 926 611 892Z',
      radial(769, 879, 113, [0, '#8d538f'], [0.48, '#5c378b'], [0.79, '#371868'], [1, '#261050']),
      linear(716, 868, 679, 853, [0, '#38146a00'], [0.54, '#3212609c'], [1, '#32105b00']),
    ),
    oval(775, 886, 18, 48, '#986282', 0.46),
    light(756, 848, 32, 7, -1.08, '#b485f874'),
    claw(769, 809, 16, 16, true),
    claw(800, 797, 16, 18, true),
    claw(826, 813, 12, 15, true),
  )

  const farHand = fill(
    'M634 637 C658 638 736 659 722 735 Q717 750 704 721 Q694 737 680 706 Q660 720 636 695Z',
    linear(684, 681, 662, 721, [0, '#291139'], [0.45, '#4e2783'], [0.75, '#391a57'], [1, '#230f42']),
  )

  const trunk = new Path2D(
    'M432 538 C473 628 319 738 301 844 C287 928 371 970 496 965 C638 973 707 896 687 760 C681 715 670 661 640 609 L538 538Z',
  )
  const body = group(
    fill(
      trunk,
      radial(
        423,
        765,
        216,
        [0, '#bd8dff'],
        [0.37, '#9360d9'],
        [0.74, '#6439a5'],
        [0.92, '#4f2781'],
        [1, '#371659'],
      ),
    ),
    inside(
      trunk,
      fill(
        'M531 586 C582 700 491 762 486 894 Q505 951 568 978 L753 929 L703 606Z',
        radial(
          562,
          739,
          213,
          [0, '#f0cfff'],
          [0.46, '#ca9ecf'],
          [0.78, '#a56f95'],
          [0.94, '#754563'],
          [1, '#4b2549'],
        ),
      ),
      fill(
        'M526 718 Q637 783 686 697 Q649 791 526 718Z M497 810 Q618 888 690 802 Q621 897 497 810Z',
        linear(565, 729, 666, 834, [0, '#6c3d8266'], [0.4, '#a5638352'], [1, '#84456241']),
      ),
      light(577, 762, 90, 57, 0.38, '#ffe6ff6b'),
      soft(570, 621, 269, 118, 0.45, [0, '#250d4bf5'], [0.58, '#321555a8'], [1, '#3c076700']),
      light(388, 689, 128, 30, -1.02, '#431d79c9'),
      light(486, 786, 134, 77, 0.51, '#491b7cd1'),
      light(405, 899, 153, 96, 0.3, '#2b0e52df'),
    ),
  )

  // The wing has a thin translucent-looking membrane and raised tubular ribs.
  const wing = group(
    fill(
      'M63 684 C124 592 188 552 260 536 Q312 620 352 632 L472 686 L495 744 Q431 789 365 729 C322 690 266 687 216 725 Q207 733 199 721 C178 659 113 662 69 688Z',
      radial(233, 724, 172, [0, '#dea5d0'], [0.6, '#bc86b8'], [0.9, '#87548e'], [1, '#533070']),
      linear(199, 630, 243, 646, [0, '#52267700'], [0.51, '#48216dbf'], [1, '#3f166300']),
      linear(348, 661, 380, 620, [0, '#5d1d7f00'], [1, '#422062bc']),
    ),
    fill(
      'M247 535 C290 533 319 581 353 609 Q308 596 277 571 C243 605 221 673 216 722 Q207 735 201 720 Q202 636 247 535Z',
      linear(213, 612, 244, 624, [0, '#462485'], [0.24, '#9363db'], [0.57, '#6339ab'], [1, '#3b1b73']),
    ),
    fill(
      'M59 682 Q122 548 249 514 Q231 478 250 482 C287 488 297 517 306 537 C348 606 365 604 426 613 Q518 625 465 724 Q444 682 345 650 C309 642 301 590 271 563 Q264 555 248 558 Q148 579 70 687 Q54 695 59 682Z',
      linear(
        138,
        560,
        176,
        602,
        [0, '#e5bdff'],
        [0.16, '#ac7ffc'],
        [0.47, '#7c50d7'],
        [0.82, '#4b288c'],
        [1, '#351a6a'],
      ),
      radial(259, 488, 90, [0, '#c79bff'], [0.56, '#7449ca'], [1, '#5333aa00']),
      radial(385, 597, 91, [0, '#bd96fa'], [0.38, '#895ad4'], [0.74, '#5e35a6'], [1, '#51318b00']),
    ),
    light(191, 545, 54, 10, -0.47, '#fff9ff98'),
    light(115, 616, 54, 7, -0.82, '#e6deff5e'),
    light(256, 492, 18, 6, 0.35, '#fff8ffa8'),
    light(234, 609, 50, 6, -1.17, '#d4a0ff7a'),
    light(373, 618, 57, 14, 0.25, '#d9a5ff6b'),
  )

  const hand = group(
    light(545, 775, 104, 36, 0.34, '#2e0b54b3'),
    fill(
      'M441 681 C444 735 460 775 492 780 Q512 784 535 779 Q557 785 567 805 Q581 817 581 784 Q607 823 601 772 Q631 791 601 748 Q574 715 529 724 C522 690 508 652 476 649 Q449 645 441 681Z',
      linear(
        471,
        780,
        494,
        659,
        [0, '#3b1b74'],
        [0.21, '#7547b3'],
        [0.48, '#9262dc'],
        [0.75, '#996ce890'],
        [1, '#996ce800'],
      ),
      radial(548, 742, 75, [0, '#b68cf0'], [0.52, '#8855cd'], [0.88, '#522f9130'], [1, '#4d2c9600']),
      linear(524, 748, 524, 806, [0, '#44248300'], [0.64, '#50228155'], [1, '#331666e0']),
    ),
    light(478, 696, 25, 53, -0.26, '#f1d7ff9c'),
    light(520, 742, 45, 13, 0.08, '#efdeffb1'),
    light(564, 761, 16, 26, -0.36, '#ffe5ff6f'),
    light(582, 782, 5, 21, -0.22, '#3515689c'),
  )

  function claw(x: number, y: number, w: number, h: number, shaded = false) {
    const nail = fill(
      'M-1 .19 C-1 -.29 .06 -1.47 .55 -.93 Q1.02 -.36 .97 .36 C.89 1.25 -1 1.24 -1 .19Z',
      shaded
        ? radial(-0.25, 0.3, 1.34, [0, '#bd9681'], [0.68, '#896374'], [1, '#5b3754'])
        : radial(
            -0.55,
            -0.56,
            1.8,
            [0, '#fffff7'],
            [0.35, '#fff7dc'],
            [0.7, '#e2c5af'],
            [0.91, '#b88d87'],
            [1, '#8e6076'],
          ),
    )
    const shade = light(x, y + h * 0.72, w * 1.52, h * 1.1, -0.3, '#3b1458d9')
    return () => {
      shade()
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(w, h)
      nail()
      ctx.restore()
    }
  }

  const leg = group(
    fill(
      'M323 877 C359 762 476 789 524 888 Q559 853 591 868 Q610 891 591 959 C579 1010 557 1032 522 1021 Q492 1010 458 980 C365 985 307 928 323 877Z',
      radial(
        414,
        841,
        153,
        [0, '#c398ff'],
        [0.39, '#a475e8'],
        [0.69, '#854fba'],
        [0.87, '#5f328c'],
        [1, '#4d235d'],
      ),
      radial(448, 788, 76, [0, '#6336959d'], [0.67, '#6432a12c'], [1, '#63348800']),
    ),
    fill(
      'M420 951 Q475 924 493 906 Q543 853 588 870 C607 887 599 968 569 1006 Q549 1034 512 1017 Q471 996 420 951Z',
      linear(459, 941, 545, 970, [0, '#b078fa00'], [0.4, '#a672e9'], [0.68, '#7545ac'], [1, '#633684']),
      linear(530, 918, 585, 1002, [0, '#50156b00'], [0.76, '#3d135957'], [1, '#2c0d57b3']),
    ),
    oval(
      555,
      967,
      24,
      46,
      linear(535, 950, 573, 989, [0, '#b879ab'], [0.63, '#a36692'], [1, '#844f78']),
      0.31,
    ),
    light(424, 850, 48, 28, 0.35, '#f9dfff8e'),
    light(433, 849, 15, 6, 0.91, '#fff7ffb0'),
    oval(453, 848, 14, 9, '#8042b54a', 0.39),
    oval(453, 868, 7, 5, '#8349c34d', -0.3),
    light(493, 947, 58, 19, -1.37, '#deb1ff65'),
    claw(507, 913, 16, 19),
    claw(542, 879, 19, 22),
    claw(585, 873, 15, 17),
  )

  // The back edge of the jaw curves behind the intake. Its dark interior
  // continues under both lips, so the mouth can stretch without opening gaps.
  const opening = new Path2D(
    'M430 370 L750 122 L883 154 C779 183 843 293 750 295 C715 300 788 436 841 524 C900 636 920 694 858 716 Q700 731 500 585Z',
  )
  const mouth = group(
    fill(
      opening,
      radial(507, 439, 376, [0, '#150b26'], [0.42, '#370e24'], [0.79, '#6e2639'], [1, '#a04457']),
      radial(610, 566, 190, [0, '#d25063'], [0.68, '#a52b425a'], [1, '#54123700']),
    ),
    fill(
      'M884 154 C777 181 850 299 750 299 C717 302 803 448 850 527 C888 598 919 685 878 704 Q850 718 811 699 C898 700 895 665 825 533 Q748 423 722 331 Q709 282 747 278 C799 275 768 165 884 154Z',
      linear(
        791,
        198,
        868,
        665,
        [0, '#421b51'],
        [0.27, '#804b8f'],
        [0.55, '#573262'],
        [0.91, '#7e538f'],
        [1, '#ae89c1'],
      ),
      radial(757, 289, 92, [0, '#ae87cc'], [0.42, '#7b4ba6'], [1, '#51317700']),
    ),
    light(758, 235, 95, 39, -0.99, '#3a101f95'),
    light(610, 340, 159, 49, -0.73, '#2a0d2ab4'),
  )

  const tongue = group(
    fill(
      'M516 534 C534 472 580 455 623 460 C712 428 756 484 813 595 Q856 670 814 691 C727 684 562 600 516 534Z',
      radial(
        652,
        563,
        170,
        [0, '#ffaba2'],
        [0.33, '#ee7482'],
        [0.62, '#ce4c65'],
        [0.91, '#952a4c'],
        [1, '#781f40'],
      ),
      linear(665, 526, 609, 609, [0, '#741d3c00'], [0.66, '#7820467d'], [1, '#3d103b']),
    ),
    light(654, 498, 50, 15, 0.99, '#98223e87'),
    light(604, 523, 55, 32, 0.64, '#ffcbc6c9'),
    light(601, 521, 21, 10, 0.7, '#fff0ddbf'),
    oval(624, 539, 4, 3, '#fff2edab'),
    light(718, 500, 39, 12, 0.69, '#ffbeb680'),
  )

  const lowerJaw = group(
    fill(
      'M465 388 C522 510 689 670 831 686 Q882 697 891 659 C915 748 824 764 729 724 Q623 676 523 608 Q401 520 465 388Z',
      linear(
        709,
        599,
        637,
        694,
        [0, '#795391'],
        [0.14, '#eedbff'],
        [0.28, '#d7b9ed'],
        [0.55, '#b88dc7'],
        [0.8, '#8f648f'],
        [1, '#61406e'],
      ),
      radial(472, 408, 161, [0, '#321145'], [0.27, '#754687'], [0.5, '#bb92ce'], [1, '#b989cb00']),
      radial(839, 689, 130, [0, '#ecdafa'], [0.48, '#c39bcb'], [0.84, '#86538136'], [1, '#9b608d00']),
    ),
    light(592, 550, 123, 11, 0.82, '#fff4ff87'),
    light(728, 655, 92, 11, 0.51, '#fffaff94'),
    light(844, 698, 44, 11, -0.04, '#fff4ffad'),
  )

  const skull = new Path2D(
    'M510 117 C551 70 590 97 635 151 C667 132 684 57 761 60 C830 61 865 108 884 142 Q894 158 869 159 C716 175 694 321 572 383 Q523 410 473 405 C424 446 474 572 539 618 C400 565 322 507 303 370 C296 304 250 280 179 257 C141 246 148 210 195 190 Q257 160 355 167 C423 170 411 121 510 117Z',
  )
  const head = group(
    fill(
      skull,
      radial(
        445,
        237,
        385,
        [0, '#dbafff'],
        [0.34, '#b183f4'],
        [0.6, '#9766dc'],
        [0.74, '#7649b6'],
        [0.91, '#542e89'],
        [1, '#381966'],
      ),
      radial(733, 122, 255, [0, '#dbb3ff'], [0.46, '#b389f6'], [0.78, '#9566e5'], [1, '#9268de00']),
    ),
    inside(
      skull,
      light(226, 180, 206, 111, -0.23, '#dfc3ff97'),
      soft(193, 308, 169, 78, 0.57, [0, '#471659'], [0.54, '#5f2b8bbd'], [1, '#5c2c9600']),
      light(337, 233, 113, 33, -1.04, '#8f5cccb2'),
      light(379, 192, 94, 14, -0.77, '#e9c2ff69'),
      oval(237, 182, 21, 8, '#7147b757', -0.69),
      oval(288, 178, 26, 13, '#7746bb67', -0.49),
      oval(341, 177, 28, 11, '#6333b475', -0.57),
      oval(258, 209, 5, 3, '#6032a55d', -0.43),
      oval(305, 202, 4, 6, '#6137ad5c'),
      light(213, 207, 47, 12, -0.25, '#f1c3ff62'),
      light(301, 344, 119, 17, 1.26, '#6030978a'),
      oval(330, 399, 10, 20, '#6034aa78', -0.3),
      oval(332, 432, 6, 12, '#6537b36a', -0.27),
      oval(358, 461, 7, 17, '#56279b62', -0.37),
      light(379, 462, 81, 156, -0.37, '#e0a9fa29'),
      light(472, 488, 69, 128, -0.22, '#2e074cbb'),
      light(516, 568, 109, 48, 0.75, '#39175f82'),

      // Far brow, nasal bridge and the rolled edge of the upper bill.
      light(602, 144, 64, 37, 0.68, '#35135da8'),
      light(550, 108, 33, 24, -0.53, '#ebbfff9e'),
      light(856, 162, 92, 26, -0.15, '#411a78cd'),
      light(789, 178, 110, 25, -0.45, '#401473ba'),
      light(738, 214, 85, 22, -0.7, '#55228f9e'),
      light(656, 311, 120, 18, -0.87, '#4f1379bf'),
      light(611, 363, 73, 16, -0.75, '#4f137986'),
      light(559, 396, 96, 18, -0.4, '#401465c2'),
      light(784, 76, 81, 18, 0.25, '#f4cbff5c'),
      light(736, 121, 71, 45, -0.24, '#f6d9ffbf'),
      light(721, 116, 31, 18, -0.26, '#fff2ffab'),
      light(552, 215, 47, 31, 0.61, '#ebd4ffac'),
      oval(600, 219, 9, 20, '#7347c36c', 0.68),
      oval(637, 184, 6, 11, '#9062da5c', 0.62),
    ),
    light(733, 124, 31, 14, -0.1, '#fce1ff'),
    light(728, 119, 23, 12, -0.12, '#482173'),
    oval(
      731,
      120,
      15,
      7,
      radial(728, 116, 16, [0, '#33145c'], [0.57, '#4b217b'], [1, '#7744b2a1']),
      -0.12,
    ),
    light(730, 131, 18, 3, -0.16, '#ffe6ff95'),

    // Main orbital ridge wraps around the white of the eye.
    light(432, 264, 105, 116, 0.27, '#5c2eacb5'),
    light(391, 203, 79, 17, -0.87, '#f9e3ff9e'),
    light(403, 191, 28, 9, -0.57, '#ffe9ffaf'),
    light(443, 162, 53, 6, -0.14, '#f9d7ff75'),
    light(416, 366, 56, 28, -0.39, '#ffcfff5c'),
  )

  const farEye = group(
    fill(
      'M581 127 Q601 118 635 151 Q612 181 603 174 Q565 144 581 127Z',
      linear(589, 126, 599, 168, [0, '#5d3d85'], [0.15, '#fffdf8'], [0.78, '#fdf7ff'], [1, '#9674bc']),
    ),
    fill('M584 146 Q598 129 633 154 Q613 179 603 174 Q592 168 584 146Z', '#221633'),
    oval(602, 158, 9, 6, '#fffdf9', 0.52),
  )
  const eye = group(
    soft(
      453,
      280,
      90,
      97,
      -0.32,
      [0, '#1e0b3e'],
      [0.65, '#2b0c4b'],
      [0.78, '#36135bc4'],
      [1, '#45146c00'],
    ),
    fill(
      'M428 361 C371 332 377 222 446 216 C505 208 557 283 525 320 Q513 330 481 337 Q452 345 428 361Z',
      radial(
        431,
        271,
        90,
        [0, '#fffefa'],
        [0.59, '#fffdf7'],
        [0.8, '#f0e8ee'],
        [0.94, '#d2bfdd'],
        [1, '#9777bb'],
      ),
    ),
    oval(
      486,
      281,
      45,
      57,
      linear(
        468,
        233,
        506,
        334,
        [0, '#160d24'],
        [0.33, '#251537'],
        [0.66, '#542787'],
        [0.91, '#bd5be8'],
        [1, '#69279e'],
      ),
      -0.53,
    ),
    oval(
      488,
      279,
      33,
      42,
      radial(500, 301, 60, [0, '#232948'], [0.56, '#101021'], [0.9, '#100b18'], [1, '#312442']),
      -0.51,
    ),
    light(461, 265, 22, 22, 0, '#e5f1ff7a'),
    oval(461, 264, 12, 12, '#fffffe'),
    oval(489, 323, 4, 3, '#ffdafa9c'),
    light(500, 322, 14, 6, -0.44, '#ffb3fa9e'),
  )
  const cheek = group(
    light(458, 364, 96, 29, -0.38, '#bb8af4f5'),
    light(459, 355, 74, 17, -0.37, '#efd5ffb8'),
    light(405, 372, 21, 10, -0.63, '#fff1ffb8'),
    light(534, 339, 65, 28, -0.45, '#f0d1ff61'),
    light(469, 406, 43, 12, -0.59, '#3210549e'),
  )
  const closedEye = group(
    light(454, 266, 72, 62, -0.45, '#cca0ff'),
    fill(
      'M399 321 C412 257 489 234 520 284 C483 258 425 281 399 321Z M582 148 Q612 132 631 161 Q610 142 582 148Z',
      '#331451',
    ),
  )

  // Slide the lids over the irises so the pupils and catchlights stay round.
  const lid = 'M363 385 C408 243 485 227 550 307 L550 530 L363 530Z'
  const upper = new Path2D(lid)
  const lower = new Path2D(lid)
  lower.rect(340, 60, 230, 500)
  const farLid = new Path2D('M552 157 Q604 127 657 166 L657 230 L552 230Z')
  function eyes(open: number) {
    if (open === 1) {
      eye()
      farEye()
    } else if (open < 0.11) {
      closedEye()
    } else {
      ctx.save()
      ctx.translate(0, -87 * open)
      ctx.clip(upper)
      ctx.translate(0, 180 * open)
      ctx.clip(lower, 'evenodd')
      ctx.translate(0, -93 * open)
      eye()
      ctx.restore()
      ctx.save()
      ctx.translate(0, 23 - 51 * open)
      ctx.clip(farLid)
      ctx.translate(0, 51 * open - 23)
      farEye()
      ctx.restore()
    }
  }
  return {
    shadow,
    tail,
    backLeg,
    farHand,
    body,
    wing,
    leg,
    hand,
    mouth,
    tongue,
    lowerJaw,
    head,
    eyes,
    cheek,
  }
}

// Bake each rigid piece at 2.835 pixels per world unit. Keep the
// skeleton, eyelids, tongue, wings and swallow transforms live.
function prepare(ctx: Context) {
  const scratch = layer(500, 550)
  const source = createParts(scratch)
  const result = createParts(ctx)
  function bake(paint: Paint, x: number, y: number, w: number, h: number) {
    scratch.save()
    scratch.clearRect(0, 0, 500, 550)
    scratch.scale(0.5, 0.5)
    paint()
    scratch.restore()
    const part = layer(w / 2, h / 2)
    part.drawImage(scratch.canvas, -x / 2, -y / 2)
    return () => ctx.drawImage(part.canvas, x, y, w, h)
  }
  result.shadow = bake(source.shadow, 160, 740, 820, 320)
  result.tail = bake(source.tail, 100, 656, 370, 324)
  result.backLeg = bake(source.backLeg, 572, 700, 316, 300)
  result.body = bake(source.body, 234, 492, 540, 530)
  result.wing = bake(source.wing, 18, 440, 540, 410)
  result.hand = bake(source.hand, 384, 612, 306, 276)
  result.leg = bake(source.leg, 266, 748, 416, 344)
  result.mouth = bake(source.mouth, 380, 80, 590, 700)
  result.tongue = bake(source.tongue, 450, 390, 460, 360)
  result.lowerJaw = bake(source.lowerJaw, 350, 340, 610, 452)
  result.head = bake(source.head, 106, 12, 840, 680)
  const awake = bake(() => source.eyes(1), 320, 70, 400, 360)
  const blinking = result.eyes
  result.eyes = (open) => (open === 1 ? awake() : blinking(open))
  return result
}

const partsByContext = new WeakMap<Context, ReturnType<typeof createParts>>()

export function drawPtero(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  gulp: number,
  won: boolean,
): void {
  let p = partsByContext.get(ctx)
  if (!p) {
    p = prepare(ctx)
    partsByContext.set(ctx, p)
  }
  const swallow = Math.max(0, Math.min(1, gulp))
  const breath = Math.sin(time * 2.65)
  const beat = won ? Math.sin(time * 18) : 0
  const blink = Math.min(1, Math.max(0, (Math.abs(((time + 0.87) % 3.83) - 3.13) - 0.017) / 0.079))
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(unit, unit)
  ctx.translate(-intakeX, -intakeY)
  p.shadow()
  ctx.save()
  ctx.translate(353, 881)
  ctx.rotate(0.028 * Math.sin(time * 2.65 - 0.8) + beat * 0.09)
  ctx.translate(-353, -881)
  p.tail()
  ctx.restore()
  p.backLeg()

  ctx.save()
  ctx.translate(477, 951)
  ctx.scale(1 + 0.016 * breath + 0.085 * swallow, 1 + 0.018 * breath - 0.02 * swallow)
  ctx.translate(-477, -951)
  p.farHand()
  ctx.save()
  ctx.translate(422, 643)
  ctx.rotate(won ? 0.18 + beat * 0.47 : 0.027 * Math.sin(time * 2.65 - 0.5) - 0.05 * swallow)
  ctx.scale(1 - 0.083 * swallow, 1)
  ctx.translate(-422, -643)
  p.wing()
  ctx.restore()
  p.body()
  p.hand()
  ctx.restore()
  p.leg()

  ctx.save()
  ctx.translate(intakeX, intakeY)
  ctx.scale(1 + 0.026 * swallow, 0.994 + 0.009 * breath - 0.051 * swallow + 0.006 * beat)
  ctx.translate(-intakeX, -intakeY)
  p.mouth()
  ctx.save()
  ctx.translate(-28 * swallow, 4 * breath - 14 * swallow)
  p.tongue()
  ctx.restore()
  p.lowerJaw()
  p.head()
  p.eyes(swallow > 0 ? 1 : blink)
  p.cheek()
  ctx.restore()
  ctx.restore()
}
