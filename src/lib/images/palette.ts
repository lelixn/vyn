import sharp from "sharp";

export interface RGB { r: number; g: number; b: number }
export interface PaletteColor { hex: string; rgb: RGB; population: number }

export function toHex({ r, g, b }: RGB) {
  return `#${[r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

function distance(a: RGB, b: RGB) {
  return (a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2;
}

/**
 * Deterministic k-means over RGB samples. Kept pure so the clustering behaviour
 * can be unit tested without decoding images.
 */
export function kmeansColors(samples: RGB[], requestedClusters = 6, iterations = 12): PaletteColor[] {
  if (!samples.length) return [];
  const k = Math.max(1, Math.min(requestedClusters, samples.length));
  const centroids: RGB[] = [];

  for (let i = 0; i < k; i += 1) {
    const candidate = samples[Math.min(samples.length - 1, Math.floor(((i + 0.5) * samples.length) / k))]!;
    if (!centroids.some((c) => distance(c, candidate) < 12)) centroids.push({ ...candidate });
  }
  while (centroids.length < k) centroids.push({ ...samples[centroids.length % samples.length]! });

  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const sums = centroids.map(() => ({ r: 0, g: 0, b: 0, count: 0 }));
    for (const sample of samples) {
      let nearest = 0;
      let best = Number.POSITIVE_INFINITY;
      for (let i = 0; i < centroids.length; i += 1) {
        const d = distance(sample, centroids[i]!);
        if (d < best) { best = d; nearest = i; }
      }
      const sum = sums[nearest]!;
      sum.r += sample.r; sum.g += sample.g; sum.b += sample.b; sum.count += 1;
    }
    sums.forEach((sum, index) => {
      if (!sum.count) return;
      centroids[index] = {
        r: sum.r / sum.count,
        g: sum.g / sum.count,
        b: sum.b / sum.count,
      };
    });
  }

  const counts = centroids.map(() => 0);
  for (const sample of samples) {
    let nearest = 0;
    let best = Number.POSITIVE_INFINITY;
    centroids.forEach((centroid, index) => {
      const d = distance(sample, centroid);
      if (d < best) { best = d; nearest = index; }
    });
    counts[nearest] = (counts[nearest] ?? 0) + 1;
  }

  return centroids
    .map((centroid, index) => ({
      hex: toHex(centroid),
      rgb: {
        r: Math.round(centroid.r),
        g: Math.round(centroid.g),
        b: Math.round(centroid.b),
      },
      population: (counts[index] ?? 0) / samples.length,
    }))
    .filter((color, index, all) => all.findIndex((other) => distance(other.rgb, color.rgb) < 90) === index)
    .sort((a, b) => b.population - a.population);
}

export async function extractPalette(bytes: Buffer, count = 6) {
  const { data, info } = await sharp(bytes)
    .resize({ width: 110, height: 110, fit: "inside", withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const samples: RGB[] = [];
  const channels = info.channels;
  for (let i = 0; i < data.length; i += channels * 2) {
    if ((data[i + 3] ?? 0) < 180) continue;
    samples.push({ r: data[i] ?? 0, g: data[i + 1] ?? 0, b: data[i + 2] ?? 0 });
  }
  return kmeansColors(samples, Math.max(5, Math.min(8, count)));
}

export function suggestGradients(colors: PaletteColor[]) {
  if (colors.length < 2) return [];
  const pairs: Array<[number, number]> = [[0, 1], [1, colors.length - 1], [0, colors.length - 1]];
  return pairs
    .filter(([a, b], index, all) => a !== b && all.findIndex((other) => other[0] === a && other[1] === b) === index)
    .map(([a, b]) => ({
      from: colors[a]!.hex,
      to: colors[b]!.hex,
      css: `linear-gradient(135deg, ${colors[a]!.hex}, ${colors[b]!.hex})`,
    }));
}
