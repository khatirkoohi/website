import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const links = z.array(z.object({ label: z.string(), url: z.string() })).default([]);

// A project page: title, the problem, what was built, one number with its method, links.
const projects = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/projects" }),
  schema: z.object({
    title: z.string(),
    summary: z.string(), // one sentence for the Work list and link previews
    problem: z.string(),
    built: z.string(),
    number: z.object({ value: z.string(), label: z.string(), method: z.string() }),
    links,
    order: z.number().default(100), // lower comes first on the Work page
    draft: z.boolean().default(true), // pages read only entries with draft: false
  }),
});

const posts = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/posts" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    published: z.coerce.date(),
    updated: z.coerce.date().optional(),
    draft: z.boolean().default(true), // pages read only entries with draft: false
  }),
});

export const collections = { projects, posts };
