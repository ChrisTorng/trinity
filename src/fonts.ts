// Fonts are bundled into the page so the book reads the same offline and inside any frame.
import garamond from '@fontsource/eb-garamond/files/eb-garamond-latin-400-normal.woff2?url';
import garamondItalic from '@fontsource/eb-garamond/files/eb-garamond-latin-400-italic.woff2?url';
import garamondSemi from '@fontsource/eb-garamond/files/eb-garamond-latin-600-normal.woff2?url';
import uncial from '@fontsource/uncial-antiqua/files/uncial-antiqua-latin-400-normal.woff2?url';

export const BODY = '"EB Garamond", Georgia, serif';
export const UNCIAL = '"Uncial Antiqua", "EB Garamond", serif';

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
