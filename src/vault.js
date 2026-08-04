const fs = require('fs');
const { encryptStore, decryptStore } = require('./crypto');

class Vault {
    /**
     * @param {string} filePath Absolute or relative path to vault file.
     * @param {string} password Master password for vault encryption.
     */
    constructor(filePath, password = '') {
        this.filePath = filePath;
        this.password = password;
    }

    /**
     * Checks if the vault file exists on disk.
     * @returns {boolean}
     */
    exists() {
        return fs.existsSync(this.filePath);
    }

    /**
     * Sets or updates master password for vault instance.
     * @param {string} password 
     */
    setPassword(password) {
        this.password = password;
    }

    /**
     * Decrypts vault data from disk on-demand.
     * Never keeps unencrypted data persistent in class properties.
     * @private
     * @returns {object}
     */
    _readOnDemand() {
        if (!fs.existsSync(this.filePath)) {
            return {};
        }
        const fileBuffer = fs.readFileSync(this.filePath);
        return decryptStore(fileBuffer, this.password);
    }

    /**
     * Encrypts and writes updated vault data to disk immediately.
     * @private
     * @param {object} storeData 
     */
    _writeOnDemand(storeData) {
        const encryptedBuffer = encryptStore(storeData, this.password);
        fs.writeFileSync(this.filePath, encryptedBuffer);
    }

    /**
     * Verifies that the current password successfully decrypts the vault file.
     * Throws an error if password is invalid or file is corrupted.
     */
    verifyPassword() {
        if (this.exists()) {
            this._readOnDemand();
        }
    }

    /**
     * Initializes a brand new vault file with empty store encrypted with current password.
     */
    initializeNewVault() {
        this._writeOnDemand({});
    }

    /**
     * Retrieves a key from vault.
     * @param {string} key 
     * @returns {{ found: boolean, value: any }}
     */
    get(key) {
        const store = this._readOnDemand();
        const found = Object.prototype.hasOwnProperty.call(store, key);
        return {
            found,
            value: found ? store[key] : undefined
        };
    }

    /**
     * Sets a key-value pair in vault.
     * Auto-parses JSON string if valid.
     * @param {string} key 
     * @param {any} rawValue 
     */
    set(key, rawValue) {
        let valueToStore = rawValue;
        if (typeof rawValue === 'string') {
            try {
                valueToStore = JSON.parse(rawValue);
            } catch (e) {
                // Keep as raw string if parsing fails
            }
        }

        const store = this._readOnDemand();
        store[key] = valueToStore;
        this._writeOnDemand(store);
    }

    /**
     * Deletes a key from vault.
     * @param {string} key 
     * @returns {boolean} True if key was deleted, false if not found.
     */
    delete(key) {
        const store = this._readOnDemand();
        if (!Object.prototype.hasOwnProperty.call(store, key)) {
            return false;
        }
        delete store[key];
        this._writeOnDemand(store);
        return true;
    }

    /**
     * Searches keys and values matching query string.
     * @param {string} query 
     * @returns {object} Object map of matching keys and values.
     */
    search(query = '') {
        const store = this._readOnDemand();
        const cleanQuery = query.toLowerCase().trim();
        const results = {};
        for (const [k, v] of Object.entries(store)) {
            const valStr = typeof v === 'string' ? v : JSON.stringify(v);
            if (!cleanQuery || k.toLowerCase().includes(cleanQuery) || valStr.toLowerCase().includes(cleanQuery)) {
                results[k] = v;
            }
        }
        return results;
    }

    /**
     * Returns all key-value entries.
     * @returns {object}
     */
    list() {
        return this._readOnDemand();
    }

    /**
     * Changes master password for vault and re-encrypts stored data with new password.
     * @param {string} newPassword 
     */
    changePassword(newPassword) {
        const store = this._readOnDemand();
        this.password = newPassword;
        this._writeOnDemand(store);
    }
}

module.exports = Vault;
