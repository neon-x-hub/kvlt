const crypto = require('crypto');

/**
 * Derives a 256-bit key using PBKDF2 with SHA-256.
 * @param {string} password 
 * @param {Buffer} salt 
 * @returns {Buffer}
 */
function deriveKey(password, salt) {
    return crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256');
}

/**
 * Encrypts a JSON-serializable object using AES-256-GCM.
 * Packed format: [16-byte salt][12-byte IV][16-byte Auth Tag][Encrypted Data]
 * @param {object} storeData 
 * @param {string} password 
 * @returns {Buffer}
 */
function encryptStore(storeData, password) {
    const salt = crypto.randomBytes(16);
    const iv = crypto.randomBytes(12);
    const key = deriveKey(password, salt);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

    let encrypted = cipher.update(JSON.stringify(storeData), 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag();

    return Buffer.concat([salt, iv, authTag, Buffer.from(encrypted, 'hex')]);
}

/**
 * Decrypts a packed Buffer and returns parsed object.
 * Throws an error if decryption or authentication fails.
 * @param {Buffer} buffer 
 * @param {string} password 
 * @returns {object}
 */
function decryptStore(buffer, password) {
    if (!buffer || buffer.length < 44) {
        throw new Error('Invalid or corrupted vault file format.');
    }

    const salt = buffer.subarray(0, 16);
    const iv = buffer.subarray(16, 28);
    const authTag = buffer.subarray(28, 44);
    const ciphertext = buffer.subarray(44);

    const key = deriveKey(password, salt);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(ciphertext, null, 'utf8');
    decrypted += decipher.final('utf8');

    return JSON.parse(decrypted);
}

module.exports = {
    deriveKey,
    encryptStore,
    decryptStore
};
