import { preload } from "react-dom";

const widths = [256, 384, 640, 960];
const heroSizes = "(max-width: 560px) 150px, (max-width: 860px) 32vw, (max-width: 1357px) 30vw, 400px";
const gridSizes = "(min-width: 1216px) 278px, (min-width: 1024px) calc((100vw - 105px) / 4), (min-width: 772px) calc((100vw - 82px) / 3), (min-width: 518px) calc((100vw - 58px) / 2), calc(100vw - 34px)";

function canOptimize(url) {
  if (import.meta.env.VITE_VERCEL_IMAGE_OPTIMIZATION !== "true") return false;
  try {
    const source = new URL(url);
    return source.origin === "https://api-website.cinestar.com.vn"
      && !source.username && !source.password && !source.search && !source.hash
      && /^\/media\/wysiwyg\/Posters\/[\w/-]+\.(?:jpe?g|png|webp)$/i.test(source.pathname)
      && source.pathname.startsWith("/media/wysiwyg/Posters/");
  } catch {
    return false;
  }
}

export function posterImage(url, { hero = false, original = false } = {}) {
  if (original || !canOptimize(url)) return { src: url };

  const optimized = width => `/_vercel/image?url=${encodeURIComponent(url)}&w=${width}&q=75`;
  return {
    sizes: hero ? heroSizes : gridSizes,
    srcSet: widths.map(width => `${optimized(width)} ${width}w`).join(", "),
    src: optimized(384),
  };
}

export function preloadHeroPoster(posterUrl) {
  const url = posterUrl?.trim();
  if (!url) return;
  const { src, srcSet, sizes } = posterImage(url, { hero: true });
  preload(src, { as: "image", fetchPriority: "high", imageSrcSet: srcSet, imageSizes: sizes });
}
