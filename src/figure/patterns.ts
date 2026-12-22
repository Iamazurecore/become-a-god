import type { PatternDef, Pose, Vec } from './engine';

/**
 * Keyframe library. Figures face right. Ground is y = 160.
 * Standing ankles sit at y = 157; lying limbs rest at y ≈ 152–156.
 */

const STAND_HIP: Vec = [100, 79];

const stand = (x = 100, over: Partial<Pose> = {}): Pose => ({
  hip: [x, STAND_HIP[1]],
  torso: -90,
  hands: [
    [x + 3, 84],
    [x - 3, 84],
  ],
  feet: [
    [x + 3, 157],
    [x - 3, 157],
  ],
  ...over,
});

const front = (x = 110, over: Partial<Pose> = {}): Pose => ({
  hip: [x, 79],
  torso: -90,
  spread: [15, 8],
  hands: [
    [x + 19, 84],
    [x - 19, 84],
  ],
  feet: [
    [x + 9, 157],
    [x - 9, 157],
  ],
  ...over,
});

// ---- push-up family -------------------------------------------------------
const pushTop: Pose = {
  hip: [113.6, 121.2],
  torso: -21.4,
  hands: [
    [161, 157],
    [157, 157],
  ],
  feet: [
    [40, 150],
    [44, 150],
  ],
  toes: 0,
};
const pushBottom: Pose = { ...pushTop, hip: [118.8, 143.9], torso: -4.4 };

const forearmPlank: Pose = {
  hip: [117.6, 135.3],
  torso: -10.7,
  hands: [
    [190, 155],
    [186, 155],
  ],
  feet: [
    [40, 150],
    [44, 150],
  ],
};

const supine = (over: Partial<Pose> = {}): Pose => ({
  hip: [95, 150],
  torso: 0,
  head: 0,
  hands: [
    [80, 155],
    [84, 155],
  ],
  feet: [
    [17, 153],
    [19, 153],
  ],
  knees: [1, 1],
  elbows: [1, 1],
  ...over,
});

const prone = (over: Partial<Pose> = {}): Pose => ({
  hip: [95, 151],
  torso: 0,
  head: -12,
  hands: [
    [194, 155],
    [190, 155],
  ],
  feet: [
    [17, 153],
    [19, 153],
  ],
  elbows: [-1, -1],
  toes: 0,
  ...over,
});

const quadruped = (over: Partial<Pose> = {}): Pose => ({
  hip: [90, 116],
  torso: -14,
  head: 0,
  hands: [
    [140, 157],
    [137, 157],
  ],
  feet: [
    [51, 155],
    [54, 155],
  ],
  ...over,
});

const pikeTop: Pose = {
  hip: [104, 78],
  torso: 30,
  head: 8,
  hands: [
    [152, 157],
    [149, 157],
  ],
  feet: [
    [70, 150],
    [73, 150],
  ],
  toes: 0,
};

const squatBottom: Pose = {
  hip: [80, 118],
  torso: -52,
  hands: [
    [160, 92],
    [157, 92],
  ],
  feet: [
    [105, 157],
    [102, 157],
  ],
};

const lungeBottom: Pose = {
  hip: [88, 113],
  torso: -90,
  hands: [
    [97, 82],
    [93, 82],
  ],
  feet: [
    [126, 157],
    [44, 150],
  ],
  toes: 0,
};

const bridgeDown = supine({
  hip: [100, 150],
  hands: [
    [112, 155],
    [108, 155],
  ],
  feet: [
    [62, 155],
    [65, 155],
  ],
});
const bridgeUp: Pose = { ...bridgeDown, hip: [100, 118], torso: 29 };

const crunchBase = supine({
  feet: [
    [58, 155],
    [61, 155],
  ],
  hands: [
    [128, 142],
    [126, 142],
  ],
});

export const PATTERNS: Record<string, PatternDef> = {
  pushup: { frames: [pushTop, pushBottom], move: [0.9, 1.1], hold: [0.3, 0.15] },
  'pushup-slow': { frames: [pushTop, pushBottom], move: [1.0, 3.0], hold: [0.3, 0.2] },
  'pushup-pause': { frames: [pushTop, pushBottom], move: [0.9, 1.1], hold: [0.3, 1.4] },
  'pushup-explosive': {
    frames: [
      pushBottom,
      pushTop,
      {
        ...pushTop,
        hip: [114, 112],
        torso: -27,
        hands: [
          [162, 140],
          [158, 140],
        ],
      },
      pushTop,
    ],
    move: [0.7, 0.35, 0.25, 0.25],
    hold: [0.1, 0, 0.05, 0.15],
  },
  'pushup-planche': {
    frames: [
      {
        ...pushTop,
        hip: [118, 124],
        torso: -18,
        hands: [
          [140, 157],
          [137, 157],
        ],
      },
      {
        ...pushBottom,
        hip: [123, 144],
        torso: -3,
        hands: [
          [140, 157],
          [137, 157],
        ],
      },
    ],
    move: [1, 1.2],
  },
  'pushup-incline': {
    frames: [
      {
        hip: [101.6, 98.9],
        torso: -44.3,
        hands: [
          [150, 118],
          [147, 118],
        ],
        feet: [
          [45, 152],
          [48, 152],
        ],
      },
      {
        hip: [116.7, 120.9],
        torso: -24.8,
        hands: [
          [150, 118],
          [147, 118],
        ],
        feet: [
          [45, 152],
          [48, 152],
        ],
      },
    ],
    props: [{ kind: 'box', x: 128, y: 121, w: 70, h: 39 }],
  },
  'pushup-wall': {
    frames: [
      {
        hip: [122.6, 83],
        torso: -69.6,
        hands: [
          [188, 42],
          [186, 44],
        ],
        feet: [
          [95, 155],
          [98, 155],
        ],
        toes: 10,
      },
      {
        hip: [142.2, 93.5],
        torso: -53.4,
        hands: [
          [188, 42],
          [186, 44],
        ],
        feet: [
          [95, 155],
          [98, 155],
        ],
        toes: 25,
      },
    ],
    props: [{ kind: 'wall', x: 190, y: -30, w: 10, h: 190 }],
  },
  'pushup-decline': {
    frames: [
      {
        ...pushTop,
        hip: [118.7, 107.3],
        torso: -4.9,
        feet: [
          [40, 114],
          [44, 114],
        ],
        hands: [
          [165, 157],
          [162, 157],
        ],
      },
      {
        ...pushTop,
        hip: [117.4, 129.9],
        torso: 11.6,
        feet: [
          [40, 114],
          [44, 114],
        ],
        hands: [
          [165, 157],
          [162, 157],
        ],
      },
    ],
    props: [{ kind: 'box', x: 8, y: 118, w: 56, h: 42 }],
  },
  'pushup-knee': {
    frames: [
      {
        hip: [108.5, 130.2],
        torso: -33,
        hands: [
          [152, 157],
          [149, 157],
        ],
        feet: [
          [42, 132],
          [45, 132],
        ],
        knees: [-1, -1],
      },
      {
        hip: [114.6, 146.6],
        torso: -7.7,
        hands: [
          [152, 157],
          [149, 157],
        ],
        feet: [
          [42, 132],
          [45, 132],
        ],
        knees: [-1, -1],
      },
    ],
  },
  'plank-high': { frames: [pushTop], isometric: true },
  'plank-forearm': { frames: [forearmPlank], isometric: true },
  'plank-side': {
    frames: [
      {
        hip: [112, 137],
        torso: -16,
        hands: [
          [185, 155],
          [118, 128],
        ],
        feet: [
          [40, 153],
          [42, 151],
        ],
      },
    ],
    isometric: true,
  },
  'plank-reverse': { frames: [{ ...pushTop, head: -25, feet: [[40, 152], [44, 152]], toes: -40 }], isometric: true },
  'plank-updown': {
    frames: [pushTop, { ...forearmPlank }, pushTop],
    move: [0.8, 0.9, 0.9],
    hold: [0.3, 0.3, 0.3],
  },
  'shoulder-tap': {
    frames: [
      pushTop,
      {
        ...pushTop,
        hands: [
          [150, 108],
          [157, 157],
        ],
      },
      pushTop,
      {
        ...pushTop,
        hands: [
          [161, 157],
          [152, 110],
        ],
      },
    ],
    move: [0.5, 0.5, 0.5, 0.5],
    hold: [0.2, 0.25, 0.2, 0.25],
  },
  'mountain-climber': {
    frames: [
      pushTop,
      {
        ...pushTop,
        feet: [
          [122, 142],
          [44, 150],
        ],
      },
      pushTop,
      {
        ...pushTop,
        feet: [
          [40, 150],
          [122, 142],
        ],
      },
    ],
    move: [0.3, 0.3, 0.3, 0.3],
    hold: [0, 0.05, 0, 0.05],
  },
  'scap-pushup': {
    frames: [
      { ...pushTop, hip: [113.6, 119], torso: -22.6 },
      { ...pushTop, hip: [114.2, 125], torso: -19.6 },
    ],
    move: [0.8, 0.8],
    hold: [0.4, 0.4],
  },
  'pike-pushup': {
    frames: [pikeTop, { ...pikeTop, hip: [108, 88], torso: 40, head: 14 }],
    move: [0.9, 1.1],
  },
  'pike-elevated': {
    frames: [
      {
        hip: [122, 56],
        torso: 75,
        head: 6,
        hands: [
          [140, 157],
          [137, 157],
        ],
        feet: [
          [75, 112],
          [78, 112],
        ],
        toes: 0,
      },
      {
        hip: [126, 70],
        torso: 82,
        head: 10,
        hands: [
          [140, 157],
          [137, 157],
        ],
        feet: [
          [75, 112],
          [78, 112],
        ],
        toes: 0,
      },
    ],
    props: [{ kind: 'box', x: 30, y: 116, w: 62, h: 44 }],
  },
  'plank-to-dog': {
    frames: [pushTop, { ...pikeTop, torso: 34, hands: [[161, 157], [157, 157]], feet: [[66, 155], [69, 155]], toes: 0 }],
    move: [1, 1.1],
    hold: [0.4, 0.6],
  },
  handstand: {
    frames: [
      {
        hip: [152, 53],
        torso: 90,
        hands: [
          [152, 157],
          [148, 157],
        ],
        feet: [
          [158, -24],
          [156, -24],
        ],
        knees: [1, 1],
        toes: 0,
      },
    ],
    isometric: true,
    props: [{ kind: 'wall', x: 170, y: -40, w: 10, h: 200 }],
  },
  'handstand-pushup': {
    frames: [
      {
        hip: [152, 53],
        torso: 90,
        hands: [
          [152, 157],
          [148, 157],
        ],
        feet: [
          [158, -24],
          [156, -24],
        ],
        knees: [1, 1],
      },
      {
        hip: [151, 76],
        torso: 90,
        hands: [
          [152, 157],
          [148, 157],
        ],
        feet: [
          [158, -1],
          [156, -1],
        ],
        knees: [1, 1],
        elbows: [-1, -1],
      },
    ],
    move: [1, 1.4],
    props: [{ kind: 'wall', x: 170, y: -40, w: 10, h: 200 }],
  },
  'arm-circles': {
    view: 'front',
    frames: [
      front(110, { hands: [[180, 21], [40, 21]] }),
      front(110, { hands: [[188, 30], [32, 30]] }),
      front(110, { hands: [[180, 39], [40, 39]] }),
      front(110, { hands: [[174, 30], [46, 30]] }),
    ],
    move: [0.35, 0.35, 0.35, 0.35],
    hold: [0, 0, 0, 0],
  },
  'lateral-raise': {
    view: 'front',
    frames: [front(110, { hands: [[132, 82], [88, 82]] }), front(110, { hands: [[178, 34], [42, 34]] })],
    move: [1.1, 0.9],
    hold: [0.2, 0.4],
  },
  'prone-raise': {
    frames: [prone(), prone({ torso: -6, head: -16, hands: [[190, 132], [187, 134]] })],
    move: [1, 1],
    hold: [0.3, 0.8],
  },
  'prone-t': {
    frames: [
      prone({ hands: [[146, 156], [143, 156]] }),
      prone({ torso: -5, head: -14, hands: [[148, 128], [146, 130]] }),
    ],
    move: [1, 1],
    hold: [0.3, 0.8],
  },
  superman: {
    frames: [prone(), prone({ torso: -9, head: -14, hands: [[190, 128], [187, 130]], feet: [[19, 136], [21, 138]] })],
    move: [1, 1],
    hold: [0.3, 1.0],
  },
  'superman-hold': {
    frames: [prone({ torso: -9, head: -14, hands: [[190, 128], [187, 130]], feet: [[19, 136], [21, 138]] })],
    isometric: true,
  },
  'bird-dog': {
    frames: [
      quadruped(),
      quadruped({
        hands: [
          [196, 111],
          [137, 157],
        ],
        feet: [
          [51, 155],
          [12, 113],
        ],
      }),
    ],
    move: [1, 1],
    hold: [0.3, 0.9],
  },
  'bird-dog-crunch': {
    frames: [
      quadruped({
        hands: [
          [196, 111],
          [137, 157],
        ],
        feet: [
          [51, 155],
          [12, 113],
        ],
      }),
      quadruped({
        torso: -4,
        hands: [
          [112, 140],
          [137, 157],
        ],
        feet: [
          [51, 155],
          [98, 144],
        ],
        knees: [-1, 1],
      }),
    ],
    move: [0.9, 0.9],
    hold: [0.4, 0.3],
  },
  'cat-cow': {
    frames: [quadruped({ torso: -20, head: -24, hip: [90, 118] }), quadruped({ torso: -6, head: 38, hip: [90, 113] })],
    move: [1.6, 1.6],
    hold: [0.6, 0.6],
  },
  'bear-crawl': {
    frames: [
      quadruped({
        hip: [90, 108],
        torso: -4,
        feet: [
          [78, 153],
          [84, 153],
        ],
        toes: 30,
      }),
      quadruped({
        hip: [96, 108],
        torso: -4,
        hands: [
          [156, 157],
          [137, 157],
        ],
        feet: [
          [78, 153],
          [96, 153],
        ],
        toes: 30,
      }),
      quadruped({
        hip: [104, 108],
        torso: -4,
        hands: [
          [156, 157],
          [152, 157],
        ],
        feet: [
          [96, 153],
          [96, 153],
        ],
        toes: 30,
      }),
    ],
    move: [0.5, 0.5, 0.5],
    hold: [0.1, 0.1, 0.1],
  },
  'dead-bug': {
    frames: [
      supine({
        hands: [
          [140, 95],
          [143, 95],
        ],
        feet: [
          [51, 110],
          [54, 110],
        ],
      }),
      supine({
        hands: [
          [192, 146],
          [143, 95],
        ],
        feet: [
          [51, 110],
          [18, 138],
        ],
      }),
    ],
    move: [1.1, 1.1],
    hold: [0.3, 0.6],
  },
  'hollow-hold': {
    frames: [
      supine({
        torso: -14,
        head: -6,
        hands: [
          [196, 116],
          [194, 118],
        ],
        feet: [
          [20, 128],
          [22, 128],
        ],
        elbows: [-1, -1],
      }),
    ],
    isometric: true,
  },
  'hollow-rock': {
    frames: [
      supine({
        hip: [95, 147],
        torso: -22,
        head: -6,
        hands: [
          [192, 104],
          [190, 106],
        ],
        feet: [
          [20, 142],
          [22, 142],
        ],
        elbows: [-1, -1],
      }),
      supine({
        hip: [95, 147],
        torso: -6,
        head: -6,
        hands: [
          [196, 128],
          [194, 130],
        ],
        feet: [
          [24, 112],
          [26, 112],
        ],
        elbows: [-1, -1],
      }),
    ],
    move: [0.7, 0.7],
    hold: [0.05, 0.05],
  },
  crunch: {
    frames: [crunchBase, { ...crunchBase, torso: -24, head: -10, hands: [[122, 122], [120, 122]] }],
    move: [0.9, 1.1],
    hold: [0.3, 0.4],
  },
  situp: {
    frames: [
      crunchBase,
      {
        ...crunchBase,
        torso: -78,
        head: 5,
        hands: [
          [110, 86],
          [108, 86],
        ],
      },
    ],
    move: [1.1, 1.3],
    hold: [0.3, 0.2],
  },
  'reverse-crunch': {
    frames: [
      supine({
        feet: [
          [55, 110],
          [58, 110],
        ],
      }),
      supine({
        hip: [93, 145],
        feet: [
          [108, 110],
          [111, 110],
        ],
        torso: 4,
      }),
    ],
    move: [1, 1],
    hold: [0.3, 0.3],
  },
  'knee-raise': {
    frames: [
      supine({
        feet: [
          [22, 145],
          [24, 145],
        ],
      }),
      supine({
        feet: [
          [55, 108],
          [58, 108],
        ],
      }),
    ],
    move: [1, 1],
    hold: [0.3, 0.3],
  },
  'leg-raise': {
    frames: [
      supine({
        feet: [
          [17, 146],
          [19, 146],
        ],
      }),
      supine({
        feet: [
          [92, 72],
          [94, 72],
        ],
      }),
    ],
    move: [1.3, 1.1],
    hold: [0.2, 0.3],
  },
  flutter: {
    frames: [
      supine({
        torso: -6,
        feet: [
          [18, 132],
          [18, 146],
        ],
      }),
      supine({
        torso: -6,
        feet: [
          [18, 146],
          [18, 132],
        ],
      }),
    ],
    move: [0.35, 0.35],
    hold: [0, 0],
  },
  scissor: {
    frames: [
      supine({
        torso: -6,
        feet: [
          [30, 118],
          [18, 146],
        ],
      }),
      supine({
        torso: -6,
        feet: [
          [18, 146],
          [30, 118],
        ],
      }),
    ],
    move: [0.5, 0.5],
    hold: [0.05, 0.05],
  },
  bicycle: {
    frames: [
      supine({
        torso: -24,
        head: -8,
        hands: [
          [122, 118],
          [120, 118],
        ],
        feet: [
          [96, 118],
          [20, 136],
        ],
      }),
      supine({
        torso: -24,
        head: -8,
        hands: [
          [122, 118],
          [120, 118],
        ],
        feet: [
          [20, 136],
          [96, 118],
        ],
      }),
    ],
    move: [0.6, 0.6],
    hold: [0.15, 0.15],
  },
  'v-up': {
    frames: [
      supine({
        hands: [
          [195, 152],
          [192, 152],
        ],
        elbows: [-1, -1],
      }),
      supine({
        torso: -55,
        hands: [
          [74, 80],
          [72, 80],
        ],
        feet: [
          [62, 82],
          [64, 82],
        ],
      }),
    ],
    move: [0.9, 0.9],
    hold: [0.3, 0.2],
  },
  'toe-touch': {
    frames: [
      supine({
        torso: -6,
        hands: [
          [140, 96],
          [142, 96],
        ],
        feet: [
          [92, 72],
          [94, 72],
        ],
      }),
      supine({
        torso: -32,
        head: -8,
        hands: [
          [104, 78],
          [106, 78],
        ],
        feet: [
          [92, 72],
          [94, 72],
        ],
      }),
    ],
    move: [0.9, 0.9],
    hold: [0.2, 0.3],
  },
  'heel-touch': {
    frames: [
      { ...crunchBase, torso: -16, head: -8, hands: [[70, 148], [96, 150]] },
      { ...crunchBase, torso: -16, head: -8, hands: [[96, 150], [70, 148]] },
    ],
    move: [0.6, 0.6],
    hold: [0.15, 0.15],
  },
  'russian-twist': {
    frames: [
      {
        hip: [100, 148],
        torso: -58,
        hands: [
          [150, 124],
          [148, 126],
        ],
        feet: [
          [55, 128],
          [58, 130],
        ],
        knees: [1, 1],
      },
      {
        hip: [100, 148],
        torso: -62,
        hands: [
          [118, 134],
          [116, 136],
        ],
        feet: [
          [55, 128],
          [58, 130],
        ],
        knees: [1, 1],
      },
    ],
    move: [0.7, 0.7],
    hold: [0.15, 0.15],
  },
  squat: {
    frames: [stand(100, { hands: [[110, 84], [106, 84]] }), squatBottom],
    move: [1, 1.2],
    hold: [0.3, 0.2],
  },
  'squat-deep': {
    frames: [stand(100), { ...squatBottom, hip: [86, 132], torso: -62 }],
    move: [1.1, 1.3],
    hold: [0.3, 0.4],
  },
  'squat-assisted': {
    frames: [
      stand(100, { hands: [[160, 70], [157, 70]] }),
      { ...squatBottom, hands: [[160, 70], [157, 70]], torso: -60 },
    ],
    props: [{ kind: 'box', x: 158, y: 66, w: 16, h: 94 }],
  },
  'jump-squat': {
    frames: [
      stand(100),
      squatBottom,
      stand(100, {
        hip: [100, 64],
        hands: [
          [112, 12],
          [108, 12],
        ],
        feet: [
          [104, 142],
          [100, 142],
        ],
        toes: 45,
      }),
      squatBottom,
    ],
    move: [0.5, 0.7, 0.35, 0.35],
    hold: [0.15, 0.1, 0.05, 0.1],
  },
  'wall-sit': {
    frames: [
      {
        hip: [62, 118],
        torso: -90,
        hands: [
          [96, 112],
          [93, 112],
        ],
        feet: [
          [102, 157],
          [99, 157],
        ],
      },
    ],
    isometric: true,
    props: [{ kind: 'wall', x: 42, y: -30, w: 10, h: 190 }],
  },
  lunge: {
    frames: [stand(90, { hands: [[97, 82], [93, 82]] }), lungeBottom],
    move: [1, 1.1],
    hold: [0.3, 0.3],
  },
  'split-squat': {
    frames: [
      {
        hip: [100, 79],
        torso: -90,
        hands: [
          [106, 84],
          [102, 84],
        ],
        feet: [
          [120, 157],
          [40, 116],
        ],
        toes: 0,
      },
      {
        hip: [96, 112],
        torso: -84,
        hands: [
          [106, 112],
          [102, 112],
        ],
        feet: [
          [120, 157],
          [40, 116],
        ],
      },
    ],
    props: [{ kind: 'box', x: 8, y: 120, w: 50, h: 40 }],
  },
  'step-up': {
    frames: [
      {
        hip: [92, 82],
        torso: -84,
        hands: [
          [100, 86],
          [96, 86],
        ],
        feet: [
          [134, 122],
          [90, 157],
        ],
      },
      stand(132, {
        hip: [132, 44],
        hands: [
          [136, 49],
          [132, 49],
        ],
        feet: [
          [135, 122],
          [124, 108],
        ],
      }),
    ],
    move: [0.9, 1.1],
    props: [{ kind: 'box', x: 112, y: 125, w: 70, h: 35 }],
  },
  'single-leg-squat': {
    frames: [
      stand(98, {
        hands: [
          [150, 60],
          [148, 60],
        ],
        feet: [
          [100, 157],
          [160, 122],
        ],
        knees: [-1, -1],
      }),
      {
        hip: [84, 120],
        torso: -55,
        hands: [
          [160, 92],
          [157, 92],
        ],
        feet: [
          [102, 157],
          [162, 138],
        ],
        knees: [-1, -1],
      },
    ],
    move: [1.1, 1.4],
    props: [{ kind: 'box', x: 40, y: 124, w: 50, h: 36 }],
  },
  'glute-bridge': { frames: [bridgeDown, bridgeUp], move: [0.9, 1], hold: [0.3, 0.7] },
  'glute-bridge-single': {
    frames: [
      { ...bridgeDown, feet: [[62, 155], [44, 112]] },
      { ...bridgeUp, feet: [[62, 155], [28, 100]] },
    ],
    move: [0.9, 1],
    hold: [0.3, 0.7],
  },
  'hip-thrust': {
    frames: [
      {
        hip: [108, 150],
        torso: -35,
        hands: [
          [120, 128],
          [118, 128],
        ],
        feet: [
          [70, 155],
          [73, 155],
        ],
        knees: [1, 1],
      },
      {
        hip: [108, 116],
        torso: 0,
        hands: [
          [128, 112],
          [126, 112],
        ],
        feet: [
          [70, 155],
          [73, 155],
        ],
        knees: [1, 1],
      },
    ],
    move: [0.9, 1],
    hold: [0.3, 0.7],
    props: [{ kind: 'box', x: 150, y: 120, w: 50, h: 40 }],
  },
  'hamstring-walkout': {
    frames: [
      bridgeUp,
      {
        ...bridgeUp,
        hip: [100, 132],
        torso: 14,
        feet: [
          [30, 155],
          [33, 155],
        ],
      },
    ],
    move: [1.4, 1.4],
    hold: [0.4, 0.3],
  },
  'hamstring-curl': {
    frames: [
      {
        ...bridgeUp,
        hip: [100, 140],
        torso: 9,
        feet: [
          [26, 155],
          [29, 155],
        ],
      },
      bridgeUp,
    ],
    move: [1.3, 1.1],
    hold: [0.3, 0.4],
  },
  'single-leg-rdl': {
    frames: [
      stand(100, {
        hip: [100, 80],
        feet: [
          [102, 157],
          [96, 157],
        ],
      }),
      {
        hip: [96, 84],
        torso: -6,
        head: 0,
        hands: [
          [152, 126],
          [148, 126],
        ],
        feet: [
          [104, 157],
          [18, 92],
        ],
        toes: 60,
      },
    ],
    move: [1.2, 1.4],
    hold: [0.4, 0.4],
  },
  'good-morning': {
    frames: [
      stand(100, { hands: [[106, 22], [104, 22]], elbows: [-1, -1] }),
      {
        hip: [88, 82],
        torso: -14,
        hands: [
          [138, 58],
          [136, 58],
        ],
        elbows: [-1, -1],
        feet: [
          [104, 157],
          [100, 157],
        ],
      },
    ],
    move: [1.2, 1.2],
  },
  'calf-raise': {
    frames: [stand(100), stand(100, { hip: [100, 71], feet: [[103, 149], [97, 149]], toes: 52 })],
    move: [0.8, 0.9],
    hold: [0.3, 0.6],
  },
  'calf-raise-bent': {
    frames: [
      stand(100, { hip: [94, 90], feet: [[106, 157], [100, 157]] }),
      stand(100, { hip: [94, 82], feet: [[106, 149], [100, 149]], toes: 52 }),
    ],
    move: [0.8, 0.9],
    hold: [0.3, 0.6],
  },
  'calf-hold': { frames: [stand(100, { hip: [100, 71], feet: [[103, 149], [97, 149]], toes: 52 })], isometric: true },
  burpee: {
    frames: [
      stand(100),
      {
        hip: [86, 122],
        torso: -40,
        hands: [
          [132, 157],
          [129, 157],
        ],
        feet: [
          [104, 155],
          [101, 155],
        ],
        toes: 30,
      },
      { ...pushTop, hip: [86, 122], torso: -21.4, feet: [[14, 150], [18, 150]], hands: [[132, 157], [129, 157]] },
      {
        hip: [86, 122],
        torso: -40,
        hands: [
          [132, 157],
          [129, 157],
        ],
        feet: [
          [104, 155],
          [101, 155],
        ],
        toes: 30,
      },
      stand(100, {
        hip: [100, 62],
        hands: [
          [106, 6],
          [102, 6],
        ],
        feet: [
          [103, 140],
          [99, 140],
        ],
        toes: 45,
      }),
    ],
    move: [0.4, 0.5, 0.4, 0.4, 0.4],
    hold: [0.1, 0.05, 0.15, 0.05, 0.05],
  },
  'squat-thrust': {
    frames: [
      {
        hip: [86, 122],
        torso: -40,
        hands: [
          [132, 157],
          [129, 157],
        ],
        feet: [
          [104, 155],
          [101, 155],
        ],
        toes: 30,
      },
      { ...pushTop, hip: [86, 122], torso: -21.4, feet: [[14, 150], [18, 150]], hands: [[132, 157], [129, 157]] },
    ],
    move: [0.45, 0.45],
    hold: [0.1, 0.15],
  },
  sprawl: {
    frames: [
      stand(100),
      {
        hip: [86, 122],
        torso: -40,
        hands: [
          [132, 157],
          [129, 157],
        ],
        feet: [
          [104, 155],
          [101, 155],
        ],
        toes: 30,
      },
      {
        ...pushBottom,
        hip: [84, 148],
        torso: -18,
        feet: [[8, 152], [12, 152]],
        hands: [[132, 157], [129, 157]],
      },
    ],
    move: [0.45, 0.45, 0.45],
    hold: [0.1, 0.05, 0.15],
  },
  inchworm: {
    frames: [
      stand(80),
      {
        hip: [80, 80],
        torso: 72,
        head: 10,
        hands: [
          [96, 155],
          [93, 155],
        ],
        feet: [
          [82, 157],
          [78, 157],
        ],
      },
      { ...pushTop, hip: [100, 121], torso: -21.4, feet: [[27, 150], [31, 150]], hands: [[148, 157], [145, 157]] },
    ],
    move: [1, 1.1, 1.6],
    hold: [0.3, 0.3, 0.5],
  },
  'jumping-jack': {
    view: 'front',
    frames: [
      front(110),
      front(110, {
        hip: [110, 74],
        hands: [
          [150, -16],
          [70, -16],
        ],
        feet: [
          [140, 155],
          [80, 155],
        ],
      }),
    ],
    move: [0.35, 0.35],
    hold: [0.05, 0.05],
  },
  'high-knees': {
    frames: [
      stand(100, {
        hands: [
          [122, 56],
          [84, 96],
        ],
        feet: [
          [128, 112],
          [98, 150],
        ],
        toes: 30,
      }),
      stand(100, {
        hands: [
          [84, 96],
          [122, 56],
        ],
        feet: [
          [98, 150],
          [128, 112],
        ],
        toes: 30,
      }),
    ],
    move: [0.25, 0.25],
    hold: [0.02, 0.02],
  },
  march: {
    frames: [
      stand(100, {
        hands: [
          [118, 66],
          [88, 92],
        ],
        feet: [
          [124, 124],
          [98, 157],
        ],
      }),
      stand(100, {
        hands: [
          [88, 92],
          [118, 66],
        ],
        feet: [
          [98, 157],
          [124, 124],
        ],
      }),
    ],
    move: [0.55, 0.55],
    hold: [0.1, 0.1],
  },
  'fast-feet': {
    frames: [
      {
        hip: [96, 92],
        torso: -68,
        hands: [
          [138, 66],
          [134, 70],
        ],
        feet: [
          [116, 150],
          [96, 157],
        ],
        toes: 30,
      },
      {
        hip: [96, 92],
        torso: -68,
        hands: [
          [138, 70],
          [134, 66],
        ],
        feet: [
          [116, 157],
          [96, 150],
        ],
        toes: 30,
      },
    ],
    move: [0.14, 0.14],
    hold: [0, 0],
  },
  skater: {
    view: 'front',
    frames: [
      front(80, {
        hip: [80, 90],
        torso: -76,
        hands: [
          [52, 102],
          [120, 60],
        ],
        feet: [
          [120, 138],
          [78, 157],
        ],
      }),
      front(140, {
        hip: [140, 90],
        torso: -104,
        hands: [
          [100, 60],
          [168, 102],
        ],
        feet: [
          [142, 157],
          [100, 138],
        ],
      }),
    ],
    move: [0.55, 0.55],
    hold: [0.15, 0.15],
  },
  'shadow-box': {
    frames: [
      {
        hip: [96, 82],
        torso: -84,
        hands: [
          [118, 30],
          [112, 36],
        ],
        feet: [
          [116, 157],
          [80, 157],
        ],
      },
      {
        hip: [99, 82],
        torso: -82,
        hands: [
          [168, 34],
          [112, 36],
        ],
        feet: [
          [116, 157],
          [80, 157],
        ],
      },
      {
        hip: [96, 82],
        torso: -84,
        hands: [
          [118, 30],
          [112, 36],
        ],
        feet: [
          [116, 157],
          [80, 157],
        ],
      },
      {
        hip: [102, 82],
        torso: -80,
        hands: [
          [118, 30],
          [170, 38],
        ],
        feet: [
          [116, 157],
          [80, 157],
        ],
        toes: 10,
      },
    ],
    move: [0.25, 0.2, 0.25, 0.25],
    hold: [0.1, 0.05, 0.1, 0.05],
  },
  curl: {
    frames: [stand(100, { hands: [[103, 85], [99, 85]] }), stand(100, { hands: [[116, 36], [112, 36]] })],
    move: [1.1, 0.9],
    hold: [0.2, 0.4],
    load: 'pack',
  },
  'curl-band': {
    frames: [stand(100, { hands: [[103, 85], [99, 85]] }), stand(100, { hands: [[116, 36], [112, 36]] })],
    move: [1.1, 0.9],
    hold: [0.2, 0.4],
    load: 'band',
  },
  'curl-iso': { frames: [stand(100, { hands: [[127, 60], [123, 60]], feet: [[103, 157], [104, 157]] })], isometric: true, load: 'band' },
  row: {
    frames: [
      {
        hip: [88, 82],
        torso: -22,
        hands: [
          [134, 128],
          [131, 128],
        ],
        feet: [
          [104, 157],
          [100, 157],
        ],
      },
      {
        hip: [88, 82],
        torso: -22,
        hands: [
          [118, 92],
          [115, 92],
        ],
        feet: [
          [104, 157],
          [100, 157],
        ],
      },
    ],
    move: [1.1, 0.9],
    hold: [0.2, 0.5],
    load: 'pack',
  },
  'table-row': {
    frames: [
      {
        hip: [92, 138],
        torso: -14,
        hands: [
          [148, 86],
          [145, 86],
        ],
        feet: [
          [16, 154],
          [19, 154],
        ],
        toes: -40,
        elbows: [-1, -1],
      },
      {
        hip: [96, 120],
        torso: -26,
        hands: [
          [148, 86],
          [145, 86],
        ],
        feet: [
          [16, 154],
          [19, 154],
        ],
        toes: -40,
        elbows: [1, 1],
      },
    ],
    move: [1.2, 0.9],
    hold: [0.2, 0.5],
    props: [{ kind: 'bar', x: 120, y: 80, w: 80, h: 6 }],
  },
  dips: {
    frames: [
      {
        hip: [82, 97],
        torso: -90,
        hands: [
          [78, 102],
          [80, 102],
        ],
        feet: [
          [136, 157],
          [133, 157],
        ],
      },
      {
        hip: [85, 123],
        torso: -90,
        hands: [
          [78, 102],
          [80, 102],
        ],
        feet: [
          [136, 157],
          [133, 157],
        ],
        elbows: [1, 1],
      },
    ],
    move: [0.9, 1.2],
    hold: [0.2, 0.2],
    props: [{ kind: 'box', x: 30, y: 104, w: 52, h: 56 }],
  },
  'triceps-ext': {
    frames: [
      {
        hip: [89.4, 108.2],
        torso: -35.4,
        hands: [
          [165, 118],
          [162, 118],
        ],
        feet: [
          [25, 154],
          [28, 154],
        ],
      },
      {
        hip: [94.2, 115.9],
        torso: -28.8,
        head: 10,
        hands: [
          [165, 118],
          [162, 118],
        ],
        feet: [
          [25, 154],
          [28, 154],
        ],
      },
    ],
    move: [1, 1.2],
    props: [{ kind: 'box', x: 140, y: 121, w: 60, h: 39 }],
  },
  // ---- mobility / stretch ------------------------------------------------
  'hip-circles': {
    frames: [
      stand(100, { hands: [[110, 76], [106, 76]] }),
      stand(100, { hip: [108, 80], torso: -96, hands: [[118, 77], [114, 77]] }),
      stand(100, { hip: [100, 84], hands: [[110, 80], [106, 80]] }),
      stand(100, { hip: [92, 80], torso: -84, hands: [[102, 77], [98, 77]] }),
    ],
    move: [0.6, 0.6, 0.6, 0.6],
    hold: [0, 0, 0, 0],
  },
  'leg-swing': {
    frames: [
      stand(96, { hands: [[150, 46], [146, 48]], feet: [[150, 118], [96, 157]] }),
      stand(96, { hands: [[150, 46], [146, 48]], feet: [[40, 132], [96, 157]] }),
    ],
    move: [0.7, 0.7],
    hold: [0.05, 0.05],
    props: [{ kind: 'wall', x: 156, y: -30, w: 10, h: 190 }],
  },
  'shoulder-roll': {
    view: 'front',
    frames: [
      front(110, { hip: [110, 79], hands: [[129, 82], [91, 82]] }),
      front(110, { hip: [110, 77], torso: -90, hands: [[128, 78], [92, 78]] }),
    ],
    move: [0.8, 0.8],
    hold: [0.1, 0.1],
  },
  'child-pose': {
    frames: [
      {
        hip: [45, 140],
        torso: 10,
        head: 12,
        hands: [
          [168, 155],
          [164, 155],
        ],
        feet: [
          [45, 155],
          [48, 155],
        ],
        knees: [-1, -1],
        elbows: [-1, -1],
        toes: -60,
      },
    ],
    isometric: true,
  },
  'down-dog': {
    frames: [{ ...pikeTop, torso: 34, hands: [[161, 157], [157, 157]], feet: [[66, 155], [69, 155]] }],
    isometric: true,
  },
  'hip-flexor-stretch': {
    frames: [
      {
        hip: [92, 112],
        torso: -92,
        hands: [
          [100, 82],
          [96, 82],
        ],
        feet: [
          [132, 157],
          [42, 150],
        ],
        toes: 0,
      },
      {
        hip: [99, 114],
        torso: -94,
        hands: [
          [106, 84],
          [102, 84],
        ],
        feet: [
          [132, 157],
          [42, 150],
        ],
        toes: 0,
      },
    ],
    move: [2, 2],
    hold: [1, 1],
  },
  'hamstring-stretch': {
    frames: [
      supine({
        feet: [
          [104, 76],
          [17, 153],
        ],
        hands: [
          [104, 108],
          [100, 110],
        ],
        torso: -2,
      }),
    ],
    isometric: true,
  },
  'quad-stretch': {
    frames: [
      stand(100, {
        hands: [
          [150, 40],
          [76, 112],
        ],
        feet: [
          [100, 157],
          [74, 112],
        ],
        knees: [-1, 1],
        elbows: [1, -1],
      }),
    ],
    isometric: true,
    props: [{ kind: 'wall', x: 156, y: -30, w: 10, h: 190 }],
  },
  'calf-stretch': {
    frames: [
      {
        hip: [116, 88],
        torso: -66,
        hands: [
          [178, 36],
          [176, 38],
        ],
        feet: [
          [142, 157],
          [64, 157],
        ],
      },
    ],
    isometric: true,
    props: [{ kind: 'wall', x: 182, y: -30, w: 10, h: 190 }],
  },
  'chest-stretch': {
    frames: [
      stand(100, {
        hands: [
          [60, 34],
          [104, 84],
        ],
        elbows: [-1, 1],
        feet: [
          [112, 157],
          [94, 157],
        ],
      }),
    ],
    isometric: true,
    props: [{ kind: 'wall', x: 44, y: -30, w: 10, h: 190 }],
  },
  'cross-body-stretch': {
    view: 'front',
    frames: [front(110, { hands: [[76, 34], [104, 50]], elbows: [1, -1] })],
    isometric: true,
  },
  'lunge-rotation': {
    frames: [
      {
        ...lungeBottom,
        torso: -70,
        hands: [
          [152, 157],
          [150, 157],
        ],
      },
      {
        ...lungeBottom,
        torso: -78,
        hands: [
          [150, 157],
          [128, 16],
        ],
      },
    ],
    move: [1.2, 1.2],
    hold: [0.6, 0.8],
  },
  breathe: {
    frames: [
      supine({
        feet: [
          [60, 155],
          [63, 155],
        ],
        hands: [
          [120, 142],
          [108, 142],
        ],
      }),
    ],
    isometric: true,
  },
  stand: { frames: [stand(100)], isometric: true },
};

export type PatternId = keyof typeof PATTERNS;
