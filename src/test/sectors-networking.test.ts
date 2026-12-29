// Networking & VPN sector (29 Dec): network tools, without pulling LLM proxies, blockchains or deploy tools.
import { describe, expect, it } from "vitest";

import { sectorCoverage } from "@/lib/sector-coverage";
import { SECTOR_NAMES, guessSector, sweepSector, topicSector } from "@/lib/sectors";
import { SECTOR_CEILING, STAGED_SECTORS } from "@/lib/staged-sectors";

const NET = "Networking & VPN";

describe("Networking & VPN sector", () => {
  it("is the last sector, swept by vpn and wireguard", () => {
    expect(SECTOR_NAMES.at(-1)).toBe(NET);
    expect(sweepSector({ sector: NET, query: "topic:vpn" }, ["vpn"])).toBe(NET);
    expect(topicSector(["wireguard", "tailscale"])).toBe(NET);
  });

  it("places network tools by their own tags", () => {
    expect(topicSector(["tailscale", "self-hosted-vpn"])).toBe(NET);
    expect(topicSector(["socks5", "shadowsocks"])).toBe(NET);
    expect(topicSector(["dns-resolver", "rust"])).toBe(NET);
    expect(topicSector(["packet-capture", "pcap"])).toBe(NET);
  });

  it("does not take proxy, dns, p2p or networking alone", () => {
    expect(topicSector(["proxy", "llm-proxy"])).not.toBe(NET);
    expect(topicSector(["dns", "domain"])).toBeNull();
    expect(guessSector(["p2p", "peer-to-peer"], "Go")).toBe("Go");
    expect(guessSector(["networking", "io"], "C")).toBe("Systems");
  });

  it("lets a sector named by another sweep topic win", () => {
    expect(topicSector(["wireguard", "kubernetes"])).toBe("Cloud & Infra");
    expect(topicSector(["wireguard", "blockchain"])).toBe("Web3");
  });

  it("is no longer staged, and the ceiling is 43", () => {
    expect(STAGED_SECTORS.map((s) => s.name)).not.toContain(NET);
    expect(SECTOR_CEILING).toBe(43);
    expect(SECTOR_NAMES.length + STAGED_SECTORS.length).toBeLessThanOrEqual(SECTOR_CEILING);
  });

  it("says plainly what it doesn't check", () => {
    const c = sectorCoverage(NET);
    expect(c?.level).toBe("basic");
    expect(c?.notChecked).toMatch(/connected to or run/);
  });
});
