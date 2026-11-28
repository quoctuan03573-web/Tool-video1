# /setup - Environment Setup

## Trigger

Run when the user types `/setup`.

## Support Matrix

The setup must detect the current OS without asking the user.

| Platform | Support level | Notes |
|---|---|---|
| macOS 14+ | Supported | Intel and Apple Silicon |
| Windows 11+ / Windows Server 2019+ | Supported | Run in PowerShell or Command Prompt; restart the shell after system installs when PATH does not refresh |
| Ubuntu 22.04 / 24.04 | Supported | x86-64 or arm64 |
| Debian 12 / 13 | Supported | x86-64 or arm64 |
| Fedora / RHEL / Arch / other Linux | Best effort | Node and ffmpeg may install, but the pinned Playwright version does not officially guarantee these distributions |

WSL is treated as Linux. Do not run Linux package-manager commands from native
Windows.

## Prerequisites

- Internet access to npm, Playwright's browser CDN, TTS/STT APIs, and public
  demo URLs.
- Permission to install system packages:
  - macOS: permission to install Homebrew packages.
  - Windows: an Administrator terminal may be required for `winget` or Chocolatey.
  - Linux: `sudo` access.
- At least 2 GB free disk space for Node packages, Chromium, and render output.

## Required Versions And Tools

| Tool | Requirement | Why |
|---|---|---|
| Node.js | 20.x, 22.x, or 24.x | Required by the pinned Playwright toolchain |
| npm | Installed with Node.js | Installs project dependencies and runs CLIs |
| Chromium for Playwright | Installed from the project's Playwright version | Required by `creative/demo-scroll` |
| ffmpeg | Available on `PATH` | Required when Gemini TTS returns PCM audio |

## Steps

### 1. Detect Platform

Detect `darwin`, `win32`, or Linux. On Linux, read `/etc/os-release` and
classify Debian/Ubuntu, Fedora/RHEL, Arch, or unknown.

If the platform is outside the supported matrix, report that setup is best
effort before continuing.

### 2. Install Or Upgrade Node.js

Verify:

```text
node --version
npm --version
```

Node must be major version 20, 22, or 24. Install an LTS release when Node is
missing or unsupported.

| Platform | Install command |
|---|---|
| macOS | `brew install node@22` |
| Windows | `winget install --id OpenJS.NodeJS.LTS -e` |
| Windows fallback | `choco install nodejs-lts -y` |
| Debian/Ubuntu | Install Node.js 22 through NodeSource, then `sudo apt-get install -y nodejs` |
| Fedora/RHEL | `sudo dnf install -y nodejs npm` |
| Arch | `sudo pacman -S --noconfirm nodejs npm` |

On Windows, if a new `node` command is not visible after installation, restart
the terminal and resume setup. Do not report success until `node --version` and
`npm --version` work in the current shell.

### 3. Install ffmpeg

Skip installation when `ffmpeg -version` already succeeds.

| Platform | Install command |
|---|---|
| macOS | `brew install ffmpeg` |
| Windows | `winget install --id Gyan.FFmpeg -e` |
| Windows fallback | `choco install ffmpeg -y` |
| Debian/Ubuntu | `sudo apt-get update` then `sudo apt-get install -y ffmpeg` |
| Fedora/RHEL | Install ffmpeg from the configured distribution repositories |
| Arch | `sudo pacman -S --noconfirm ffmpeg` |

Verify `ffmpeg -version` after installation. On Windows, restart the terminal if
the installer updated PATH.

### 4. Install Project Packages

Run from the project root:

```text
npm install
```

Use the lockfile already in the repository. Halt on a non-zero exit.

### 5. Install Chromium

Chromium is required for `scripts/record-demo.mjs`.

- macOS and Windows:

```text
npx playwright install chromium
```

- Supported Linux distributions:

```text
npx playwright install --with-deps chromium
```

`--with-deps` may invoke the Linux package manager and require `sudo`. For
best-effort Linux distributions, try `npx playwright install chromium`, report
missing shared-library errors clearly, and do not claim full support.

Re-run this step after upgrading Playwright because each Playwright version
requires matching browser binaries.

### 6. Verify The Toolchain

All checks below must pass:

```text
node --version
npm --version
ffmpeg -version
npx playwright --version
npx playwright install --list
npx remotion versions
npx tsc --noEmit
npm test
```

Confirm that the Playwright browser list includes Chromium. A successful npm
install alone is not sufficient.

### 7. Create `.env`

If `.env` does not exist, copy `.env.example` using a filesystem API when
available. Shell-specific fallbacks:

- macOS/Linux: `cp .env.example .env`
- Windows PowerShell: `Copy-Item .env.example .env`
- Windows Command Prompt: `copy .env.example .env`

Do not overwrite an existing `.env`.

Required configuration:

| Variable | Required | Description |
|---|---|---|
| `ASPECT_RATIO` | No | `9:16` default or `16:9` |
| `THEME` | No | `dark` default or `light` |
| `SHOW_SUBTITLES` | No | `true` default |
| `ELEVENLABS_API_KEY` | No* | Primary TTS provider |
| `ELEVENLABS_VOICE_ID` | No | ElevenLabs voice ID |
| `GEMINI_API_KEY` | No* | Fallback TTS provider |
| `GEMINI_TTS_VOICE` | No | Gemini voice, default `Achird` |
| `GROQ_API_KEY` | No* | Primary STT provider |
| `GROQ_STT_MODEL` | No | Groq STT model, default `whisper-large-v3-turbo` |
| `STT_API_KEY` | No* | Fallback api.stt.ai Bearer token |
| `STT_LANGUAGE` | No | STT language, default `vi` |

At least one TTS key is required before `/gen-video`. Provider priority is
ElevenLabs, then Gemini.
At least one STT key is required before `/gen-video`. Provider priority is
Groq, then api.stt.ai.

## Error Handling

- Unsupported Node major version: install a supported LTS release and recheck.
- System package installation fails: report the platform, attempted command,
  and stderr, then halt.
- Chromium install fails: report whether the failure is a browser download or
  a Linux shared-library dependency issue, then halt.
- A command becomes available only after PATH refresh: ask for a terminal
  restart and halt instead of continuing with a partial setup.
- Do not report setup success when any toolchain verification command fails.

## Output

Report:

- Detected OS and Linux distribution when applicable.
- Support level: supported or best effort.
- Node.js, npm, ffmpeg, Playwright, Chromium, and Remotion verification status.
- Whether `.env` was created or preserved.
- Reminder to fill API keys before `/gen-video`.
