# kvlt

A lightweight, encrypted key-value store CLI with an interactive slash-command interface and on-demand decryption.

just a fun side project born out of paranoia about storing plain CSV files containing sensitive passwords sitting around on disk.

![kvlt](./assets/kvlt_demo.gif)

---

## Features

- **Decrypt-on-Demand Security**: Decrypts vault data from disk only when executing a read or write operation. Unencrypted data is immediately discarded and never held persistently in memory.
- **AES-256-GCM Encryption**: Uses 256-bit AES authenticated encryption with GCM auth tag validation and PBKDF2 (100,000 iterations) key derivation.
- **Interactive Slash-Command REPL**: Interactive terminal shell with intuitive slash commands (`/get`, `/set`, `/list`, `/search`, `/delete`, `/help`, `/exit`).
- **Direct Command Mode**: Supports quick one-shot command line executions for shell scripting and automation.
- **Zero External Dependencies**: Built entirely using Node.js native modules (`crypto`, `fs`, `readline`, `path`).
- **Clean Terminal UX**: Formatted terminal output with asterisk (`*`) password input masking.
- **Automatic JSON Parsing**: Auto-parses JSON string inputs (objects, arrays, booleans, numbers) for rich data storage.
- **CSV Importer Utility**: Includes a standalone script (`import_csv.js`) to migrate credentials from CSV files (just a gift (. ❛ ᴗ ❛.) ).

---

## Installation

### Prerequisites
- Node.js: v14.0.0 or higher

### Local Setup / Linking

```bash
git clone https://github.com/neon-x-hub/kvlt.git
cd kvlt
npm link
```

Now you can run the `kvlt` command from anywhere in your terminal.

---

## Usage

### 1. Interactive REPL Mode (Recommended)

Run `kvlt` followed by the vault file path (or omit to use the default `vault.kvlt`):

```bash
kvlt secrets.kvlt
```

You will be securely prompted for your password:

```text
# If opening an existing vault file:
Enter password for secrets.kvlt: ********

# If opening/creating a new vault file for the first time:
Vault file "secrets.kvlt" does not exist.
Creating a new vault at: /path/to/secrets.kvlt

Set master password for new vault: ********
Confirm master password: ********

Created and initialized new encrypted vault: secrets.kvlt
Vault unlocked successfully: secrets.kvlt
Type /help to list available slash commands, or /exit to quit.

kvlt:secrets.kvlt> /set apiKey "sk-test-123456789"
Saved key [apiKey] successfully.

kvlt:secrets.kvlt> /set dbConfig {"host":"localhost","port":5432}
Saved key [dbConfig] successfully.

kvlt:secrets.kvlt> /get dbConfig
[dbConfig]:
{
  "host": "localhost",
  "port": 5432
}

kvlt:secrets.kvlt> /list

--- Vault Entries (2) ---
  [apiKey]: "sk***
  [dbConfig]: {"h***

kvlt:secrets.kvlt> /list -r

--- Vault Entries (2) ---
  [apiKey]: "sk-test-123456789"
  [dbConfig]: {"host":"localhost","port":5432}

kvlt:secrets.kvlt> /exit
Closing session. Goodbye!
```

---

### 2. Direct Command Mode

For quick lookups or automation scripts, pass subcommands directly:

#### Set a key
```bash
kvlt set secrets.kvlt apiKey "sk-test-123456789"
```

#### Get a key
```bash
kvlt get secrets.kvlt apiKey
```

#### Copy value to clipboard
```bash
kvlt copy secrets.kvlt apiKey
```

#### Search keys or values (values masked by default; pass `-r` to reveal)
```bash
kvlt search secrets.kvlt localhost -r
```

---

### 3. Importing Credentials from CSV (`import_csv.js`)

Use the standalone `import_csv.js` utility script to bulk-import credentials from a CSV file into your encrypted vault:

```bash
node import_csv.js <path_to_csv> [vault_file]
```

**Expected CSV Structure**:
```csv
name,url,username,password,note
github,https://github.com,octocat,superSecret123,my github note
google,https://google.com,alice@gmail.com,pass456,google note
```

**Key Format Generated**: `<name>.<url_hash_5chars>.<username>`
**Value Stored**: `<password>`

---

## Slash Commands Reference

| Slash Command | Aliases | Description |
| :--- | :--- | :--- |
| `/set <key> <val>` | - | Store or update a key. Auto-parses JSON values. |
| `/get <key>` | - | Retrieve the value associated with a key. |
| `/copy <key>` | `/cp` | Copy value of specified key directly to clipboard. |
| `/search [query] [-r]` | `/find` | Search keys and values by substring match. Append `-r` (or `--reveal`) to reveal unmasked values. |
| `/list [-r]` | `/ls` | Display all entries in the vault (values masked by default; append `-r` or `--reveal` to unmask). |
| `/delete <key>` | `/del`, `/rm` | Permanently remove a key from the vault. |
| `/passwd` | `/password`, `/chpass` | Change the master password for the current vault. |
| `/clear` | - | Clear terminal screen buffer. |
| `/help` | `/?` | Display available slash commands and usage guide. |
| `/exit` | `/quit` | Exit the interactive session safely. |

---

## Architecture & Security

```text
kvlt/
├── index.js          # Main CLI entry point & command router
├── import_csv.js     # Standalone CSV importer utility
└── src/
    ├── crypto.js     # AES-256-GCM encryption & PBKDF2 key derivation
    ├── vault.js      # On-demand decryption/encryption storage manager
    ├── prompt.js     # Raw-mode terminal password masking with asterisks
    └── repl.js       # Interactive slash command REPL & UI output
```

### Encryption Specification
- **Key Derivation**: PBKDF2 with SHA-256, 100,000 iterations, 16-byte random salt.
- **Cipher**: AES-256-GCM with a 12-byte random Initialization Vector (IV).
- **Authentication**: 16-byte Auth Tag verified on every decryption attempt.
- **Packed Binary Format**: `[16-byte Salt] [12-byte IV] [16-byte Auth Tag] [Ciphertext]`

---

## License

[MIT](LICENSE)
