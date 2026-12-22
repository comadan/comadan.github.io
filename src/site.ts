import { getCollection } from 'astro:content';

export const title = 'Dan Yoo ML/AI Notes';
export const description = 'Research, demos and opinion on machine learning and AI.';
export const sections = ['Demos & Research', 'Opinion & Speculation'] as const;

/** Newest first. Drafts show up in `npm run dev` but never in a build. */
export async function getPosts() {
  const posts = await getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft);
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export const formatDate = (date: Date) =>
  date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
