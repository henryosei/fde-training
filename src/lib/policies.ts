import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import { teams } from "@/lib/request-model";

const frontMatterSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  owner: z.enum(teams),
  updated: z.iso.date(),
});

export type Policy = z.infer<typeof frontMatterSchema> & {
  slug: string;
  /** The Markdown below the front matter. */
  body: string;
};

/** Throws an error that names the file if its front matter is not valid. */
export function parsePolicy(slug: string, source: string): Policy {
  const [, frontMatter, body] =
    /^---\r?\n([^]*?)\r?\n---\r?\n([^]*)$/.exec(source) ?? [];
  try {
    return {
      ...frontMatterSchema.parse(parse(frontMatter ?? "")),
      slug,
      body: body.trim(),
    };
  } catch (cause) {
    throw new Error(`Invalid front matter in ${slug}.md`, { cause });
  }
}

/**
 * Every policy, by title. Skips CLAUDE.md, the guide to writing them. Reads
 * are synchronous so that Next.js can include them in the prerendered pages.
 */
export function listPolicies(): Policy[] {
  const folder = path.join(process.cwd(), "content/policies");
  return readdirSync(folder)
    .filter((file) => file.endsWith(".md") && file !== "CLAUDE.md")
    .map((file) =>
      parsePolicy(
        path.basename(file, ".md"),
        readFileSync(path.join(folder, file), "utf8"),
      ),
    )
    .sort((a, b) => a.title.localeCompare(b.title));
}

/** Looks the slug up in the list, so it never becomes part of a file path. */
export function getPolicy(slug: string): Policy | undefined {
  return listPolicies().find((policy) => policy.slug === slug);
}
