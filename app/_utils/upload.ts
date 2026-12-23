/**
 * Rules for uploaded images. No server-only imports here so the same lists can be used by the upload forms
 * (e.g. `export const fileTypes = ALLOWED_IMAGE_TYPES` in utils.ts) and by the server.
 */

export const ALLOWED_IMAGE_TYPES = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif'
] as const;

export type AllowedImageType = typeof ALLOWED_IMAGE_TYPES[number];

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;     // 2 MB. The server actions accept at most 3 MB (see next.config.mjs)
export const IMAGE_TOO_LARGE_MESSAGE = `The image is too large (max ${MAX_IMAGE_BYTES / 1024 / 1024} MB)`;

export const IMAGE_EXTENSIONS: Record<AllowedImageType, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/avif': 'avif'
};

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
    return signature.every((value, index) => bytes[offset + index] === value);
}

function ascii(text: string): number[] {
    return Array.from(text).map(character => character.charCodeAt(0));
}

/**
 * Works out the real image type from the first bytes of a file. The type sent by the browser (`file.type`) and
 * the file extension are chosen by the client and cannot be trusted. Returns null for anything that is not an allowed image.
 */
export function detectImageType(bytes: Uint8Array): AllowedImageType | null {
    if (startsWith(bytes, [0xFF, 0xD8, 0xFF])) {
        return 'image/jpeg';
    }
    if (startsWith(bytes, [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])) {
        return 'image/png';
    }
    if (startsWith(bytes, ascii('GIF87a')) || startsWith(bytes, ascii('GIF89a'))) {
        return 'image/gif';
    }
    if (startsWith(bytes, ascii('RIFF')) && startsWith(bytes, ascii('WEBP'), 8)) {
        return 'image/webp';
    }
    if (startsWith(bytes, ascii('ftyp'), 4) && (startsWith(bytes, ascii('avif'), 8) || startsWith(bytes, ascii('avis'), 8))) {
        return 'image/avif';
    }
    return null;
}

/**
 * Turns a client supplied file name into a safe storage name without extension: no folders, no dots at the start,
 * only characters that storage accepts. Used for game covers, which are named after the uploaded file.
 */
export function safeBaseName(fileName: string, fallback = 'image'): string {
    const withoutFolders = fileName.split(/[\\/]/).pop() ?? '';
    const withoutExtension = withoutFolders.replace(/\.[^.]*$/, '');
    const cleaned = withoutExtension
        .normalize('NFKD').replace(/[̀-ͯ]/g, '')          // é -> e
        .replace(/[^A-Za-z0-9 ._'()-]/g, '_')
        .replace(/_{2,}/g, '_')
        .replace(/^[.\s]+|[.\s]+$/g, '')
        .slice(0, 100);
    return cleaned || fallback;
}
