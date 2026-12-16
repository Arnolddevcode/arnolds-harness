<p align="center"><img src="images/banner.png" alt="Arnolds Harness. An AI agent that runs entirely on your own Windows PC."></p>

<p align="center">
<a href="https://github.com/Arnolddevcode/arnolds-harness/releases/latest"><img src="https://img.shields.io/github/v/release/Arnolddevcode/arnolds-harness?label=version&color=f2b84b&labelColor=14232a" alt="Version"></a>
<img src="https://img.shields.io/badge/Windows-11-f2b84b?labelColor=14232a" alt="Windows 11">
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-f2b84b?labelColor=14232a" alt="MIT license"></a>
</p>

<p align="center"><b><a href="https://github.com/Arnolddevcode/arnolds-harness/releases/latest/download/Arnolds-Harness-Setup.exe">Download the installer</a></b> &nbsp;|&nbsp; <a href="README.de.md">Deutsch</a></p>

Arnolds Harness reads and edits files, runs commands, searches the web, operates your browser and looks at images. The language model runs on your own graphics card, so you need no account and no AI provider. The app speaks English and German and asks for your language on first start.

![The model added a pause key to a small game and asks before it runs a command](images/approval.png)

## What it can do

| Area | What works |
|---|---|
| **Files and commands** | Reads, edits and tests projects. It keeps a backup of every file it changes |
| **Browser** | Opens, reads, clicks and fills in pages in Microsoft Edge through the bundled [extension](#the-browser-extension) |
| **Attachments** | Images, PDF, Word, Excel, PowerPoint, text, and emails from your mailbox (read-only) |
| **Skills** | Ready-made instructions from skills.sh and GitHub. It can find and install them itself |
| **Plugins** | Services and programs through the open standard MCP |
| **Instructions** | Your own rules in `Acode.md`, for everything or per project. It also reads `AGENTS.md` |
| **Web search** | Exa without sign-in, or Brave, Tavily, Google and SearXNG with your own access |
| **Thinking levels** | Low to Max, plus Ultracode for hard tasks |

![The settings with two connected plugins](images/plugins.png)

## How much it may do alone

| Level | Runs freely | Asks you |
|---|---|---|
| **Ask always** | reading and searching | before every change, command and website |
| **Medium** | editing files in the project | for commands, new websites and deleting |
| **LAuto** | what the model itself rates as harmless | for the rest, and always when several things get deleted |
| **Onlydel** | almost everything | when one command deletes several things |

> [!WARNING]
> **In Onlydel the agent can do almost anything on your PC without asking:** overwrite files, delete single files, run programs and send data to the internet. Its last safeguard stops it when a command deletes several things at once, and that check does not catch every case. Back up important files before you turn it on.

At every level it also asks before buying, sending and deleting on websites, for files with credentials, and before installing skills and plugins.

## What you need

| | Minimum | Tested with |
|---|---|---|
| **System** | Windows 11 | Windows 11 |
| **Graphics card** | NVIDIA RTX or AMD Radeon RX 6000, 7000, 9000 with 8 GB | RTX 5060 Laptop, 8 GB |
| **RAM** | 24 GB | 24 GB |
| **Disk space** | 52 to 64 GB free, depending on the model | |
| **Download** | 36 to 44 GB, once | |

The app detects your hardware and suggests a matching build of Qwen4-35B-A3B:

| For example | Build | Size |
|---|---|---|
| RTX 5060 with 24 GB RAM | IQ2_S | 13.4 GB |
| RTX 4070, RTX 5080, RX 9070 (XT) with 32 GB RAM | Q3_K_XXS | 14.5 GB |
| RTX 4090 with 64 GB RAM, RX 7900 XTX with 32 GB RAM | Q4_K_S | 20.9 GB |

**Speed on the RTX 5060 Laptop (8 GB, 24 GB RAM, plenty of RAM free):** 106 to 110 tokens per second for code, 64 to 77 for German text. It gets much slower when other programs fill the RAM.

**AMD:** downloading and installing the engine is verified, running on a Radeon is not yet. Reports are welcome.

## Install

1. [Download the installer](https://github.com/Arnolddevcode/arnolds-harness/releases/latest/download/Arnolds-Harness-Setup.exe) and open it. Windows shows a warning because the program is not signed with a purchased certificate: choose "More info", then "Run anyway".
2. Choose your language. The app then suggests a model, and one click downloads everything.
3. While it downloads, the app walks you through connecting the browser.

Updates arrive by themselves. They are signed and checked before they are installed.

## The browser extension

It lets the model operate Microsoft Edge. It comes with the installer, but you have to turn it on once yourself, because Edge does not let programs do that:

1. Click **Browser** at the bottom left of the app, then **Open Edge**. The address `edge://extensions` is already copied: paste it and press Enter.
2. Turn on **Developer mode** and leave it on.
3. Click **Load unpacked** and select the folder whose path the app copies for you.

| Question | Answer |
|---|---|
| Which tabs does the model see? | Only those it opened itself and those you share with the extension icon |
| Where does the data go? | To the app on the same PC (`127.0.0.1`) |
| Does it type passwords? | No. Only you fill in password fields |

## What leaves your PC

The model runs locally. Only these go to the internet: web searches (to Exa by default), pages it opens, data for plugins you connect, commands that use the internet, and the check for updates. Passwords and keys are stored encrypted through Windows.

## Run from source

You need [Node.js](https://nodejs.org) 22 or newer.

```powershell
git clone https://github.com/Arnolddevcode/arnolds-harness
cd arnolds-harness\app
npm install
npm start
```

`npm test` checks model selection, updates, permissions, skills, plugins and translations. `npm run setup` builds the installer.

| Folder | Contents |
|---|---|
| `app\main.mjs`, `app\kern` | Agent, tools, permissions, plugins, updates |
| `app\ui` | Interface, without a framework |
| `app\ui\en.js`, `app\kern\en.mjs` | English texts. The German text in the code is the key |
| `browser-erweiterung` | Extension for Edge |
| `claude_lokal_hook.py` | Rules for deleting in LAuto and Onlydel |
| `werkzeuge` | Screenshots and image comparison |
| `update` | Build, sign and publish the installer |

Names and comments in the code are in German. In some places the app is still called "Qwen Lokal", its name up to version 1.1.0. That stays so that old installations keep getting updates.

## Contribute

Bugs and ideas are welcome as an [issue](https://github.com/Arnolddevcode/arnolds-harness/issues), in English or German. For bugs, please add your graphics card, RAM and the version from "Info and updates".

## License and components

Arnolds Harness is released under the [MIT license](LICENSE). Built by [Arnolddev](https://github.com/Arnolddevcode) together with [Claude](https://claude.com/claude-code).

| Component | License | |
|---|---|---|
| [Strata](https://github.com/Niko1221/Strata) | MIT | Engine, downloaded during setup |
| [Qwen4-35B-A3B by ISTA-DASLab](https://huggingface.co/ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF) | Apache 2.0 | Model, downloaded during setup |
| [Electron](https://www.electronjs.org) | MIT | App framework |
| [MCP SDK](https://github.com/modelcontextprotocol/typescript-sdk), [ImapFlow](https://imapflow.com), [mailparser](https://nodemailer.com/extras/mailparser), [ws](https://github.com/websockets/ws) | MIT | Plugins, email, connection to the browser |
| [PDF.js](https://mozilla.github.io/pdf.js/) | Apache 2.0 | Reading PDFs |
