import 'server-only';
import { randomUUID } from 'node:crypto';
import { databaseKey, databaseURL } from './db';
import { DEFAULT_PROFILE_IMAGE, PROFILE_BUCKET } from '../_utils/utils';
import { IMAGE_EXTENSIONS, MAX_IMAGE_BYTES, detectImageType, safeBaseName } from '../_utils/upload';

const COVERS_STORAGE = "covers";

/**
 * Thrown when an uploaded file is not acceptable. The message is written for the user and can be shown as is.
 */
export class InvalidFileError extends Error {}

/**
 * True if the form field holds an actual chosen file (an untouched file input gives an empty file or no file at all).
 */
export function isChosenFile(file: FormDataEntryValue | null): file is File {
    return file instanceof File && file.size > 0 && file.name !== 'undefined';
}

/**
 * Builds a storage URL path. Every segment is encoded so a name can never change the path or add a query string.
 */
function storagePath(...segments: string[]): string {
    return segments.flatMap(segment => segment.split('/')).filter(Boolean).map(encodeURIComponent).join('/');
}

/**
 * Checks that the file is a small image of an allowed type. The type is read from the file's content, not
 * from the type or name sent by the client. Returns the detected type.
 */
async function validateImage(file: File) {
    if (file.size === 0) {
        throw new InvalidFileError('The file is empty');
    }
    if (file.size > MAX_IMAGE_BYTES) {
        throw new InvalidFileError(`The image is too large (max ${MAX_IMAGE_BYTES / 1024 / 1024} MB)`);
    }
    const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const type = detectImageType(header);
    if (!type) {
        throw new InvalidFileError('Only JPEG, PNG, WebP, GIF and AVIF images are allowed');
    }
    return type;
}

/**
 * Validates the image and uploads it to storage (bucket). The file is stored in the supplied folder. If no folder name is supplied
 * the file is stored in root.
 *
 * The stored name is decided here, never taken as is from the client: either a random name (`generateName`) or the uploaded
 * file's name cleaned up and given the extension that matches its real type. The stored name is returned and is what must be saved
 * in the database.
 */
export async function uploadFile(file: File, storage: string = COVERS_STORAGE, folder: string = "", options: { generateName?: boolean } = {}): Promise<string> {
    const type = await validateImage(file);
    const baseName = options.generateName ? randomUUID() : safeBaseName(file.name, 'cover');
    const storedName = `${baseName}.${IMAGE_EXTENSIONS[type]}`;

    const response = await fetch(`${databaseURL()}/storage/v1/object/${storagePath(storage, folder, storedName)}`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${databaseKey()}`,
            apikey: databaseKey(),
            "Content-Type": type,
            "Cache-Control": 'max-age=3600',
            "x-upsert": "true"          // Overwrite if it already exists
        },
        body: file
    });

    if (!response.ok) {
        throw new Error("Failed to upload file " + storedName);
    }

    console.log(`Uploaded file ${storedName} successfully`);
    return storedName;
}

/**
 * Deletes a file from storage. A failure is only logged: a file that is left behind is harmless, and the
 * caller has usually already done what the user asked for.
 */
export async function deleteFile(storage: string, path: string): Promise<void> {
    try {
        const response = await fetch(`${databaseURL()}/storage/v1/object/${storagePath(storage, path)}`, {
            method: "DELETE",
            headers: {
                Authorization: `Bearer ${databaseKey()}`,
                apikey: databaseKey()
            }
        });
        if (!response.ok) {
            console.log(`Could not delete file ${path} (status ${response.status})`);
        }
    } catch (error) {
        console.log(error);
    }
}

/**
 * The default profile image is always located in the same place with the same name. Only supply the destination path to where
 * the default profile image should be copied. A signed-in user may change his/hers profile image at any later time.
 *
 * Best effort: a failure is logged and never thrown. A missing default image is cosmetic and must not make signing up
 * or opening the dashboard fail.
 */
export async function copyDefaultProfileImageToFolder(destinationPath: string): Promise<void> {
    try {
        const response = await fetch(`${databaseURL()}/storage/v1/object/copy`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'apikey': databaseKey(),
                'Authorization': `Bearer ${databaseKey()}`
            },
            body: JSON.stringify({
                bucketId: PROFILE_BUCKET,
                sourceKey: DEFAULT_PROFILE_IMAGE,
                destinationKey: destinationPath     // e.g. 'userId/image.png'
            })
        });
        if (!response.ok) {
            console.log(`Could not copy the default profile image to ${destinationPath} (status ${response.status})`);
        }
    } catch (error) {
        console.log(error);
    }
}
