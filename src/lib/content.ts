import { getCollection, type CollectionEntry } from "astro:content";

// Published entries only; drafts never reach the built site.
export const projects = async () =>
  (await getCollection("projects", ({ data }) => !data.draft)).sort((a, b) => a.data.order - b.data.order);

export const posts = async () =>
  (await getCollection("posts", ({ data }) => !data.draft)).sort(
    (a, b) => b.data.published.valueOf() - a.data.published.valueOf(),
  );

// Reading time at 200 words a minute, at least one minute.
export const minutes = (post: CollectionEntry<"posts">) =>
  Math.max(1, Math.ceil((post.body ?? "").split(/\s+/).filter(Boolean).length / 200));

export const month = (d: Date) => d.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

export const isExternal = (url: string) => /^(https?:|mailto:)/.test(url);
