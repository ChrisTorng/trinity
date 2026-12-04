// Fonts are bundled into the page so the book reads the same offline and inside any frame.
// The text face is EB Garamond Medium, registered as the regular weight: the Regular is too thin to read on vellum by candlelight.
import garamond from '@fontsource/eb-garamond/files/eb-garamond-latin-500-normal.woff2?url';
import garamondItalic from '@fontsource/eb-garamond/files/eb-garamond-latin-500-italic.woff2?url';
import garamondSemi from '@fontsource/eb-garamond/files/eb-garamond-latin-600-normal.woff2?url';
import uncial from '@fontsource/uncial-antiqua/files/uncial-antiqua-latin-400-normal.woff2?url';

export const BODY = '"EB Garamond", Georgia, serif';
export const UNCIAL = '"Uncial Antiqua", "EB Garamond", serif';
/** The hand the marginalia are written in: Uncial Antiqua until BC Unciala arrives from Adobe Fonts. */
export const hand = { family: UNCIAL, weight: '', letters: (t: string) => t };

/**
 * BC Unciala is licensed through Adobe Fonts, which only serves it to the domains in Rachel's web
 * project (heresy.rachelshu.com, blesswrong.com). Anywhere else, or if it is slow, this resolves
 * false and the notes stay in Uncial Antiqua.
 */
export async function loadUnciala(): Promise<boolean> {
  try {
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'https://use.typekit.net/jio5brg.css' });
    document.head.append(link);
    await new Promise((ok, no) => ((link.onload = ok), (link.onerror = no)));
    const got = await Promise.race([
      document.fonts.load('500 24px "bc-unciala-petit"', 'Pangur'),
      new Promise<FontFace[]>((ok) => setTimeout(() => ok([]), 6000)),
    ]);
    if (!got.length) return false;
    Object.assign(hand, { family: '"bc-unciala-petit", ' + UNCIAL, weight: '500', letters: (t: string) => t });
    return true;
  } catch {
    return false;
  }
}

export async function loadFonts(): Promise<void> {
  const faces = [
    new FontFace('EB Garamond', `url(${garamond})`, { weight: '400', style: 'normal' }),
    new FontFace('EB Garamond', `url(${garamondItalic})`, { weight: '400', style: 'italic' }),
    new FontFace('EB Garamond', `url(${garamondSemi})`, { weight: '600', style: 'normal' }),
    new FontFace('Uncial Antiqua', `url(${uncial})`),
  ];
  await Promise.all(
    faces.map(async (f) => {
      try {
        document.fonts.add(await f.load());
      } catch (e) {
        console.warn('font failed', e);
      }
    }),
  );
}
