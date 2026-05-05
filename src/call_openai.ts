import OpenAI from "openai";

async function main() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error("Please set the OPENAI_API_KEY environment variable to run this script.");
    process.exit(1);
  }

  const client = new OpenAI({ apiKey });
  const model = process.env.OPENAI_MODEL || "gpt-3.5-turbo";
  const prompt = process.argv.slice(2).join(" ") || "Say hello.";

  try {
    const resp = await client.chat.completions.create({
      model,
      messages: [
        { role: "system", content: "You are a helpful assistant." },
        { role: "user", content: prompt },
      ],
    });

    const content = resp.choices?.[0]?.message?.content;
    if (content) {
      console.log(content);
    } else {
      console.log(JSON.stringify(resp, null, 2));
    }
  } catch (err: any) {
    console.error("Error calling OpenAI API:", err?.message ?? err);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Unhandled error:", err);
  process.exit(1);
});
