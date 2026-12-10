import CryptoJS from 'crypto-js';

const SECRET_SALT = 'pixoshot-studio-vault-2026';

export const encryptData = (data: string): string => {
  if (!data) return '';
  return CryptoJS.AES.encrypt(data, SECRET_SALT).toString();
};

export const decryptData = (ciphertext: string): string => {
  if (!ciphertext) return '';
  try {
    const bytes = CryptoJS.AES.decrypt(ciphertext, SECRET_SALT);
    const decrypted = bytes.toString(CryptoJS.enc.Utf8);

    if (!decrypted && ciphertext) {
      return ciphertext;
    }

    return decrypted;
  } catch {
    return ciphertext;
  }
};
