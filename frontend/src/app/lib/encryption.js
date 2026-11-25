import CryptoJS from 'crypto-js';

const SECRET_SALT = 'pixoshot-studio-vault-2026'; // Obfuscated salt for local encryption

/**
 * Encrypts a string using AES
 * @param {string} data - The data to encrypt
 * @returns {string} - The encrypted ciphertext
 */
export const encryptData = (data) => {
  if (!data) return '';
  return CryptoJS.AES.encrypt(data, SECRET_SALT).toString();
};

/**
 * Decrypts an AES ciphertext
 * @param {string} ciphertext - The ciphertext to decrypt
 * @returns {string} - The decrypted plain text
 */
export const decryptData = (ciphertext) => {
  if (!ciphertext) return '';
  try {
    const bytes = CryptoJS.AES.decrypt(ciphertext, SECRET_SALT);
    const decrypted = bytes.toString(CryptoJS.enc.Utf8);
    
    if (!decrypted && ciphertext) {
      // If decryption results in empty string but input wasn't empty,
      // it might be legacy plain text or corrupted.
      return ciphertext;
    }
    
    return decrypted;
  } catch (error) {
    // If decryption fails (e.g. invalid format), return original ciphertext
    // to support legacy plain-text keys that haven't been migrated yet.
    return ciphertext;
  }
};
