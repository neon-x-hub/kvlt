const { spawnSync } = require('child_process');

/**
 * Copies a text string to the system clipboard.
 * Windows: uses clip.exe with PowerShell Set-Clipboard fallback.
 * macOS: uses pbcopy.
 * Linux: uses xclip / xsel.
 * 
 * @param {string} text 
 */
function copyToClipboard(text) {
    const valStr = String(text);
    const platform = process.platform;

    if (platform === 'win32') {
        // Primary: Native Windows clip.exe via stdin pipe
        const clipRes = spawnSync('clip', { input: valStr, encoding: 'utf8' });
        if (clipRes.status === 0 && !clipRes.error) {
            return;
        }

        // Secondary fallback: PowerShell Set-Clipboard command
        const psRes = spawnSync('powershell', ['-NoProfile', '-Command', '$Input | Set-Clipboard'], {
            input: valStr,
            encoding: 'utf8'
        });
        if (psRes.status === 0 && !psRes.error) {
            return;
        }

        throw new Error(clipRes.error?.message || psRes.error?.message || 'Failed to copy to clipboard on Windows.');
    } else if (platform === 'darwin') {
        const pbRes = spawnSync('pbcopy', { input: valStr, encoding: 'utf8' });
        if (pbRes.status === 0 && !pbRes.error) {
            return;
        }
        throw new Error(pbRes.error?.message || 'Failed to copy to clipboard via pbcopy.');
    } else if (platform === 'linux') {
        const xclipRes = spawnSync('xclip', ['-selection', 'clipboard'], { input: valStr, encoding: 'utf8' });
        if (xclipRes.status === 0 && !xclipRes.error) {
            return;
        }

        const xselRes = spawnSync('xsel', ['--clipboard', '--input'], { input: valStr, encoding: 'utf8' });
        if (xselRes.status === 0 && !xselRes.error) {
            return;
        }

        throw new Error('Failed to copy to clipboard. Please ensure xclip or xsel is installed.');
    } else {
        throw new Error(`Clipboard copy is not supported on platform: ${platform}`);
    }
}

module.exports = {
    copyToClipboard
};
