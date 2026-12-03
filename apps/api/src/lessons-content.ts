// The money lessons, written for ages 8 to 12. The right answers live here and never leave the server:
// `publicLesson` is the only shape sent to a browser.

export interface Question {
  /** The question as the child reads it. */
  ask: string;
  options: string[];
  /** Index of the right option. Server only. */
  answer: number;
  /** One kind line shown when the child picks a wrong option. It nudges; it does not name the option. */
  explanation: string;
}

export interface Lesson {
  /** Short slug. It goes into the payment memo, so keep it brief. */
  id: string;
  title: string;
  summary: string;
  /** Icon class and colour tone the screens use for this topic. */
  icon: string;
  tone: 'brand' | 'accent' | 'pos' | 'info' | 'warn';
  steps: string[];
  questions: Question[];
}

export const LESSONS: Lesson[] = [
  {
    id: 'needs-wants',
    title: 'Needs and wants',
    summary: 'What you must have, and what is nice to have.',
    icon: 'i-bag',
    tone: 'pos',
    steps: [
      'A need is something you must have to stay healthy and safe. Food, water, a home and warm clothes are needs.',
      'A want is something that is nice to have. A toy car, sweets and a new game are wants. You can live without them.',
      'Some things can be both. Shoes are a need. Shoes that light up are a want.',
      'Money runs out, so most people pay for needs first. What is left over can go on wants or into savings.',
      'Not sure which one it is? Ask: "What happens if I do not get this?" If the answer is "not much", it is a want.',
    ],
    questions: [
      {
        ask: 'Which of these is a need?',
        options: ['A sticker pack', 'Lunch for school', 'A new game'],
        answer: 1,
        explanation: 'Think about which one your body cannot go without.',
      },
      {
        ask: 'Mia has 2 CCD. Her water bottle is broken and she also likes a toy that costs 2 CCD. What do most people pay for first?',
        options: ['The toy', 'The water bottle', 'Neither one'],
        answer: 1,
        explanation: 'One of these is for drinking water every day. Needs usually come first.',
      },
      {
        ask: 'A warm coat is a need. What makes a coat a want?',
        options: ['It keeps you dry', 'It fits you well', 'It has your favourite cartoon on it'],
        answer: 2,
        explanation: 'Look for the part that is nice to have but does not keep you warm.',
      },
    ],
  },
  {
    id: 'saving',
    title: 'Saving for later',
    summary: 'Keeping some money now to buy something bigger later.',
    icon: 'i-target',
    tone: 'brand',
    steps: [
      'Saving means keeping some of your money instead of spending it all now.',
      'People save for things that cost more than they have today. A goal has a name and a price, like "kite, 6 CCD".',
      'You get there bit by bit. If you save 2 CCD each week, you have 6 CCD after 3 weeks.',
      'To see how long a goal takes, split the price by what you save each week. 10 CCD at 2 CCD a week is 5 weeks.',
      'Saved money is still your money. It is waiting in your jar until you choose to use it.',
    ],
    questions: [
      {
        ask: 'What does saving mean?',
        options: ['Spending all your money today', 'Keeping some money to use later', 'Giving all your money away'],
        answer: 1,
        explanation: 'Saving is about keeping some money for another day.',
      },
      {
        ask: 'A kite costs 6 CCD. You save 2 CCD each week. How many weeks until you can buy it?',
        options: ['2 weeks', '3 weeks', '6 weeks'],
        answer: 1,
        explanation: 'Count up in twos until you reach 6: 2, 4, 6.',
      },
      {
        ask: 'You have 3 CCD. A game costs 5 CCD. What can you do to get the game?',
        options: ['Save 2 more CCD, then buy it', 'Buy it now with 3 CCD', 'Nothing. You can never have it'],
        answer: 0,
        explanation: 'You are 2 CCD short today. More saving closes the gap.',
      },
    ],
  },
  {
    id: 'earning',
    title: 'Earning',
    summary: 'How people get money by doing work.',
    icon: 'i-gift',
    tone: 'accent',
    steps: [
      'Earning means getting money for doing something useful. Parents and guardians earn by doing a job.',
      'Children can earn too. You might wash the car, help in the garden or finish a lesson like this one.',
      'Before you start, agree on the job and the pay. "I wash the car and I get 1 CCD" is a clear deal.',
      'Bigger or harder jobs usually pay more than quick, easy ones.',
      'Money you earn can be spent, saved or shared. You choose, inside your family\'s rules.',
    ],
    questions: [
      {
        ask: 'What is earning?',
        options: ['Finding money on the ground', 'Getting money for doing work', 'Borrowing money from a friend'],
        answer: 1,
        explanation: 'Earning always starts with doing something useful.',
      },
      {
        ask: 'Sam will tidy the shed for his aunt. What should they agree on before he starts?',
        options: ['What the job is and what it pays', 'Nothing at all', 'What colour the shed is'],
        answer: 0,
        explanation: 'A clear deal says what you will do and what you will get.',
      },
      {
        ask: 'Which job would usually pay more?',
        options: ['Putting one cup in the sink', 'Feeding the cat once', 'Raking all the leaves in the garden'],
        answer: 2,
        explanation: 'Look for the job that takes the most time and effort.',
      },
    ],
  },
  {
    id: 'prices',
    title: 'Comparing prices',
    summary: 'The same thing can cost more in one shop than another.',
    icon: 'i-search',
    tone: 'info',
    steps: [
      'Shops choose their own prices. The same pencil can cost 1 CCD in one shop and 2 CCD in another.',
      'Comparing means looking at two or more prices before you buy.',
      'Check that you are comparing the same thing. A pack of 10 stickers for 2 CCD beats a pack of 5 for 2 CCD.',
      'Add up everything you will pay. A toy for 3 CCD with 2 CCD delivery costs 5 CCD in all.',
      'The lowest price is not always the best buy. A 1 CCD pen that breaks in a day costs more than a 2 CCD pen that lasts all year.',
    ],
    questions: [
      {
        ask: 'Shop A sells a ball for 3 CCD. Shop B sells the same ball for 2 CCD. Where do you pay less?',
        options: ['Shop A', 'Shop B', 'It is the same'],
        answer: 1,
        explanation: 'Find the smaller number. 2 is less than 3.',
      },
      {
        ask: 'Both packs cost 2 CCD. One has 5 stickers and one has 10. Which gives you more for your money?',
        options: ['The pack of 5', 'The pack of 10', 'They are the same'],
        answer: 1,
        explanation: 'The price is the same, so look at how many stickers you get.',
      },
      {
        ask: 'A toy costs 3 CCD and delivery costs 2 CCD. How much do you pay in all?',
        options: ['3 CCD', '2 CCD', '5 CCD'],
        answer: 2,
        explanation: 'Add the toy and the delivery together: 3 and 2.',
      },
    ],
  },
  {
    id: 'safe-online',
    title: 'Keeping money safe online',
    summary: 'Passwords, tricks and when to ask a parent or guardian.',
    icon: 'i-shield',
    tone: 'warn',
    steps: [
      'A password is like the key to your jar. Only you and your parent or guardian should know it.',
      'Real shops and real games never ask for your password in a message or a chat.',
      'Some messages are tricks. "You won a prize! Pay 1 CCD to get it" is a trick. Real prizes do not cost money.',
      'Tricksters like to rush you. "Hurry, only 2 minutes left!" is a sign to stop and think.',
      'If something feels odd, do not tap and do not pay. Show a parent or guardian you trust. Asking is always okay.',
    ],
    questions: [
      {
        ask: 'Who should know your password?',
        options: ['You and your parent or guardian', 'Your whole class', 'Anyone who asks nicely'],
        answer: 0,
        explanation: 'A password is like a key. Very few people should hold it.',
      },
      {
        ask: 'A message says: "You won a tablet! Pay 1 CCD to get it." What is it?',
        options: ['A lucky day', 'A trick', 'A gift from a friend'],
        answer: 1,
        explanation: 'Real prizes do not ask you to pay first.',
      },
      {
        ask: 'A pop-up says "Hurry! Pay now or lose your game forever!" What is the best thing to do?',
        options: ['Pay fast', 'Type in your password', 'Stop and show a parent or guardian'],
        answer: 2,
        explanation: 'Being rushed is a warning sign. Slowing down keeps you safe.',
      },
    ],
  },
];

export const lessonById = (id: string): Lesson | undefined => LESSONS.find((lesson) => lesson.id === id);

/** A lesson as the child's screen gets it: steps and questions, no answers and no explanations. */
export function publicLesson(lesson: Lesson) {
  return {
    id: lesson.id,
    title: lesson.title,
    summary: lesson.summary,
    icon: lesson.icon,
    tone: lesson.tone,
    steps: lesson.steps,
    questions: lesson.questions.map((q) => ({ ask: q.ask, options: q.options })),
  };
}

export interface Marked {
  /** True when every question was answered correctly. */
  passed: boolean;
  correct: number;
  total: number;
  /** One entry per wrong pick: which question (0-based) and a kind explanation. The right option is not named. */
  wrong: { question: number; explanation: string }[];
}

/**
 * Marks a set of answers: one option index per question, in order.
 * Returns undefined when the answers do not fit the lesson (wrong count, not a whole number, out of range).
 */
export function markAnswers(lesson: Lesson, answers: unknown): Marked | undefined {
  if (!Array.isArray(answers) || answers.length !== lesson.questions.length) return undefined;
  const wrong: Marked['wrong'] = [];
  for (const [index, question] of lesson.questions.entries()) {
    const pick: unknown = answers[index];
    if (typeof pick !== 'number' || !Number.isInteger(pick) || pick < 0 || pick >= question.options.length) return undefined;
    if (pick !== question.answer) wrong.push({ question: index, explanation: question.explanation });
  }
  const total = lesson.questions.length;
  return { passed: wrong.length === 0, correct: total - wrong.length, total, wrong };
}
