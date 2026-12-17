import type { LevelId, OopsType, PowerUpType } from './types';

export interface LevelMeta {
  id: LevelId;
  name: string;
  themeTag: string;
  targetDistance: number;
  accentColor: string;
}

export const LEVELS: Record<LevelId, LevelMeta> = {
  1: {
    id: 1,
    name: 'Padyatra Run',
    themeTag: 'Endless Road & Selfie Squads',
    targetDistance: 2400,
    accentColor: '#f59e0b',
  },
  2: {
    id: 2,
    name: 'Parliament Hall',
    themeTag: 'Moving Benches & Walkout Doors',
    targetDistance: 2600,
    accentColor: '#34d399',
  },
  3: {
    id: 3,
    name: 'Press Conference',
    themeTag: 'Flying Mics & Gotcha Bubbles',
    targetDistance: 2600,
    accentColor: '#38bdf8',
  },
  4: {
    id: 4,
    name: 'Alliance Bridge',
    themeTag: 'Wobbly Coalition Platforms',
    targetDistance: 2700,
    accentColor: '#f472b6',
  },
  5: {
    id: 5,
    name: 'Election Result Day',
    themeTag: 'Boss: Giant EVM Slot Machine',
    targetDistance: 1000,
    accentColor: '#a78bfa',
  },
};

export const POWERUP_INFO: Record<PowerUpType, { label: string; effect: string; color: string; duration: number }> = {
  white_tshirt: {
    label: 'White T-Shirt',
    effect: 'Winter Immunity + High Bounce',
    color: '#f8fafc',
    duration: 9,
  },
  chai: {
    label: 'Kulhad Chai',
    effect: 'Speed Boost + 2x Pace',
    color: '#fb923c',
    duration: 7.5,
  },
  jiu_jitsu: {
    label: 'Jiu-Jitsu Dash',
    effect: 'Smash Obstacles & Boss',
    color: '#f43f5e',
    duration: 8.5,
  },
  laptop: {
    label: 'Laptop Shield',
    effect: 'Presentation Blocks 1 Hit',
    color: '#38bdf8',
    duration: 14,
  },
};

// 10+ Loading / Tip lines (Hinglish satire)
export const LOADING_TIPS: string[] = [
  'Yatra mein GPS mat dekho, sirf Mohabbat ki Dukaan ke coins pakdo!',
  'White T-Shirt pehen li? Ab sardi aur criticism dono bounce back honge.',
  'Press Conference mein mike se bacho, warna soundbite viral ho jayega.',
  'Alliance Bridge pe zyada der mat ruko—seat-sharing kabhi bhi hil sakti hai!',
  'Jiu-Jitsu Dash dabao aur selfie crowd ko karate-style side mein karo.',
  'Chai mile toh pee lo, election campaign mein speed double zaroori hai.',
  'Laptop shield on hai—ab har debate mein PowerPoint ready rahega!',
  'Parliament mein Speaker bell baje toh walkout door se pehle nikal jao.',
  'EVM Slot Machine ke numbers se mat daro, dash maarke reset button dabao!',
  'Agar shoelace khul jaaye toh samjho comedy replay mode activate ho gaya.',
];

// 10+ Level Intro lines (2+ per level)
export const LEVEL_INTRO_LINES: Record<LevelId, string[]> = {
  1: [
    'Chalo bhai! Kanyakumari se Kashmir tak non-stop bounce yatra shuru!',
    'Janta selfie ke liye daud rahi hai—smile karo aur side se nikal lo!',
    'Aaj sadak lambi hai, par Mohabbat ki Dukaan har mod par khuli hai!',
  ],
  2: [
    'Parliament Hall mein swagat! Benches hil rahi hain, mic screech ready hai!',
    'Point of Order! Walkout doors slam hone se pehle bench pe jump maaro!',
    'Zero Hour shuru—mic feedback shockwave se bachke debate jeeto!',
  ],
  3: [
    'Lights, camera, gotcha! Mic wale bhaiya full-toss sawal fenk rahe hain!',
    'Press Conference level: har flying boom mic ko ninja style dodge karo!',
    'Breaking News: bina teleprompter ke live bounce chal raha hai!',
  ],
  4: [
    'Alliance Bridge pe sambhal ke! Har plank pe naya manifesto likha hai.',
    'Seat-sharing bridge wobble kar raha hai—ek platform pe zyada der mat baitho!',
    '28 partners, ek pul, aur neeche suspense ki gehri khai—tez bounce karo!',
  ],
  5: [
    'Counting Day Boss! Giant EVM Slot Machine full confusion mode mein hai!',
    'Exit poll aur exact poll dono bhid gaye—slot machine ke weak spot pe dash maaro!',
    'Final Round: subah trend kuch aur, dopahar kuch aur—boss ko knock out karo!',
  ],
};

// 10+ Oops moment captions (2+ per oops type)
export const OOPS_CAPTIONS: Record<OopsType, { title: string; lines: string[] }> = {
  shoelace: {
    title: 'OOPS! SHOELACE DRAMA',
    lines: [
      'Arey! Padyatra mein joota hi khul gaya—gravity ne slip maar di!',
      'Shoes bole: thoda break le lo sir, lacetai baandhna bhool gaye!',
      'Yatra ke josh mein double-knot baandhna miss ho gaya!',
    ],
  },
  mic_drop: {
    title: 'OOPS! MIC FEEDBACK',
    lines: [
      'Mic haath se phisla aur pure hall mein BEEP-BEEP screech baj gayi!',
      'Sound engineer behosh! Mic ne khud hi remix drop kar diya!',
      'Silent mode bhool gaye—Parliament speaker bhi kaan band kar raha hai!',
    ],
  },
  wrong_signboard: {
    title: 'OOPS! WRONG TURN',
    lines: [
      'Signboard ulta padh liya—left jaana tha, right nikal liye bhai!',
      'GPS bola Recalculating! Ulte arrow ke peeche chal pade!',
      'Coalition map ulta pakad liya—thodi der controls ulti chalengi!',
    ],
  },
  sneeze: {
    title: 'OOPS! ACHHOO MOMENT',
    lines: [
      'ACHOO! Chheenk itni tez thi ki jeb se coins udd gaye—jaldi batoro!',
      'White T-shirt mein hawa lag gayi—3 coins hawa mein ud gaye!',
      'Thandi hawa ka jhonka aur coins ka dhamaka—pakdo jaldi!',
    ],
  },
  confetti_misfire: {
    title: 'OOPS! CONFETTI BLAST',
    lines: [
      'Party popper pehle hi phat gaya—ajeeb rocket launch ho gaya!',
      'Victory confetti time se pehle chal gaya—sky high bounce!',
      'Karyakarta ne ulta cannon pakad liya—boom aur rangon ki baarish!',
    ],
  },
};

// 12+ Game Over & Victory lines
export const GAME_OVER_LINES: string[] = [
  'Koi baat nahi! Kal phir se naya press conference bulayenge!',
  'Exit poll mein thoda upar-neeche ho gaya—agli baar full majority!',
  'Karyakarta bole: chai piyo aur Restart dabao, yatra abhi baaki hai!',
  'Mic band ho gaya par confidence abhi bhi 100% live hai!',
  'Selfie crowd ne gher liya! Next run mein Jiu-Jitsu dash ready rakho.',
  'Alliance bridge thoda hil gaya—WhatsApp group pe nayi meeting rakhte hain!',
  'Parliament adjourned! Par High Score abhi bhi aapke naam ho sakta hai.',
  'Aaj ka verdict: thodi practice aur ek aur cup kulhad chai!',
];

export const VICTORY_LINES: string[] = [
  'EVM Slot Machine knocked out! Pure desh mein confetti aur laddoo baanto!',
  'Historic Bounce! Padyatra se Counting Day tak clean sweep kar diya!',
  'Press conference mein bhi smile, Boss fight mein bhi style—champion!',
  'Mohabbat ki Dukaan hit ho gayi! Naya High Score darj kar diya gaya hai!',
];

// Gotcha Question Bubbles for Level 3
export const GOTCHA_QUESTIONS: string[] = [
  'Aloo-Sona Kab?',
  'PM Face Kaun?',
  'Byte Do Sir!',
  'Exit Poll Check?',
  'Syllabus Out!',
  'Mic On Hai!',
  'Chai vs Coffee?',
];

// Alliance Bridge Labels for Level 4
export const ALLIANCE_LABELS: string[] = [
  'Seat-Sharing',
  'Common Draft',
  'Friendly Fight',
  '28-Party Chat',
  'PM Rotation',
  'Manifesto v2',
  'Last-Min Pact',
];

export function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function buildShareText(score: number, levelName: string, victory: boolean): string {
  if (victory) {
    return `I just beat Bounce Rahul Bounce (${levelName}) with ${score} pts! Parody platformer chaos conquered!`;
  }
  return `I bounced to ${score} pts in ${levelName} on Bounce Rahul Bounce! Can you survive the Gotcha Mics & Alliance Bridge?`;
}
