export const replyExamples = {
  landlord: {
    lead: [12,13,14,44],
    replies: [[16,17,18,0], [8,9,10,48], [24,25,26,27]],
    tips: ['guide.higher','guide.lower','guide.override'],
  },
  shuangkou: {
    lead: [24,25,26,27],
    replies: [[28,29,30,31], [8,9,10,11,62], [16,17,18,19,53]],
    tips: ['guide.sameSize','guide.moreCards','guide.wild'],
  },
} as const;

export function farmerScores(landlord: boolean, farmerA: boolean, spring: boolean) {
  const stake = 2 * (landlord ? 2 : 1) * (spring ? 2 : 1);
  const loss = stake * (farmerA ? 2 : 1);
  return [loss + stake, -loss, -stake];
}

export const partnerPoints = {classic: [3,2,1], firefight: [4,2,0]};

export const waitingHand = {
  sets: [[0,4,8], [36,40,44], [108,109,110], [124,125]],
  run: [84,88],
  options: [80,89,92],
};

export const redWaitingHand = {
  sets: [[0,4,8], [36,40,44], [72,73,74], [60,61]],
  run: [84,88],
  options: [80,89,92,124],
};

// One of characters and the Red Dragon hit. No kongs in this example.
export const birdExample = {tiles: [0,40,64,124], hits: [0,124]};

export function mahjongExampleScores(red: boolean, clean: boolean, onePayer: boolean) {
  const unit = red ? (1 + birdExample.hits.length) * (clean ? 2 : 1) : 1;
  return onePayer ? [3*unit,-3*unit,0,0] : [3*unit,-unit,-unit,-unit];
}

export const secretExample = '0123';
export function exactPositions(guess: string) {
  return Array.from(secretExample, (digit,i) => guess[i] === digit);
}

// Same card IDs and hand strengths as the tables. The level is the row index.
export const holdemHands = [
  ['holdem.high', [44, 37, 26, 15, 4], 'guide.high'],
  ['holdem.pair', [44, 45, 36, 25, 14], 'guide.pair'],
  ['holdem.two', [44, 45, 40, 41, 15], 'guide.two'],
  ['holdem.three', [44, 45, 46, 36, 27], 'guide.three'],
  ['holdem.straight', [28, 25, 22, 19, 12], 'guide.straight'],
  ['holdem.flush', [45, 37, 25, 13, 5], 'guide.flush'],
  ['holdem.full', [40, 41, 42, 33, 34], 'guide.full'],
  ['holdem.quads', [32, 33, 34, 35, 44], 'guide.quads'],
  ['holdem.straightFlush', [44, 40, 36, 32, 28], 'guide.straightFlush'],
] as const;

export const streets = ['holdem.pre','holdem.flop','holdem.turn','holdem.river'] as const;
export const deal = {
  hole: [44, 40],
  community: [36, 32, 17, 30, 28],
  revealed: [0, 3, 4, 5],
  best: [[], [44, 40, 36, 32, 17], [44, 40, 36, 32, 30], [44, 40, 36, 32, 28]],
};

export const relayExamples = {
  single: {
    tracks: [4],
    choices: [
      {card:2, lanes:[0], hint:'guide.sameColor'},
      {card:20, lanes:[0], hint:'guide.sameNumber'},
      {card:25, lanes:[], hint:'guide.noMatch'},
      {card:84, lanes:[], hint:'guide.blockedFour'},
    ],
  },
  relay: {
    tracks: [4,18],
    choices: [
      {card:2, lanes:[0,1], hint:'guide.bridge'},
      {card:12, lanes:[0], hint:'guide.leftMatch'},
      {card:25, lanes:[], hint:'guide.noMatch'},
      {card:81, lanes:[0,1], hint:'guide.printed'},
    ],
  },
} as const;
