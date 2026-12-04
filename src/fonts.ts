// Fonts are bundled into the page so the book reads the same offline and inside any frame.
import garamond from '@fontsource/eb-garamond/files/eb-garamond-latin-400-normal.woff2?url';
import garamondItalic from '@fontsource/eb-garamond/files/eb-garamond-latin-400-italic.woff2?url';
import garamondSemi from '@fontsource/eb-garamond/files/eb-garamond-latin-600-normal.woff2?url';
import uncial from '@fontsource/uncial-antiqua/files/uncial-antiqua-latin-400-normal.woff2?url';
// Junicode by Peter S. Baker (SIL Open Font License 1.1), trimmed to the letters the scribe's notes use.
import junicode from './assets/junicode-insular.woff2?url';

export const BODY = '"EB Garamond", Georgia, serif';
export const UNCIAL = '"Uncial Antiqua", "EB Garamond", serif';
/** The scribe's marginal hand: Junicode, written with its Insular letterforms. */
export const INSULAR = '"Junicode Insular", "EB Garamond", serif';
const INSULAR_LETTERS: Record<string, string> = { g: 'ᵹ', d: 'ꝺ', f: 'ꝼ', r: 'ꞃ', s: 'ꞅ', t: 'ꞇ' };
export const insular = (t: string) => t.replace(/[gdfrst]/g, (c) => INSULAR_LETTERS[c]);

/** The hand the marginalia are written in. Junicode until BC Unciala arrives from Adobe Fonts. */
export const hand = { family: INSULAR, weight: '', letters: insular };

/**
 * BC Unciala is licensed through Adobe Fonts, which only serves it to the domains in Rachel's web
 * project (heresy.rachelshu.com, blesswrong.com). Anywhere else, or if it is slow, this resolves
 * false and the notes stay in Junicode.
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
    Object.assign(hand, { family: '"bc-unciala-petit", ' + INSULAR, weight: '500', letters: (t: string) => t });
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
    new FontFace('Junicode Insular', `url(${junicode})`),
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
