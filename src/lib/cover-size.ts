/**
 * Issue covers are A4 pages shown about this big. Every page must use the same
 * width: next/image makes one resized copy per width, and the first visitor to
 * need a new one waits for it.
 */
export const COVER_WIDTH = 320;
export const COVER_HEIGHT = 453;

/** The copies next/image asks for at COVER_WIDTH: standard and sharp screens. */
export const COVER_VARIANTS = [384, 640];
