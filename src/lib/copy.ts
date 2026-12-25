/** Who the greeting is from. */
export const SIGNATURE = 'From Joshua'

/** Shown when a visitor arrives before midnight. Always speak to one person. */
export const BEFORE = [
  'Tara, tuloy ka! The whole street is awake tonight, and there is a place at the table for you.',
  'However this year treated you, nandito ka pa rin. You are still here, and that is worth celebrating.',
]

/** Shown once the clock strikes twelve. */
export const AFTER = [
  'May this new year bring you good health, a full table, and people who feel like home.',
  'Whatever last year left unfinished, bagong simula na. Tonight you get a fresh start.',
  'Manigong Bagong Taon sa iyo!',
]

/** One wish for each month, in the same order as FRUITS in models.ts. */
export const WISHES: [month: string, fruit: string, wish: string][] = [
  ['Enero', 'dalandan', 'Start small. One good habit is plenty.'],
  ['Pebrero', 'mansanas', 'May someone tell you how much you matter, and may you believe it.'],
  ['Marso', 'pakwan', 'May you laugh the way you did as a kid, out on the street until nanay called you in.'],
  ['Abril', 'melon', 'A long, slow afternoon, a cold drink, and nowhere you need to be.'],
  ['Mayo', 'santol', 'May the sour days pass quickly, and may you have salt for them.'],
  ['Hunyo', 'bayabas', 'Halfway there. Look back and be proud of how far you came.'],
  ['Hulyo', 'rambutan', 'When it rains, may you be dry, well fed, and in good company.'],
  ['Agosto', 'lansones', 'I hope you try something new and surprise yourself.'],
  ['Setyembre', 'mangosteen', 'May an old friend message you first: "Kumusta ka na?"'],
  ['Oktubre', 'suha', 'When it gets heavy, may you remember that you can ask for help.'],
  ['Nobyembre', 'ubas', 'May your hard work finally bear fruit, right where you can see it.'],
  ['Disyembre', 'kiat-kiat', 'I hope you end this year lighter than you began it.'],
]
