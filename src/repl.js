const readline = require('readline');
const path = require('path');
const { copyToClipboard } = require('./clipboard');

// ANSI Color helper formatting
const color = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    dim: '\x1b[2m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m',
    red: '\x1b[31m',
    gray: '\x1b[90m'
};

const HELP_TEXT = `
${color.bright}${color.cyan}=== kvlt Slash Commands ===${color.reset}
  ${color.yellow}/set <key> <value>${color.reset}   - Store or update a key (JSON strings auto-parsed)
  ${color.yellow}/get <key>${color.reset}         - Retrieve value for a key
  ${color.yellow}/copy <key>${color.reset}        - Copy value of key to clipboard (or /cp)
  ${color.yellow}/search [query] [-r]${color.reset}- Search keys and values (or /find, append -r to reveal values)
  ${color.yellow}/list [-r]${color.reset}         - List all keys and values in vault (or /ls, append -r to reveal values)
  ${color.yellow}/delete <key>${color.reset}      - Remove a key from vault (or /del, /rm)
  ${color.yellow}/passwd${color.reset}            - Change master password for current vault (or /password)
  ${color.yellow}/clear${color.reset}             - Clear terminal screen
  ${color.yellow}/help${color.reset}              - Show this help menu (or /?)
  ${color.yellow}/exit${color.reset}              - Close interactive vault session (or /quit)
`;

/**
 * Formats a value string for display in search/list.
 * Masks values unless reveal flag is true.
 * @param {any} val 
 * @param {boolean} reveal 
 * @returns {string}
 */
function formatValue(val, reveal = false) {
    const valStr = typeof val === 'object' ? JSON.stringify(val) : String(val);
    if (reveal) return valStr;
    if (!valStr) return '***';
    if (valStr.length <= 3) {
        return valStr[0] + '***';
    }
    return valStr.substring(0, 3) + '***';
}

/**
 * Prompts for a password using an active readline interface with asterisk masking (*).
 * Uses a promptWritten flag to render promptText once and mask all typed characters.
 * @param {import('readline').Interface} rl 
 * @param {string} promptText 
 * @returns {Promise<string>}
 */
function askPasswordWithRl(rl, promptText) {
    return new Promise((resolve) => {
        const originalWrite = rl._writeToOutput;
        let promptWritten = false;

        rl._writeToOutput = function (stringToWrite) {
            if (!promptWritten) {
                promptWritten = true;
                rl.output.write(stringToWrite);
            } else if (stringToWrite === '\r\n' || stringToWrite === '\n') {
                rl.output.write('\n');
            } else if (stringToWrite === '\x7f' || stringToWrite === '\b') {
                rl.output.write('\b \b');
            } else {
                rl.output.write('*');
            }
        };

        rl.question(promptText, (answer) => {
            rl._writeToOutput = originalWrite;
            if (rl.history && rl.history.length > 0) {
                rl.history.shift();
            }
            resolve(answer.trim());
        });
    });
}

/**
 * Starts interactive REPL session for the vault.
 * @param {import('./vault')} vault 
 * @param {boolean} showWelcome
 */
function startRepl(vault, showWelcome = true) {
    const fileName = path.basename(vault.filePath);
    
    if (showWelcome) {
        console.log(`\n${color.bright}${color.green}✔ Vault unlocked successfully: ${color.cyan}${fileName}${color.reset}`);
        console.log(`${color.gray}Type ${color.yellow}/help${color.gray} to list available slash commands, or ${color.yellow}/exit${color.gray} to quit.${color.reset}\n`);
    }

    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
        prompt: `${color.magenta}kvlt:${color.cyan}${fileName}${color.reset}> `
    });

    rl.prompt();

    rl.on('line', async (line) => {
        const trimmed = line.trim();
        if (!trimmed) {
            rl.prompt();
            return;
        }

        const parts = trimmed.split(/\s+/);
        let rawCmd = parts[0];
        const cmdName = (rawCmd.startsWith('/') ? rawCmd.slice(1) : rawCmd).toLowerCase();
        const args = parts.slice(1);

        try {
            switch (cmdName) {
                case 'set': {
                    if (args.length < 2) {
                        console.log(`${color.red}Usage: /set <key> <value>${color.reset}`);
                        break;
                    }
                    const key = args[0];
                    const rawVal = trimmed.substring(rawCmd.length).trim().substring(key.length).trim();
                    vault.set(key, rawVal);
                    console.log(`${color.green}✓ Saved key [${color.bright}${key}${color.reset}${color.green}] successfully.${color.reset}`);
                    break;
                }

                case 'get': {
                    if (args.length < 1) {
                        console.log(`${color.red}Usage: /get <key>${color.reset}`);
                        break;
                    }
                    const key = args[0];
                    const res = vault.get(key);
                    if (res.found) {
                        const formattedVal = typeof res.value === 'object' 
                            ? JSON.stringify(res.value, null, 2) 
                            : String(res.value);
                        console.log(`${color.cyan}[${key}]:${color.reset}\n${formattedVal}`);
                    } else {
                        console.log(`${color.yellow}Key "${key}" not found in vault.${color.reset}`);
                    }
                    break;
                }

                case 'copy':
                case 'cp': {
                    if (args.length < 1) {
                        console.log(`${color.red}Usage: /copy <key>${color.reset}`);
                        break;
                    }
                    const key = args[0];
                    const res = vault.get(key);
                    if (res.found) {
                        const valStr = typeof res.value === 'object' 
                            ? JSON.stringify(res.value, null, 2) 
                            : String(res.value);
                        try {
                            copyToClipboard(valStr);
                            console.log(`${color.green}✔ Copied value for key [${color.bright}${key}${color.reset}${color.green}] to clipboard.${color.reset}`);
                        } catch (err) {
                            console.log(`${color.red}Error copying to clipboard: ${err.message}${color.reset}`);
                        }
                    } else {
                        console.log(`${color.yellow}Key "${key}" not found in vault.${color.reset}`);
                    }
                    break;
                }

                case 'search':
                case 'find': {
                    const reveal = args.includes('-r') || args.includes('--reveal');
                    const cleanArgs = args.filter(a => a !== '-r' && a !== '--reveal');
                    const query = cleanArgs.join(' ');
                    const matches = vault.search(query);
                    const entries = Object.entries(matches);

                    console.log(`\n${color.bright}${color.cyan}--- Search Results (${entries.length}) ---${color.reset}`);
                    if (entries.length === 0) {
                        console.log(`${color.gray}No matching entries found.${color.reset}`);
                    } else {
                        for (const [k, v] of entries) {
                            const valStr = formatValue(v, reveal);
                            console.log(`  ${color.yellow}[${k}]${color.reset}: ${valStr}`);
                        }
                    }
                    console.log();
                    break;
                }

                case 'list':
                case 'ls': {
                    const reveal = args.includes('-r') || args.includes('--reveal');
                    const store = vault.list();
                    const entries = Object.entries(store);
                    console.log(`\n${color.bright}${color.cyan}--- Vault Entries (${entries.length}) ---${color.reset}`);
                    if (entries.length === 0) {
                        console.log(`${color.gray}Vault is empty.${color.reset}`);
                    } else {
                        for (const [k, v] of entries) {
                            const valStr = formatValue(v, reveal);
                            console.log(`  ${color.yellow}[${k}]${color.reset}: ${valStr}`);
                        }
                    }
                    console.log();
                    break;
                }

                case 'delete':
                case 'del':
                case 'rm': {
                    if (args.length < 1) {
                        console.log(`${color.red}Usage: /delete <key>${color.reset}`);
                        break;
                    }
                    const key = args[0];
                    const deleted = vault.delete(key);
                    if (deleted) {
                        console.log(`${color.green}✓ Deleted key [${color.bright}${key}${color.reset}${color.green}] successfully.${color.reset}`);
                    } else {
                        console.log(`${color.yellow}Key "${key}" not found in vault.${color.reset}`);
                    }
                    break;
                }

                case 'passwd':
                case 'password':
                case 'chpass': {
                    const newPass = await askPasswordWithRl(rl, 'Set new master password: ');
                    if (!newPass) {
                        console.log(`${color.red}Error: Password cannot be empty.${color.reset}`);
                    } else {
                        const confirmPass = await askPasswordWithRl(rl, 'Confirm new master password: ');
                        if (newPass !== confirmPass) {
                            console.log(`${color.red}Error: Passwords do not match.${color.reset}`);
                        } else {
                            vault.changePassword(newPass);
                            console.log(`${color.green}✔ Master password updated successfully.${color.reset}`);
                        }
                    }
                    break;
                }

                case 'clear': {
                    console.clear();
                    break;
                }

                case 'help':
                case '?': {
                    console.log(HELP_TEXT);
                    break;
                }

                case 'exit':
                case 'quit': {
                    console.log(`${color.gray}Closing session. Goodbye!${color.reset}`);
                    rl.close();
                    return;
                }

                default: {
                    console.log(`${color.red}Unknown command: /${cmdName}.${color.reset} Type ${color.yellow}/help${color.reset} for available slash commands.`);
                    break;
                }
            }
        } catch (err) {
            console.error(`${color.red}Error executing command: ${err.message}${color.reset}`);
        }

        rl.prompt();
    }).on('close', () => {
        process.exit(0);
    });
}

module.exports = {
    startRepl,
    formatValue
};
