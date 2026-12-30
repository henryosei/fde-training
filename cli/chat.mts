// Talk to WorkBot in a terminal: pnpm chat, or pnpm chat openai.
// /research <question> answers from the policies and the web, with sources.
// /cost shows what this session has spent.
import { createInterface } from "node:readline";
import { anthropic, openai } from "@/lib/providers";
import { research } from "@/lib/research";
import { createSession } from "@/lib/session";
import { systemPrompt } from "@/lib/system-prompt";
import { terminalEvents } from "@/lib/terminal";
import { toolbox } from "@/lib/toolbox";

const provider = process.argv[2] === "openai" ? openai() : anthropic();
const session = createSession();

const lines = createInterface({ input: process.stdin, output: process.stdout });
lines.prompt();
for await (const line of lines) {
  const [command, ...words] = line.trim().split(/\s+/);
  if (command === "/cost") console.log(`${session.cost()}\n`);
  else if (command !== "/research") {
    if (command) await answer(line, false);
  } else if (words.length) await answer(words.join(" "), true);
  else console.log("Type a question after /research\n");
  lines.prompt();
}
// An open database connection would keep the process alive.
process.exit();

async function answer(content: string, withResearch: boolean) {
  const { messages, record } = session;
  const show = terminalEvents((text) => process.stdout.write(text));
  let reply = "";
  const text = (delta: string) => {
    reply += delta;
    show.text(delta);
  };
  messages.push({ role: "user", content });
  try {
    if (withResearch) {
      await research(content, provider, {
        step: show.step,
        text,
        spend: record,
      });
    } else {
      const [model] = provider.models;
      const usage = await provider.stream(
        { model: model.id, system: systemPrompt, messages, tools: toolbox() },
        { text, tool: show.tool },
      );
      record(model, usage);
    }
    messages.push({ role: "assistant", content: reply });
    console.log("\n");
  } catch (error) {
    // Forgotten, so that the next question starts from a complete exchange.
    messages.pop();
    console.error(`\n${error instanceof Error ? error.message : error}\n`);
  }
}
