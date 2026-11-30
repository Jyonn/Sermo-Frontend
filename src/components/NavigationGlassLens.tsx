import { useEffect, useState, type RefObject } from "react";

const FILTER_ID = "frienden-navigation-glass";

function makeDisplacementMap(width: number, height: number, radius: number) {
  const resolution = Math.min(1, 240 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * resolution);
  canvas.height = Math.ceil(height * resolution);
  const context = canvas.getContext("2d");
  if (!context) return null;
  const map = context.createImageData(canvas.width, canvas.height);

  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const centerX = (x + 0.5) * width / canvas.width - width / 2;
      const centerY = (y + 0.5) * height / canvas.height - height / 2;
      const edgeX = Math.abs(centerX) - (width / 2 - radius);
      const edgeY = Math.abs(centerY) - (height / 2 - radius);
      const cornerX = Math.max(0, edgeX);
      const cornerY = Math.max(0, edgeY);
      const cornerLength = Math.hypot(cornerX, cornerY);
      const depth = radius - cornerLength - Math.min(0, Math.max(edgeX, edgeY));
      const position = Math.max(0, Math.min(1, 1 - depth / 12));
      // Keep the center optically flat, with displacement towards the narrow rim.
      const strength = position * position * (3 - 2 * position) * 126;
      const normalX = cornerLength ? cornerX / cornerLength : Number(edgeX > edgeY);
      const normalY = cornerLength ? cornerY / cornerLength : Number(edgeY >= edgeX);
      const offset = (y * canvas.width + x) * 4;
      map.data[offset] = 128 - Math.sign(centerX) * normalX * strength;
      map.data[offset + 1] = 128 - Math.sign(centerY) * normalY * strength;
      map.data[offset + 2] = 128;
      map.data[offset + 3] = 255;
    }
  }

  context.putImageData(map, 0, 0);
  return canvas.toDataURL();
}

export function NavigationGlassLens({ surface }: { surface: RefObject<HTMLElement> }) {
  const [map, setMap] = useState<{ width: number; height: number; image: string } | null>(null);

  useEffect(() => {
    const nav = surface.current;
    // WebKit parses SVG backdrop filters but only Chromium renders their displacement.
    if (!nav || !/Chrome\//.test(navigator.userAgent) || !CSS.supports("backdrop-filter", `url(#${FILTER_ID})`)) return;
    const reducedTransparency = matchMedia("(prefers-reduced-transparency: reduce)");
    const observer = new ResizeObserver(() => {
      const { offsetWidth: width, offsetHeight: height } = nav;
      if (width === 0 || height === 0 || reducedTransparency.matches) return;
      const radius = Math.min(width / 2, height / 2, parseFloat(getComputedStyle(nav).borderTopLeftRadius));
      const image = makeDisplacementMap(width, height, radius);
      if (image) setMap({ width, height, image });
    });
    observer.observe(nav, { box: "border-box" });
    return () => observer.disconnect();
  }, [surface]);

  if (!map) return null;
  return (
    <svg className="navigation-glass-optics" width="0" height="0" aria-hidden="true">
      <defs>
        <filter id={FILTER_ID} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage href={map.image} width={map.width} height={map.height} preserveAspectRatio="none" result="rim" />
          <feDisplacementMap in="SourceGraphic" in2="rim" scale="5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
  );
}
