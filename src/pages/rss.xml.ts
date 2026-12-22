import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { title, description, getPosts } from '../site';

export async function GET(context: APIContext) {
  const posts = await getPosts();
  return rss({
    title,
    description,
    site: context.site!,
    items: posts.map(({ id, data }) => ({
      title: data.title,
      description: data.description,
      pubDate: data.date,
      link: `/posts/${id}/`,
    })),
  });
}
