import { Readable } from "node:stream";
import { buffer } from "node:stream/consumers";
import { createDeflate } from "node:zlib";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Audience } from "@/contracts/documents";
import type { TxContext } from "../db/client";
import { document, documentChunk } from "../db/schema";
import { createTestCompany, hasTestDb, initialCompanyId, useTestDb } from "../db/test-db";
import { testActor } from "../test-users";
import { deleteDocument, ingestDocument, listDocuments, saveDocument, searchDocuments, setAudience, type Run } from "./documents";
import type { Embed } from "./embed";
import { chunkText, DocumentError, extractText } from "./extract";

/** Every text lands on the same point: ranking never hides a row the filter should have removed. */
const embed: Embed = async (texts) => texts.map(() => [1, ...Array<number>(383).fill(0)]);

describe("extraction", () => {
  it("cuts long text into overlapping chunks within the size limit", () => {
    const chunks = chunkText("Una frase sobre café. ".repeat(200));
    expect(chunks.length).toBeGreaterThan(3);
    expect(chunks.every((chunk) => chunk.length <= 900)).toBe(true);
  });

  /** A one page PDF whose page content is the given stream, so the library really decodes it. */
  const pdf = (dictionary: string, stream: Buffer | string, keyword = "stream\n") => {
    const objects = [
      ["<< /Type /Catalog /Pages 2 0 R >>"],
      ["<< /Type /Pages /Kids [3 0 R] /Count 1 >>"],
      ["<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>"],
      [`<< /Length ${stream.length} ${dictionary} >> ${keyword}`, stream, "\nendstream"],
      ["<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"],
    ];
    const parts = objects.flatMap((object, i) => [`${i + 1} 0 obj\n`, ...object, "\nendobj\n"]);
    return Buffer.concat(["%PDF-1.7\n", ...parts, "trailer\n<< /Root 1 0 R >>\n%%EOF"].map((part) => Buffer.from(part)));
  };

  /** 900 MB of zeros, compressed without ever holding them. */
  const bomb = () => {
    const zeros = Buffer.alloc(1024 * 1024);
    return buffer(Readable.from(Array<Buffer>(900).fill(zeros)).pipe(createDeflate()));
  };

  const REFUSED = /demasiada memoria o tiempo/;

  it.each([
    ["a hex filter list with a comment", async () => pdf("/Filter [/ASCIIHexDecode % ]\n /FlateDecode]", (await bomb()).toString("hex") + ">")],
    ["junk after the stream keyword", async () => pdf("/Filter /FlateDecode", await bomb(), "stream x\n")],
    ["a 0x88 zlib header", async () => pdf("/Filter /FlateDecode", Buffer.concat([Buffer.from([0x88, 0x1c]), (await bomb()).subarray(2)]))],
  ])(
    "refuses a decompression bomb hidden by %s",
    async (_, file) => {
      await expect(extractText("application/pdf", await file())).rejects.toThrow(REFUSED);
    },
    60_000,
  );

  it("gives up on 5 MB of stream keywords within 10 s without blocking the event loop", async () => {
    const file = Buffer.from("%PDF-1.7\n" + "stream\n".repeat(750_000));
    let last = performance.now();
    let longestPause = 0;
    const beat = setInterval(() => {
      longestPause = Math.max(longestPause, performance.now() - last);
      last = performance.now();
    }, 20);
    const started = performance.now();
    try {
      await expect(extractText("application/pdf", file)).rejects.toThrow(DocumentError);
      longestPause = Math.max(longestPause, performance.now() - last);
    } finally {
      clearInterval(beat);
    }
    expect(performance.now() - started).toBeLessThan(10_000);
    expect(longestPause).toBeLessThan(500);
  }, 60_000);

  it("reads the text of a PDF and refuses non UTF-8 text files", async () => {
    const body = pdf("", "BT /F1 12 Tf 10 100 Td (Contrato de cafe) Tj ET");
    expect(await extractText("application/pdf", body)).toContain("Contrato de cafe");
    await expect(extractText("text/plain", Buffer.from([0xff, 0xfe, 0x41]))).rejects.toThrow(/UTF-8/);
  });
});

describe.skipIf(!hasTestDb)("documents (Postgres, two companies)", () => {
  const { rollback } = useTestDb();
  const runIn = (tx: TxContext): Run => (work) => work(tx.db);

  async function seed(tx: TxContext) {
    const own = await initialCompanyId(tx.db);
    const other = await createTestCompany(tx.db);
    await tx.db.delete(document);
    const add = async (companyId: typeof own, title: string, audience: Audience, text = `texto de ${title}`) => {
      const saved = await saveDocument(tx.db, testActor("a@x.co", "ADMIN", { companyId }), { title, mime: "text/plain", bytes: Buffer.from(text), audience });
      await ingestDocument(runIn(tx), saved.id, embed);
      return saved.id;
    };
    const ids = {
      secret: await add(own, "margenes.txt", "ADMIN", "CANARY margen 5%"),
      open: await add(own, "manual.txt", "ALL"),
      foreign: await add(other, "ajeno.txt", "ALL", "CANARY de otra empresa"),
    };
    const titles = async (companyId: typeof own, role: "ADMIN" | "USER") => (await searchDocuments(tx.db, { companyId, role }, "margen", 6, embed)).map((p) => p.title).sort();
    return { own, other, ids, add, titles };
  }

  it("never returns Administrator chunks to a User", () =>
    rollback(async (tx) => {
      const { own, titles } = await seed(tx);
      expect(await titles(own, "USER")).toEqual(["manual.txt"]);
      expect(await titles(own, "ADMIN")).toEqual(["manual.txt", "margenes.txt"]);
    }));

  it("never returns chunks of another company", () =>
    rollback(async (tx) => {
      const { other, titles } = await seed(tx);
      expect(await titles(other, "USER")).toEqual(["ajeno.txt"]);
      expect(await titles(other, "ADMIN")).toEqual(["ajeno.txt"]);
    }));

  it("moves the chunks with the audience, and only inside the company", () =>
    rollback(async (tx) => {
      const { own, other, ids, titles } = await seed(tx);
      await expect(setAudience(tx.db, other, ids.secret, "ALL")).rejects.toThrow(/no existe/);
      await expect(deleteDocument(tx.db, other, ids.secret)).rejects.toThrow(/no existe/);
      await setAudience(tx.db, own, ids.secret, "ALL");
      expect(await titles(own, "USER")).toEqual(["manual.txt", "margenes.txt"]);
      await setAudience(tx.db, own, ids.open, "ADMIN");
      expect(await titles(own, "USER")).toEqual(["margenes.txt"]);
      await deleteDocument(tx.db, own, ids.secret);
      expect(await titles(own, "USER")).toEqual([]);
      expect((await listDocuments(tx.db, own)).documents.map((d) => d.title)).toEqual(["manual.txt"]);
    }));

  it("is idempotent by content: no second document and no second set of chunks", () =>
    rollback(async (tx) => {
      const { own, ids, add } = await seed(tx);
      expect(await add(own, "margenes.txt", "ADMIN", "CANARY margen 5%")).toBe(ids.secret);
      await ingestDocument(runIn(tx), ids.secret, embed);
      expect(await tx.db.select().from(documentChunk).where(eq(documentChunk.documentId, ids.secret))).toHaveLength(1);
      expect((await listDocuments(tx.db, own)).documents).toHaveLength(2);
    }));

  it("marks a bad file as failed without retrying, and rethrows other failures so the job retries", () =>
    rollback(async (tx) => {
      const { own } = await seed(tx);
      const actor = testActor("a@x.co", "ADMIN", { companyId: own });
      const bad = await saveDocument(tx.db, actor, { title: "bad.txt", mime: "text/plain", bytes: Buffer.from([0, 1]), audience: "ADMIN" });
      await ingestDocument(runIn(tx), bad.id, embed);
      const good = await saveDocument(tx.db, actor, { title: "later.txt", mime: "text/plain", bytes: Buffer.from("hola"), audience: "ADMIN" });
      await expect(ingestDocument(runIn(tx), good.id, async () => Promise.reject(new Error("model down")))).rejects.toThrow("model down");
      const status = Object.fromEntries((await listDocuments(tx.db, own)).documents.map((d) => [d.title, d.status]));
      expect(status).toMatchObject({ "bad.txt": "failed", "later.txt": "failed" });
      await ingestDocument(runIn(tx), good.id, embed);
      expect((await listDocuments(tx.db, own)).documents.find((d) => d.id === good.id)).toMatchObject({ status: "ready", error: null });
    }));
});
