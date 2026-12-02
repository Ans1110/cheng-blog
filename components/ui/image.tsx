"use client";

import { cn } from "@/lib/utils";
import NextImage, { type ImageProps } from "next/image";
import { useState } from "react";

/*
 * Loading look for every image on the site. While the file downloads, Next paints the
 * placeholder (a lilac shimmer, as an SVG data URL) behind the <img>; it is dropped on load,
 * so nothing extra renders or runs per frame in JS. A fresh download then fades in; an image
 * that was already cached (loads right away) just appears, so revisits don't flicker.
 */
const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300" preserveAspectRatio="none">` +
  `<defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#b9b0e6" stop-opacity="0"/>` +
  `<stop offset=".5" stop-color="#d9d3fb" stop-opacity=".35"/><stop offset="1" stop-color="#b9b0e6" stop-opacity="0"/></linearGradient></defs>` +
  `<rect width="400" height="300" fill="#9a90c8" fill-opacity=".16"/>` +
  `<rect x="-400" width="400" height="300" fill="url(#g)"><animate attributeName="x" from="-400" to="400" dur="1.4s" repeatCount="indefinite"/></rect>` +
  `</svg>`;

// Same string on server and client, so hydration matches. (Reduced motion: globals.css hides it.)
const SHIMMER: `data:image/${string}` = `data:image/svg+xml;base64,${btoa(svg)}`;

// Loads faster than this after mount came from the cache: show it without the fade.
const CACHED_MS = 80;

/** Drop-in for next/image with a loading shimmer and a fade-in. */
export default function Image({ placeholder, className, onLoad, width, height, ...props }: ImageProps) {
  const [mountedAt] = useState(() => performance.now());
  const [fade, setFade] = useState(false);

  // Next warns about placeholders on images smaller than 40×40 (icons, avatars): leave those plain.
  const tiny = typeof width === "number" && typeof height === "number" && width * height < 1600;

  return (
    <NextImage
      {...props}
      width={width}
      height={height}
      placeholder={placeholder ?? (tiny ? "empty" : SHIMMER)}
      className={cn(className, fade && "img-reveal")}
      onLoad={(e) => {
        if (performance.now() - mountedAt > CACHED_MS) setFade(true);
        onLoad?.(e);
      }}
    />
  );
}

export type { ImageProps };
