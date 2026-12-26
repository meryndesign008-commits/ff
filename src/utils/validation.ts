import { z } from 'zod';

import { GH_REGIONS } from '@/config/countries';

const required = (label: string) => z.string().trim().min(1, `${label} is required`);

/** +233 followed by 9 digits (network code 2x/5x). Also accepts a local 0XXXXXXXXX number. */
export const GH_PHONE_REGEX = /^(?:\+233|0)[25]\d{8}$/;
/** +44 followed by 10 digits. Also accepts a local 0XXXXXXXXXX number. */
export const UK_PHONE_REGEX = /^(?:\+44|0)[1-9]\d{9}$/;
/** GhanaPost GPS digital address, e.g. GA-183-8164. */
export const GHANA_POST_GPS_REGEX = /^[A-Z][A-Z0-9]-\d{3,4}-\d{4}$/;
/** UK postcode, e.g. SW1A 1AA, M1 1AE, B33 8TH. */
export const UK_POSTCODE_REGEX = /^(GIR ?0AA|[A-PR-UWYZ]([0-9]{1,2}|([A-HK-Y][0-9]([0-9ABEHMNPRV-Y])?)|[0-9][A-HJKPS-UW]) ?[0-9][ABD-HJLNP-UW-Z]{2})$/;

const stripSpaces = (v: string) => v.replace(/[\s()-]/g, '');

export function normaliseGhPhone(input: string): string {
  const v = stripSpaces(input);
  return v.startsWith('0') ? `+233${v.slice(1)}` : v;
}

export function normaliseUkPhone(input: string): string {
  const v = stripSpaces(input);
  return v.startsWith('0') ? `+44${v.slice(1)}` : v;
}

export function normaliseUkPostcode(input: string): string {
  const v = input.toUpperCase().replace(/\s+/g, '');
  return v.length > 3 ? `${v.slice(0, -3)} ${v.slice(-3)}` : v;
}

const ghPhone = z
  .string()
  .trim()
  .min(1, 'Phone number is required')
  .refine((v) => GH_PHONE_REGEX.test(stripSpaces(v)), 'Enter a valid Ghana number, e.g. +233 24 123 4567');

const ukPhone = z
  .string()
  .trim()
  .min(1, 'Phone number is required')
  .refine((v) => UK_PHONE_REGEX.test(stripSpaces(v)), 'Enter a valid UK number, e.g. +44 7700 900123');

const addressBase = {
  label: required('Label').max(24, 'Keep the label under 24 characters'),
  fullName: required('Full name').min(3, 'Enter the recipient’s full name'),
  isDefault: z.boolean(),
};

export const ghAddressSchema = z.object({
  ...addressBase,
  country: z.literal('GH'),
  phone: ghPhone,
  region: z.enum(GH_REGIONS, { message: 'Choose a region' }),
  city: required('City / town'),
  area: required('Area / neighbourhood'),
  landmark: required('Landmark').min(3, 'Add a landmark couriers can find'),
  ghanaPostGps: z
    .string()
    .trim()
    .min(1, 'GhanaPost GPS address is required')
    .refine((v) => GHANA_POST_GPS_REGEX.test(v.toUpperCase().replace(/\s/g, '')), 'Use the format GA-183-8164'),
});

export const ukAddressSchema = z.object({
  ...addressBase,
  country: z.literal('UK'),
  phone: ukPhone,
  line1: required('Address line 1'),
  line2: z.string().trim().optional(),
  town: required('Town / city'),
  county: z.string().trim().optional(),
  postcode: z
    .string()
    .trim()
    .min(1, 'Postcode is required')
    .refine((v) => UK_POSTCODE_REGEX.test(v.toUpperCase().trim()), 'Enter a valid UK postcode, e.g. SW1A 1AA'),
});

export const addressSchema = z.discriminatedUnion('country', [ghAddressSchema, ukAddressSchema]);

export type GhAddressForm = z.infer<typeof ghAddressSchema>;
export type UkAddressForm = z.infer<typeof ukAddressSchema>;
export type AddressForm = z.infer<typeof addressSchema>;

const email = z.string().trim().min(1, 'Email is required').email('Enter a valid email address');
const password = z
  .string()
  .min(8, 'Use at least 8 characters')
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'Include a letter and a number');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});
export type LoginForm = z.infer<typeof loginSchema>;

export const signupSchema = z
  .object({
    name: required('Full name').min(3, 'Enter your full name'),
    email,
    country: z.enum(['GH', 'UK']),
    phone: z.string().trim().min(1, 'Phone number is required'),
    password,
    acceptTerms: z.boolean().refine((v) => v, 'Please accept the terms to continue'),
  })
  .refine((v) => (v.country === 'GH' ? GH_PHONE_REGEX : UK_PHONE_REGEX).test(stripSpaces(v.phone)), {
    path: ['phone'],
    message: 'Enter a valid mobile number for the selected country',
  });
export type SignupForm = z.infer<typeof signupSchema>;

export const forgotSchema = z.object({ email });
export type ForgotForm = z.infer<typeof forgotSchema>;

export const resetSchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'),
  password,
});
export type ResetForm = z.infer<typeof resetSchema>;

export const profileSchema = z.object({
  name: required('Full name').min(3, 'Enter your full name'),
  email,
  phone: z.string().trim().min(7, 'Enter a valid phone number'),
});
export type ProfileForm = z.infer<typeof profileSchema>;

export const reviewSchema = z.object({
  rating: z.number().min(1, 'Tap a star to rate').max(5),
  title: required('Title').max(60, 'Keep the title under 60 characters'),
  body: z.string().trim().min(10, 'Tell us a little more (10+ characters)'),
});
export type ReviewForm = z.infer<typeof reviewSchema>;

export const returnSchema = z.object({
  reason: required('Reason'),
  details: z.string().trim().min(10, 'Describe the issue (10+ characters)'),
});
export type ReturnForm = z.infer<typeof returnSchema>;

export const questionSchema = z.object({
  question: z.string().trim().min(8, 'Ask a full question (8+ characters)').max(200, 'Keep it under 200 characters'),
});
export type QuestionForm = z.infer<typeof questionSchema>;

/** Card details are validated in memory only and are never persisted or sent to the API. */
export const cardSchema = z.object({
  holder: required('Name on card'),
  number: z
    .string()
    .refine((v) => /^\d{15,16}$/.test(v.replace(/\s/g, '')), 'Enter a 15 or 16 digit card number'),
  expiry: z.string().refine((v) => /^(0[1-9]|1[0-2])\/\d{2}$/.test(v), 'Use MM/YY'),
  cvv: z.string().regex(/^\d{3,4}$/, '3 or 4 digits'),
});
export type CardForm = z.infer<typeof cardSchema>;

export const momoSchema = z.object({
  phone: ghPhone,
});
export type MomoForm = z.infer<typeof momoSchema>;
