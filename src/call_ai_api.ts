const token = process.env.GITHUB_TOKEN;
const endpoint = "https://models.github.ai/inference";
const model = "openai/gpt-5-mini";

async function getFetch() {
  // prefer global fetch (Node 18+). Fallback to node-fetch if not available.
  const g = globalThis as any;
  if (typeof g.fetch === "function") return g.fetch.bind(g);
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const nf = require("node-fetch");
    return nf.default || nf;
  } catch (e) {
    throw new Error("No fetch available. Install node-fetch or use Node 18+.");
  }
}

export async function main() {
  if (!token) {
    console.error("Please set the GITHUB_TOKEN environment variable.");
    process.exit(1);
  }

  const fetchFn = await getFetch();

  const messages = [
      { role: "system", content: "You are a helpful assistant." },
      { role: "user", content: "What is the capital of France?" },
    ];

  const body = {
    model,
    messages: messages,
  } as any;

  const url = `${endpoint}/chat/completions`;

  const resp = await fetchFn(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });

  if (!resp.ok) {
    const txt = await resp.text().catch(() => "<no body>");
    console.error(`Request failed: ${resp.status} ${resp.statusText}`);
    console.error(txt);
    process.exit(1);
  }

  const data = await resp.json().catch((e: any) => {
    console.error("Failed to parse JSON response:", e);
    process.exit(1);
  });

  const content = data?.choices?.[0]?.message?.content;
  if (content) console.log(content);
  else console.log(JSON.stringify(data, null, 2));
}

if (require.main === module) {
  main().catch((err) => {
    console.error("The sample encountered an error:", err?.message ?? err);
    process.exit(1);
  });
}

