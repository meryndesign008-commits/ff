import type { Question, Review } from '@/types';

import { SEED_NOW, SEED_PRODUCTS, SELLERS } from './catalog';

/** Small deterministic PRNG so generated reviews are identical on every launch. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const REVIEWERS: [name: string, city: string][] = [
  ['Abena Mensah', 'Accra'], ['Kwame Boateng', 'Kumasi'], ['Akosua Asante', 'Takoradi'], ['Yaw Darko', 'Tema'],
  ['Efua Quaye', 'Cape Coast'], ['Kojo Antwi', 'Koforidua'], ['Adwoa Sarpong', 'Sunyani'], ['Nii Lamptey', 'Accra'],
  ['Fuseini Alhassan', 'Tamale'], ['Esi Arthur', 'Ho'], ['Charlotte Hughes', 'Leeds'], ['James Whitfield', 'Bristol'],
  ['Priya Patel', 'Leicester'], ['Tom Gallagher', 'Liverpool'], ['Sophie Clarke', 'Brighton'], ['Daniel Okafor', 'London'],
  ['Hannah Fraser', 'Glasgow'], ['Kwabena Osei', 'Croydon'], ['Megan Evans', 'Cardiff'], ['Yaa Amponsah', 'Milton Keynes'],
];

const TEXT: Record<number, [title: string, body: string][]> = {
  5: [
    ['Exactly as described', 'Arrived well packed and looks even better in person. The quality is obvious the moment you open the box.'],
    ['Worth every pesewa', 'I was nervous ordering across borders but tracking was accurate at every step and it came two days early.'],
    ['Tastes like home', 'My mum in Kumasi approved, which is the only review that matters. Will be ordering again for the family.'],
    ['Brilliant - buying another', 'Bought one for myself and immediately ordered a second as a gift. Seller answered my question within the hour.'],
    ['Lovely quality', 'You can tell this was made with care. Customs was already paid at checkout so there was nothing extra on delivery.'],
    ['Five stars', 'Does exactly what it says. Smooth delivery, proper packaging, no surprises.'],
  ],
  4: [
    ['Very good, small niggle', 'Really happy overall. Knocked off a star because the outer box was a bit dented, but the item itself was perfect.'],
    ['Good value', 'Solid quality for the price. Sea freight took the full seven weeks, so choose air if you are in a hurry.'],
    ['Happy with it', 'Looks like the photos and feels sturdy. Sizing runs slightly small, so consider going one up.'],
    ['Recommended', 'Arrived on the last day of the estimate but in great condition. Would buy from this seller again.'],
  ],
  3: [
    ['It’s okay', 'Does the job. The colour is a little different from the pictures and delivery was at the slow end of the estimate.'],
    ['Decent but not amazing', 'Fine for the price. I expected slightly better finishing for something described as premium.'],
  ],
  2: [
    ['Not quite what I expected', 'Smaller than I imagined and the packaging had opened in transit. The seller did offer a partial refund.'],
    ['Disappointed', 'The quality is below the photos. Returning it - the return process was at least straightforward.'],
  ],
  1: [['Arrived damaged', 'Came with a crack along one side. Support sorted a refund quickly but I was really looking forward to it.']],
};

const QUESTIONS: [question: string, answer?: string][] = [
  ['Can this be delivered to both Ghana and the UK?', 'Yes. Choose your delivery address at checkout and we will show the options and cost for that country.'],
  ['How long does air freight take?', 'Usually 5–9 days door to door, including customs clearance.'],
  ['Is this the same as the one in the photos?', 'Yes - the photos are of our own stock. Handmade items vary very slightly from piece to piece.'],
  ['Do you offer gift wrapping?', 'We can add a handwritten note for free. Message us after ordering with what you would like it to say.'],
  ['Will there be customs charges on delivery?', 'No. The estimated duties and taxes shown at checkout are paid upfront, so the courier will not ask for anything.'],
  ['Is there a warranty?'],
];

function pickRating(rand: () => number, quality: number): number {
  // Spread ratings around the target quality.
  const r = quality + (rand() - 0.42) * 2.1;
  return Math.max(1, Math.min(5, Math.round(r)));
}

function generate(): { reviews: Review[]; questions: Question[] } {
  const reviews: Review[] = [];
  const questions: Question[] = [];
  const day = 86_400_000;
  SEED_PRODUCTS.forEach((product) => {
    const rand = mulberry32(hash(product.id));
    const seller = SELLERS.find((s) => s.id === product.sellerId);
    for (let i = 0; i < product.seedReviewCount; i += 1) {
      const rating = pickRating(rand, product.reviewQuality);
      const pool = TEXT[rating];
      const [title, body] = pool[Math.floor(rand() * pool.length)];
      const [author, authorCity] = REVIEWERS[Math.floor(rand() * REVIEWERS.length)];
      const withPhoto = rating >= 4 && rand() < 0.35;
      reviews.push({
        id: `rv-${product.id}-${i}`,
        productId: product.id,
        userId: `seed-${i}`,
        author,
        authorCity,
        rating,
        title,
        body,
        photos: withPhoto ? product.images.slice(0, 1 + Math.floor(rand() * Math.min(2, product.images.length))) : [],
        createdAt: new Date(SEED_NOW - Math.floor(2 + rand() * 160) * day).toISOString(),
        verified: rand() < 0.85,
      });
    }
    const qCount = product.seedReviewCount === 0 ? 0 : Math.floor(rand() * 3) + 1;
    for (let i = 0; i < qCount; i += 1) {
      const [question, answer] = QUESTIONS[Math.floor(rand() * QUESTIONS.length)];
      if (questions.some((q) => q.productId === product.id && q.question === question)) continue;
      const [askedBy] = REVIEWERS[Math.floor(rand() * REVIEWERS.length)];
      questions.push({
        id: `q-${product.id}-${i}`,
        productId: product.id,
        question,
        askedBy: askedBy.split(' ')[0],
        answer,
        answeredBy: answer ? seller?.name : undefined,
        createdAt: new Date(SEED_NOW - Math.floor(3 + rand() * 90) * day).toISOString(),
      });
    }
  });
  reviews.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { reviews, questions };
}

const generated = generate();

export const SEED_REVIEWS: Review[] = generated.reviews;
export const SEED_QUESTIONS: Question[] = generated.questions;
