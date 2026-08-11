#!/usr/bin/env node

const path = require('path');
const { getPassword, askQuestion } = require('./src/prompt');
const Vault = require('./src/vault');
const { startRepl, formatValue } = require('./src/repl');
const { copyToClipboard } = require('./src/clipboard');

const USAGE = `
kvlt - Secure Encrypted Key-Value Store

Usage:
  kvlt [file]                      Launch interactive shell with slash commands (default: vault.kvlt)
  kvlt set <file> <key> <value>    Set or update a key-value pair directly
  kvlt get <file> <key>            Retrieve a specific key directly
  kvlt copy <file> <key>           Copy value of key directly to clipboard
  kvlt search <file> [query] [-r]  Search keys/values directly (use -r to reveal values)
`;

async function main() {
    const args = process.argv.slice(2);

    if (args.includes('--help') || args.includes('-h')) {
        console.log(USAGE);
        process.exit(0);
    }

    let command = null;
    let fileArg = null;
    let keyArg = null;
    let valArgs = [];

    // Parse subcommands or direct execution syntax
    if (['set', 'get', 'copy', 'cp', 'search'].includes(args[0])) {
        [command, fileArg, keyArg, ...valArgs] = args;
    } else if (args.length > 0) {
        fileArg = args[0];
    }

    // Prompt for file path if not provided
    if (!fileArg) {
        const inputPath = await askQuestion('Enter vault file path [default: vault.kvlt]: ');
        fileArg = inputPath || 'vault.kvlt';
    }

    const filePath = path.resolve(process.cwd(), fileArg);
    const fileName = path.basename(filePath);

    const vault = new Vault(filePath);

    // Vault Creation & Authentication Workflow
    if (!vault.exists()) {
        console.log(`\nVault file "${fileName}" does not exist.`);
        console.log(`Creating a new vault at: ${filePath}\n`);

        let password = '';
        while (true) {
            password = await getPassword('Set master password for new vault: ');
            if (!password) {
                console.log('Error: Password cannot be empty. Please try again.\n');
                continue;
            }

            const confirm = await getPassword('Confirm master password: ');
            if (password !== confirm) {
                console.log('\nError: Passwords do not match. Please try again.\n');
                continue;
            }
            break;
        }

        vault.setPassword(password);
        vault.initializeNewVault();
        console.log(`\n✔ Created and initialized new encrypted vault: ${fileName}`);
    } else {
        // Authenticate existing vault file with retry limit
        let authenticated = false;
        let attempts = 0;
        const maxAttempts = 3;

        while (attempts < maxAttempts) {
            const promptMsg = attempts === 0 
                ? `Enter password for ${fileName}: ` 
                : `Incorrect password (${maxAttempts - attempts} attempt(s) remaining). Enter password: `;

            const password = await getPassword(promptMsg);
            if (!password) {
                console.log('Error: Password cannot be empty.');
                attempts++;
                continue;
            }

            vault.setPassword(password);

            try {
                vault.verifyPassword();
                authenticated = true;
                break;
            } catch (err) {
                attempts++;
            }
        }

        if (!authenticated) {
            console.error(`\nError: Decryption failed for "${fileName}". Access denied.`);
            process.exit(1);
        }
    }

    // Launch Interactive REPL mode if no direct command specified
    if (!command) {
        startRepl(vault);
        return;
    }

    // Direct Command Execution Mode
    try {
        switch (command) {
            case 'set': {
                if (!keyArg || valArgs.length === 0) {
                    console.error('Error: Key and Value are required for set operation.');
                    process.exit(1);
                }
                const rawVal = valArgs.join(' ');
                vault.set(keyArg, rawVal);
                console.log(`✓ Set [${keyArg}] successfully.`);
                break;
            }

            case 'get': {
                if (!keyArg) {
                    console.error('Error: Key argument is required for get operation.');
                    process.exit(1);
                }
                const res = vault.get(keyArg);
                if (res.found) {
                    const formatted = typeof res.value === 'object' ? JSON.stringify(res.value, null, 2) : String(res.value);
                    console.log(`[${keyArg}]:`, formatted);
                } else {
                    console.log(`Key "${keyArg}" not found in vault.`);
                }
                break;
            }

            case 'copy':
            case 'cp': {
                if (!keyArg) {
                    console.error('Error: Key argument is required for copy operation.');
                    process.exit(1);
                }
                const res = vault.get(keyArg);
                if (res.found) {
                    const formatted = typeof res.value === 'object' ? JSON.stringify(res.value, null, 2) : String(res.value);
                    try {
                        copyToClipboard(formatted);
                        console.log(`✓ Copied [${keyArg}] to clipboard.`);
                    } catch (err) {
                        console.error(`Error copying to clipboard: ${err.message}`);
                        process.exit(1);
                    }
                } else {
                    console.log(`Key "${keyArg}" not found in vault.`);
                }
                break;
            }

            case 'search': {
                const searchArgs = [keyArg, ...valArgs].filter(Boolean);
                const reveal = searchArgs.includes('-r') || searchArgs.includes('--reveal');
                const cleanArgs = searchArgs.filter(a => a !== '-r' && a !== '--reveal');
                const query = cleanArgs.join(' ');
                const matches = vault.search(query);
                const entries = Object.entries(matches);
                console.log('\n--- Results ---');
                if (entries.length === 0) {
                    console.log('No matching entries found.');
                } else {
                    for (const [k, v] of entries) {
                        const valStr = formatValue(v, reveal);
                        console.log(`[${k}]: ${valStr}`);
                    }
                }
                break;
            }
        }
    } catch (err) {
        console.error('Error executing operation:', err.message);
        process.exit(1);
    }
}

main();
