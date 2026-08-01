#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Vault = require('./src/vault');
const { getPassword } = require('./src/prompt');

/**
 * Computes first 5 hex characters of SHA-256 hash of a string.
 * @param {string} str 
 * @returns {string}
 */
function hashFirst5(str) {
    return crypto.createHash('sha256').update(str.trim()).digest('hex').slice(0, 5);
}

/**
 * CSV line parser handling quoted values and commas.
 * @param {string} line 
 * @returns {string[]}
 */
function parseCsvLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
            inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
            result.push(current.trim().replace(/^"|"$/g, ''));
            current = '';
        } else {
            current += char;
        }
    }
    result.push(current.trim().replace(/^"|"$/g, ''));
    return result;
}

async function main() {
    const args = process.argv.slice(2);
    const csvArg = args[0];
    const vaultArg = args[1] || 'vault.kvlt';

    if (!csvArg || args.includes('--help') || args.includes('-h')) {
        console.log(`
kvlt CSV Importer

Usage:
  node import_csv.js <path_to_csv> [vault_file]

Expected CSV Format:
  name,url,username,password,note

Key format generated:
  <name>.<url_hash_5chars>.<username>

Value stored:
  <password>
        `);
        process.exit(0);
    }

    const csvPath = path.resolve(process.cwd(), csvArg);
    const vaultPath = path.resolve(process.cwd(), vaultArg);
    const vaultName = path.basename(vaultPath);

    if (!fs.existsSync(csvPath)) {
        console.error(`Error: CSV file not found at "${csvPath}".`);
        process.exit(1);
    }

    const password = await getPassword(`Enter password for ${vaultName}: `);
    if (!password) {
        console.error('Error: Password cannot be empty.');
        process.exit(1);
    }

    const vault = new Vault(vaultPath, password);

    // Initialize new vault or verify password if existing
    try {
        if (!vault.exists()) {
            console.log(`Creating new vault file at "${vaultName}"...`);
            vault.initializeNewVault();
        } else {
            vault.verifyPassword();
        }
    } catch (err) {
        console.error(`\nError: Decryption failed for "${vaultName}". Incorrect password or corrupted file.`);
        process.exit(1);
    }

    const fileContent = fs.readFileSync(csvPath, 'utf8');
    const lines = fileContent.split(/\r?\n/).filter(line => line.trim().length > 0);

    if (lines.length === 0) {
        console.error('Error: CSV file is empty.');
        process.exit(1);
    }

    // Header check
    const headerCols = parseCsvLine(lines[0]).map(c => c.toLowerCase());
    const hasHeader = headerCols.includes('name') && headerCols.includes('password');

    const dataLines = hasHeader ? lines.slice(1) : lines;

    let importedCount = 0;

    for (let i = 0; i < dataLines.length; i++) {
        const line = dataLines[i];
        const cols = parseCsvLine(line);

        if (cols.length < 4) {
            console.warn(`Skipping line ${i + 1} (insufficient columns): "${line}"`);
            continue;
        }

        const [name, url, username, passwordStr] = cols;
        const urlHash = hashFirst5(url || '');
        const key = `${name}.${urlHash}.${username}`;

        vault.set(key, passwordStr);
        console.log(`✓ Imported [${key}]`);
        importedCount++;
    }

    console.log(`\n✔ Done! Successfully imported ${importedCount} entries into ${vaultName}.`);
}

main();
