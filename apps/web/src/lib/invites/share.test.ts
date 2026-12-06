import { describe, expect, it } from "vitest";
import { inviteMessage, whatsappShareUrl } from "./share";

const URL = "https://lovora.app/join/tok_abc123";

describe("inviteMessage", () => {
  it("names the world, the product, and the one-time rules", () => {
    const text = inviteMessage("Our World", URL);
    expect(text).toContain('"Our World"');
    expect(text).toContain("Lovora");
    expect(text).toContain("works once");
    expect(text).toContain("expires in 7 days");
    expect(text).toContain(URL);
  });

  it("omits the world name rather than quoting an empty string", () => {
    for (const name of [null, undefined, "", "   "]) {
      const text = inviteMessage(name, URL);
      expect(text).not.toContain('""');
      expect(text).toContain("You're invited to —");
    }
  });

  it("keeps the url on its own last line so chat apps preview it", () => {
    const lines = inviteMessage("Us", URL).split("\n");
    expect(lines[lines.length - 1]).toBe(URL);
  });
});

describe("whatsappShareUrl", () => {
  it("pre-fills the composer with the full encoded message", () => {
    const href = whatsappShareUrl(inviteMessage("Us", URL));
    expect(href.startsWith("https://wa.me/?text=")).toBe(true);
    const text = decodeURIComponent(href.slice("https://wa.me/?text=".length));
    expect(text).toContain('"Us"');
    expect(text).toContain(URL);
  });

  it("encodes newlines and spaces for use in an href", () => {
    const href = whatsappShareUrl("line one\nline two");
    expect(href).toContain("%0A");
    expect(href).not.toContain(" ");
  });
});
