// Reads the text of one PDF (stdin) in a process of its own: src/server/rag/extract.ts starts it and may kill it.
// Arguments: max resident bytes, max pages, max characters. Output: "ready\n", then {"text"} or {"error"}.
import { once } from "node:events";
import { writeFileSync } from "node:fs";
import { buffer } from "node:stream/consumers";
import { Worker } from "node:worker_threads";

const [maxRss, maxPages, maxChars] = process.argv.slice(2).map(Number);

// Linux: if the container runs out of memory anyway, the kernel kills this process and not the web server.
try {
  writeFileSync("/proc/self/oom_score_adj", "1000");
} catch {}

// The memory cap. Resident memory counts the ArrayBuffers that --max-old-space-size does not, and a thread
// keeps checking while the main one is busy parsing.
const watchdog = new Worker(
  `const { workerData } = require("node:worker_threads");
   setInterval(() => { if (process.memoryUsage.rss() > workerData) process.kill(process.pid, "SIGKILL"); }, 10);`,
  { eval: true, workerData: maxRss },
);
await once(watchdog, "online");
watchdog.unref();

// The PDF library prints its warnings on stdout, which carries the result.
console.log = console.info = console.warn = () => {};
const { getDocumentProxy } = await import("unpdf");
process.stdout.write("ready\n");

async function read(bytes) {
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  if (pdf.numPages > maxPages) return { error: "pages" };
  let text = "";
  for (let number = 1; number <= pdf.numPages && text.length <= maxChars; number++) {
    const content = await (await pdf.getPage(number)).getTextContent();
    for (const item of content.items) if ("str" in item) text += item.str + (item.hasEOL ? "\n" : " ");
    text += "\n\n";
  }
  return { text: text.slice(0, maxChars + 1) };
}

const bytes = await buffer(process.stdin);
const result = await read(bytes).catch(() => ({ error: "unreadable" }));
process.stdout.write(JSON.stringify(result), () => process.exit(0));
