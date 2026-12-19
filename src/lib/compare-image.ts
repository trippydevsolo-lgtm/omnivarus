// Browser-only: draws the shareable comparison card on a canvas and returns it as a PNG.
export type CardRepo = { name: string; stats: [string, string][] };

export async function compareCard(
  repos: CardRepo[],
  verdictLines: string[],
  url: string,
): Promise<Blob> {
  await document.fonts.ready;
  const W = 1200;
  const H = 630;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("Canvas is not available");
  const css = getComputedStyle(document.documentElement);
  const green = css.getPropertyValue("--signal").trim() || "#3df58a";
  const muted = "#9aa39d";
  c.fillStyle = "#000";
  c.fillRect(0, 0, W, H);
  c.strokeStyle = green;
  c.lineWidth = 2;
  c.strokeRect(24, 24, W - 48, H - 48);

  const fit = (text: string, max: number) => {
    let t = text;
    while (t.length > 3 && c.measureText(t).width > max) t = `${t.slice(0, -2).trimEnd()}…`;
    return t;
  };
  c.fillStyle = green;
  c.font = "500 20px 'JetBrains Mono', monospace";
  c.fillText("// OMNIVARUS · HEAD-TO-HEAD", 64, 84);

  const colW = (W - 128) / repos.length;
  repos.forEach((r, i) => {
    const x = 64 + i * colW;
    c.fillStyle = "#fff";
    c.font = `700 ${repos.length > 2 ? 24 : 34}px 'Unbounded', sans-serif`;
    c.fillText(fit(r.name, colW - 24), x, 150);
    r.stats.forEach(([label, value], j) => {
      const y = 204 + j * 62;
      c.fillStyle = muted;
      c.font = "400 15px 'JetBrains Mono', monospace";
      c.fillText(label.toUpperCase(), x, y);
      c.fillStyle = j === 0 ? green : "#fff";
      c.font = "700 28px 'Unbounded', sans-serif";
      c.fillText(fit(value, colW - 24), x, y + 32);
    });
  });

  c.strokeStyle = "#2a2f2c";
  c.beginPath();
  c.moveTo(64, 448);
  c.lineTo(W - 64, 448);
  c.stroke();
  c.font = "400 17px 'Space Grotesk', sans-serif";
  verdictLines.slice(0, 4).forEach((line, i) => {
    c.fillStyle = "#e6ebe7";
    c.fillText(fit(line, W - 128), 64, 478 + i * 26);
  });
  c.fillStyle = muted;
  c.font = "400 15px 'JetBrains Mono', monospace";
  c.fillText(fit(url, W - 128), 64, H - 44);

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not draw the image"))),
      "image/png",
    ),
  );
}
