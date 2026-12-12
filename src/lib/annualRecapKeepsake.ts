import { RECAP_ART } from "./annualRecap";

export async function saveRecapKeepsake({ year, title, period, stats }: {
  year: number; title: string; period: string; stats: { label: string; value: string }[];
}): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas_unavailable");
  const art = new Image();
  art.src = RECAP_ART;
  const artReady = await art.decode().then(() => true, () => false);
  ctx.fillStyle = "#f7eddb";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#20372d";
  ctx.fillRect(56, 56, 968, 630);
  if (artReady) {
    const width = Math.min(art.naturalWidth, art.naturalHeight * 968 / 630);
    const height = width * 630 / 968;
    ctx.drawImage(art, (art.naturalWidth - width) / 2, (art.naturalHeight - height) / 2, width, height, 56, 56, 968, 630);
  }
  const shade = ctx.createLinearGradient(0, 428, 0, 686);
  shade.addColorStop(0, "#12281d00");
  shade.addColorStop(1, "#12281de6");
  ctx.fillStyle = shade;
  ctx.fillRect(56, 428, 968, 258);

  ctx.fillStyle = "#f8e8c9";
  ctx.font = "36px Georgia, serif";
  ctx.fillText("Frienden", 102, 623, 350);
  ctx.textAlign = "right";
  ctx.font = "84px Georgia, serif";
  ctx.fillText(String(year), 970, 631);
  ctx.textAlign = "left";

  ctx.fillStyle = "#23392d";
  ctx.font = '700 76px "Songti SC", Georgia, serif';
  ctx.fillText(title, 102, 833, 875);
  ctx.fillStyle = "#576352";
  ctx.font = "32px system-ui, sans-serif";
  ctx.fillText(period, 102, 904, 875);
  ctx.strokeStyle = "#bb9c73";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(102, 954);
  ctx.lineTo(978, 954);
  ctx.stroke();

  stats.forEach(({ label, value }, index) => {
    const x = 102 + index * 457;
    ctx.fillStyle = index === 0 ? "#913c2d" : "#23392d";
    ctx.font = "700 77px Georgia, serif";
    ctx.fillText(value, x, 1075, 402);
    ctx.fillStyle = "#576352";
    ctx.font = "34px system-ui, sans-serif";
    ctx.fillText(label, x, 1136, 400);
  });
  ctx.strokeRect(56, 56, 968, 1238);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(value => value ? resolve(value) : reject(new Error("image_export_failed")), "image/png");
  });
  return new File([blob], `frienden-${year}.png`, { type: "image/png" });
}
