import { openai } from "../../config/openai";

export interface ResearchSource {
  title: string;
  url: string;
}

export interface ResearchResult {
  summary: string;
  sources: ResearchSource[];
}

export async function researchTopic(
  topic: string
): Promise<ResearchResult> {
  const response = await openai.responses.create({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
 
    tools: [
      {
        type: "web_search"
      }
    ],
 
    input: `
Research the topic "${topic}" for a technical
LinkedIn post.
 
Find:
1. Important concepts.
2. Recent developments where verifiable.
3. Practical engineering challenges.
4. Three interesting content angles.
 
Use reliable sources.
Do not invent references.
    `
  });
 
  const sources = new Map<string, ResearchSource>();
 
  for (const output of response.output) {
    if (output.type !== "message") {
      continue;
    }
 
    for (const content of output.content) {
      if (content.type !== "output_text") {
        continue;
      }
 
      for (const annotation of content.annotations ?? []) {
        if (annotation.type === "url_citation") {
          sources.set(annotation.url, {
            title: annotation.title || annotation.url,
            url: annotation.url
          });
        }
      }
    }
  }
 
  return {
    summary: response.output_text,
    sources: [...sources.values()]
  };
}
