// The first words of a call. Plain text with no imports, because the page that
// starts the call picks one: her own hello, or stepping out of a role she has
// just played (see front-desk.js).

export const BYTE_HELLO = 'Hey! I’m Byte, I’m, um... I’m BiteSites’ AI voice agent. [chuckles] So, what brought you in today?';

/** Out of character, straight after a role-play. `business` is what they called, "your business" when they typed no name. */
export const byteHandoff = (business, language = 'en') => (language === 'es'
  ? `[chuckles] Bueno, ya salí del papel. Eso, este, eso es lo que escucharían los clientes de ${business}. ¿Qué te pareció?`
  : `[chuckles] Okay, out of character now. So that’s, um, that’s what your customers would hear. How’d I do?`);

/** A business name or trade someone typed, made safe to say and to show. */
export const cleanName = (value, size = 40) => String(value || '').normalize('NFC').replace(/[^\p{L}\p{N} &'’.,!-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, size).trim();
