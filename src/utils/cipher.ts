// Morse Code mapping dictionary
const MORSE_MAP: Record<string, string> = {
  'A': '.-', 'B': '-...', 'C': '-.-.', 'D': '-..', 'E': '.', 'F': '..-.',
  'G': '--.', 'H': '....', 'I': '..', 'J': '.---', 'K': '-.-', 'L': '.-..',
  'M': '--', 'N': '-.', 'O': '---', 'P': '.--.', 'Q': '--.-', 'R': '.-.',
  'S': '...', 'T': '-', 'U': '..-', 'V': '...-', 'W': '.--', 'X': '-..-',
  'Y': '-.--', 'Z': '--..',
  '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....',
  '6': '-....', '7': '--...', '8': '---..', '9': '----.', '0': '-----',
  ' ': '/', '.': '.-.-.-', ',': '--..--', '?': '..--..', '\'': '.----.',
  '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...',
  ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-',
  '_': '..--.-', '"': '.-..-.', '@': '.--.-.', '\n': '\n'
};

const REVERSE_MORSE: Record<string, string> = {};
Object.entries(MORSE_MAP).forEach(([char, morse]) => {
  REVERSE_MORSE[morse] = char;
});

/**
 * Transforms standard text into Morse code representation
 */
export function textToMorse(text: string): string {
  return text
    .toUpperCase()
    .split('')
    .map(char => {
      if (char === '\n') return '\n';
      return MORSE_MAP[char] || char;
    })
    .join(' ');
}

/**
 * Transforms Morse code back into standard text
 */
export function morseToText(morse: string): string {
  // Morse is words separated by ' / ' and letters separated by spaces
  return morse
    .split(' ')
    .map(symbol => {
      if (symbol === '\n') return '\n';
      return REVERSE_MORSE[symbol] || symbol;
    })
    .join('');
}

/**
 * Encrypts standard text with a cipher key using a secure-looking character shift and XOR technique.
 * This guarantees the underlying text is fully ciphered and safe from casual viewing.
 */
export function encryptText(text: string, key: string): string {
  if (!text) return '';
  if (!key) key = 'default-key';
  
  // Use key bytes to XOR and character shift
  let encrypted = '';
  for (let i = 0; i < text.length; i++) {
    const charCode = text.charCodeAt(i);
    const keyChar = key.charCodeAt(i % key.length);
    // Standard XOR cipher with simple offset
    const cipheredCode = charCode ^ (keyChar % 32 + 13);
    encrypted += String.fromCharCode(cipheredCode);
  }
  
  // Convert characters to safe base64-like Hex or string encoding to avoid odd Unicode glitches
  return btoa(unescape(encodeURIComponent(encrypted)));
}

/**
 * Decrypts ciphered text with the cipher key
 */
export function decryptText(cipherText: string, key: string): string {
  if (!cipherText) return '';
  if (!key) key = 'default-key';
  
  try {
    const rawEncrypted = decodeURIComponent(escape(atob(cipherText)));
    let decrypted = '';
    for (let i = 0; i < rawEncrypted.length; i++) {
      const charCode = rawEncrypted.charCodeAt(i);
      const keyChar = key.charCodeAt(i % key.length);
      const originalCode = charCode ^ (keyChar % 32 + 13);
      decrypted += String.fromCharCode(originalCode);
    }
    return decrypted;
  } catch (error) {
    // If decryption fails due to key mismatch or corrupt format, return a safe backup
    return "[Decryption Error: Check Key]";
  }
}
