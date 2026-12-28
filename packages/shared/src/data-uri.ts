// The image source of a base64 WebP file, as the database hands pictures over.
export const webpDataUri = (base64: string): string => `data:image/webp;base64,${base64}`;
