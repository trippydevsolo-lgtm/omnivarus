import { describe, expect, it } from "vitest";

import { authorEnglish } from "@/lib/author-english";

describe("authorEnglish", () => {
  it("pulls out the English an author wrote after Chinese", () => {
    expect(
      authorEnglish(
        ":octocat: 分享 GitHub 上有趣、入门级的开源项目。Share interesting, entry-level open source projects on GitHub.",
      ),
    ).toBe("Share interesting, entry-level open source projects on GitHub.");
  });

  it("pulls out English that comes first", () => {
    expect(
      authorEnglish(
        "An open-source, privacy-first, self-hosted knowledge workspace where humans and AI agents work together 开源、隐私优先",
      ),
    ).toBe(
      "An open-source, privacy-first, self-hosted knowledge workspace where humans and AI agents work together",
    );
  });

  it("keeps a short English line with a small word in it", () => {
    expect(authorEnglish("蒸馏任何人的思维方式——心智模型。Distill how anyone thinks.")).toBe(
      "Distill how anyone thinks.",
    );
  });

  it("works for the part after a pipe", () => {
    expect(
      authorEnglish(
        "📡 Your personal AI news radar. Less noise, more signal. | 用 AI 构建你专属的新闻雷达",
      ),
    ).toBe("📡 Your personal AI news radar. Less noise, more signal.");
  });

  it("ignores product names and lists with no sentence", () => {
    expect(
      authorEnglish("dsh-go — DeepSeek Harness Claude Code Codex Antigravity等Agent装进口袋"),
    ).toBeNull();
    expect(
      authorEnglish("支持简中、繁中、English、日本語，提供 Python, Java, C++, C, C#, JS, Go"),
    ).toBeNull();
    expect(authorEnglish("Kuboard v4 官方文档（zh/en 双语）")).toBeNull();
  });

  it("returns null when there is nothing but English or nothing at all", () => {
    expect(authorEnglish("Node.js JavaScript runtime")).toBeNull();
    expect(authorEnglish("A fast tool for the terminal, with café support")).toBeNull();
    expect(
      authorEnglish("π RuView turns commodity WiFi signals into real-time spatial intelligence"),
    ).toBeNull();
    expect(authorEnglish("Supporting multi-protocol (Vmess, Tun, MTProto، AmneziaWG)")).toBeNull();
    expect(authorEnglish(null)).toBeNull();
    expect(authorEnglish("")).toBeNull();
  });

  it("returns null for text only in another script", () => {
    expect(authorEnglish("基于自定义规则的番剧采集APP，支持流媒体在线观看")).toBeNull();
    expect(authorEnglish("Утилита для управления пакетами")).toBeNull();
  });

  it("works for Japanese and Korean too", () => {
    expect(authorEnglish("高速なツールです。A fast tool for your terminal.")).toBe(
      "A fast tool for your terminal.",
    );
    expect(authorEnglish("빠른 도구 - A fast tool for your terminal")).toBe(
      "A fast tool for your terminal",
    );
  });
});
