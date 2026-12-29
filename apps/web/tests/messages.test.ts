import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import th from "../messages/th.json";

type Tree = { [key: string]: string | Tree };

const flatten = (tree: Tree, prefix = ""): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "string" ? [[prefix + key, value]] : flatten(value, `${prefix}${key}.`),
  );

/** Names of the values a message needs, such as {date}. */
const placeholders = (message: string) =>
  [...new Set([...message.matchAll(/\{(\w+)[,}]/g)].map((match) => match[1]))].sort();

/** Links and other tags a message contains, such as <privacy>. */
const tags = (message: string) => [...message.matchAll(/<(\w+)>/g)].map((match) => match[1]).sort();

const english = new Map(flatten(en));

describe.each([["th", th]])("messages in %s", (_, messages) => {
  const translated = new Map(flatten(messages));

  it("cover the same texts as English", () => {
    expect([...translated.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it("contain the same links as English", () => {
    for (const [key, message] of translated) {
      expect(tags(message), key).toEqual(tags(english.get(key) ?? ""));
    }
  });

  it("use no value that the page does not pass", () => {
    for (const [key, message] of translated) {
      const known = placeholders(english.get(key) ?? "");
      // A branch such as {days} inside a plural looks like a value but is only text.
      const unknown = placeholders(message).filter(
        (name) => /^[a-z_]+$/i.test(name ?? "") && !known.includes(name),
      );
      expect(unknown, key).toEqual([]);
    }
  });
});
