import {
  createStore,
  entries,
  set,
  del,
  delMany,
  clear,
  type UseStore,
} from "idb-keyval";
import { z } from "zod";
import {
  generatedStorySchema,
  isAppropriateStory,
  type GeneratedStory,
} from "./story-creator.ts";
import type { Level } from "./stories.ts";
import { scenePlanSchema, pageImagesSchema } from "./story-illustrations.ts";
import { illustrationPolicySchema } from "./illustration-policy.ts";
import { readingStorageKey, readingStorageScope } from "./reading-storage.ts";

export const BOOK_LIFETIME = 7 * 24 * 60 * 60 * 1000;
const coverSchema = z
  .string()
  .max(4_500_000)
  .refine(
    (value) =>
      /^\/images\/[a-z0-9-]+\.(png|webp|jpg)$/.test(value) ||
      /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(value),
  );
const recordSchema = z
  .object({
    version: z.literal(1),
    id: z.string().min(1).max(64),
    createdAt: z.number().finite(),
    expiresAt: z.number().finite(),
    level: z.enum(["paso", "reto"]),
    story: generatedStorySchema,
    cover: coverSchema.nullable(),
    atlas: z.boolean(),
    collection: z.boolean(),
    audioTokens: z.array(z.string().max(200)).length(6).optional(),
    illustrationPolicy: illustrationPolicySchema.optional(),
    illustrationPlan: scenePlanSchema.optional(),
    pageImages: pageImagesSchema.optional(),
  })
  .strict();
export type SavedBook = z.infer<typeof recordSchema>;
const stores = new Map<string, UseStore>();
function bookStore(scope: string) {
  const name = readingStorageKey("lee-contigo-books-v1", scope);
  let store = stores.get(name);
  if (!store) {
    store = createStore(name, "books");
    stores.set(name, store);
  }
  return store;
}

export function readSavedBook(
  value: unknown,
  now = Date.now(),
): SavedBook | null {
  const parsed = recordSchema.safeParse(value);
  if (!parsed.success) return null;
  const book = parsed.data;
  if (
    book.createdAt > now + 60_000 ||
    book.expiresAt !== book.createdAt + BOOK_LIFETIME ||
    book.expiresAt <= now ||
    !isAppropriateStory(book.story)
  )
    return null;
  return book;
}
export function makeSavedBook(story: GeneratedStory, level: Level): SavedBook {
  const createdAt = Date.now();
  return {
    version: 1,
    id: crypto.randomUUID(),
    createdAt,
    expiresAt: createdAt + BOOK_LIFETIME,
    level,
    story,
    cover: null,
    atlas: false,
    collection: false,
  };
}
export async function listSavedBooks(
  scope = readingStorageScope(),
): Promise<SavedBook[]> {
  const store = bookStore(scope);
  const all = await entries<IDBValidKey, unknown>(store);
  const valid: SavedBook[] = [];
  const discard: IDBValidKey[] = [];
  for (const [key, value] of all) {
    const book = readSavedBook(value);
    if (!book || key !== book.id) discard.push(key);
    else valid.push(book);
  }
  valid.sort((a, b) => b.createdAt - a.createdAt);
  if (discard.length) await delMany(discard, store);
  return valid;
}
export async function saveBook(book: SavedBook, scope = readingStorageScope()) {
  const valid = readSavedBook(book);
  if (!valid) throw new Error("InvalidSavedBook");
  await set(valid.id, valid, bookStore(scope));
  return listSavedBooks(scope);
}
export async function removeBook(id: string, scope = readingStorageScope()) {
  await del(id, bookStore(scope));
  return listSavedBooks(scope);
}
export async function clearBooks(scope = readingStorageScope()) {
  await clear(bookStore(scope));
}
