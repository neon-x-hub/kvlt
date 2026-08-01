const readline = require('readline');

/**
 * Securely prompts for a password in terminal with asterisk masking (*).
 * Prevents double-echoing by handling process.stdin raw mode directly without readline stdout.
 * @param {string} promptText 
 * @returns {Promise<string>}
 */
function getPassword(promptText = 'Password: ') {
    return new Promise((resolve) => {
        process.stdout.write(promptText);
        let pass = '';

        if (process.stdin.isTTY) {
            process.stdin.setRawMode(true);
            process.stdin.resume();
            process.stdin.setEncoding('utf8');

            function onData(char) {
                // Enter / Line Feed / Carriage Return
                if (char === '\n' || char === '\r' || char === '\u0004') {
                    process.stdin.setRawMode(false);
                    process.stdin.pause();
                    process.stdin.removeListener('data', onData);
                    process.stdout.write('\n');
                    resolve(pass);
                } else if (char === '\u0003') { // Ctrl+C
                    process.exit(0);
                } else if (char === '\u007f' || char === '\b') { // Backspace / Delete
                    if (pass.length > 0) {
                        pass = pass.slice(0, -1);
                        process.stdout.write('\b \b');
                    }
                } else if (char.length === 1 && char >= ' ' && char !== '\u007f') {
                    // Single printable character
                    pass += char;
                    process.stdout.write('*');
                }
            }

            process.stdin.on('data', onData);
        } else {
            // Non-TTY environment fallback (e.g. piped input)
            const rl = readline.createInterface({
                input: process.stdin,
                output: null
            });
            rl.question('', (answer) => {
                rl.close();
                resolve(answer);
            });
        }
    });
}

/**
 * Utility for general text question prompt.
 * @param {string} query 
 * @returns {Promise<string>}
 */
function askQuestion(query) {
    return new Promise((resolve) => {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });
        rl.question(query, (answer) => {
            rl.close();
            resolve(answer.trim());
        });
    });
}

module.exports = {
    getPassword,
    askQuestion
};
