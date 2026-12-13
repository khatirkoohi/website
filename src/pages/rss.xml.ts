import rss from "@astrojs/rss";
import type { APIRoute } from "astro";
import { facts } from "../facts";
import { posts } from "../lib/content";

// RSS feed of published posts.
export const GET: APIRoute = async ({ site }) =>
  rss({
    title: `${facts.name} · Writing`,
    description: `Writing by ${facts.name}, ${facts.title}.`,
    site: site!,
    items: (await posts()).map((p) => ({
      title: p.data.title,
      description: p.data.description,
      pubDate: p.data.published,
      link: `/writing/${p.id}/`,
    })),
  });
