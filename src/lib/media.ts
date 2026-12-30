// Photos are stored by FILENAME in the data files so /admin can swap them.
import type { ImageMetadata } from "astro";

const modules = import.meta.glob<{ default: ImageMetadata }>(
  "../assets/media/*.{jpeg,jpg,png,JPEG,JPG,PNG}",
  { eager: true },
);
const byName = new Map<string, ImageMetadata>(
  Object.entries(modules).map(([p, m]) => [p.split("/").pop() as string, m.default]),
);

export const getPhoto = (file?: string): ImageMetadata | undefined =>
  file ? byName.get(file.split("/").pop() as string) : undefined;
