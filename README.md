<p align="center"><img src="images/banner.png" alt="Arnolds Harness. An AI agent that runs entirely on your own Windows PC."></p>

<p align="center">
<a href="https://github.com/Arnolddevcode/arnolds-harness/releases/latest"><img src="https://img.shields.io/github/v/release/Arnolddevcode/arnolds-harness?label=version&color=f2b84b&labelColor=14232a" alt="Version"></a>
<img src="https://img.shields.io/badge/Windows-11-f2b84b?labelColor=14232a" alt="Windows 11">
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-f2b84b?labelColor=14232a" alt="MIT license"></a>
</p>

<p align="center"><b><a href="https://github.com/Arnolddevcode/arnolds-harness/releases/latest/download/Arnolds-Harness-Setup.exe">Download the installer</a></b> &nbsp;|&nbsp; <a href="README.de.md">Deutsch</a></p>

Arnolds Harness reads and edits files, runs commands, searches the web, browses in its own built-in browser, operates your mouse and keyboard and looks at images. The language model runs on your own graphics card, so you need no account and no AI provider. If you want, you can also use other models, local or in the cloud. The app speaks English and German and asks for your language on first start.

![The model added a pause key to a small game and asks before it runs a command](images/approval.png)

## What it can do

| Area | What works |
|---|---|
| **Files and commands** | Reads, edits and tests projects. It keeps a backup of every file it changes |
| **Built-in browser** | A browser on the right of the chat (Ctrl+B). The model opens, reads, clicks and fills in pages there. Sign-ins stay, in a profile of its own |
| **Your own browser** | Edge, Chrome, Brave, Opera, Vivaldi and Firefox through the bundled [extension](#the-browser-extension), for pages with your own sign-ins |
| **PC control** | Screenshots, mouse and keyboard for any program, such as Paint, WhatsApp or the Windows settings. [Esc stops it](#pc-control) |
| **Unload model** | For Blender, games or other heavy programs the model can unload itself from graphics card and RAM, run the job, and load itself again afterwards |
| **Models** | Qwen4 on your graphics card by default. Also Ollama, LM Studio, llama.cpp, your own server, or OpenAI, Anthropic and OpenRouter with your own key |
| **Context window** | A slider from 8K up to 1 million tokens, as far as the model supports it. Click the number to type your own |
| **Attachments** | Images, PDF, Word, Excel, PowerPoint, text, and emails from your mailbox (read-only) |
| **Skills** | Ready-made instructions from skills.sh and GitHub. It can find and install them itself |
| **Plugins** | Services and programs through the open standard MCP |
| **Instructions** | Your own rules in `Acode.md`, for everything or per project. It also reads `AGENTS.md` |
| **Web search** | Exa without sign-in, or Brave, Tavily, Google and SearXNG with your own access |
| **Thinking levels** | Low to Max, plus Ultracode for hard tasks |
| **Advanced settings** | Engine, model build, VRAM reserve, KV cache, image reader and more, for people who like to tune |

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

At every level it also asks before buying, sending and deleting on websites, for files with credentials, and before installing skills and plugins. Before it takes over mouse and keyboard, it asks once per chat (not in Onlydel).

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
3. While it downloads, the app offers to connect your own browser. You can skip that: the built-in browser works right away.

Updates arrive by themselves. They are signed and checked before they are installed.

## PC control

Turn it on or off with **PC control** at the bottom left of the app. While the model works, the app window gets out of the way and a bar at the top of the screen shows what it is doing.

| Question | Answer |
|---|---|
| How do I stop it? | Press **Esc**, or **Ctrl+Alt+End**. Mouse and keyboard are yours again at once |
| What does it see? | Screenshots of your screen while a task runs, nothing in between |
| Does it type passwords? | No. Only you type passwords and PINs |
| How does it work? | A small helper program (`hand\hand.exe`) moves the mouse and presses keys. Screenshots are taken by the app itself |
| Why is it faster now? | The model plans first and then sends a whole list of steps at once (click, drag, type) instead of thinking before every click. Longer jobs go to a quick executor that thinks less. Buttons in normal Windows programs (Paint, Explorer, Settings) are clicked by their name, so the click lands exactly, even after a menu opened |
| Can I turn the planner off? | Yes: **Planner and executor** in the settings under PC control |

## The browser extension

You only need it if the model should use pages with your own sign-ins. For everything else there is the built-in browser. The extension works in Edge, Chrome, Brave, Opera, Vivaldi and Firefox. It comes with the installer, but you have to turn it on once yourself, because browsers do not let programs do that:

1. Click **Extension** at the bottom left of the app and pick your browser. **Open** copies the address of its extensions page: paste it and press Enter.
2. Turn on **Developer mode** and leave it on.
3. Click **Load unpacked** and select the folder whose path the app copies for you.

**Firefox:** load the file as a temporary add-on, then enter the pairing code from the app in the extension's settings. Firefox forgets temporary add-ons when it closes, until the extension is signed by Mozilla.

| Question | Answer |
|---|---|
| Which tabs does the model see? | Only those it opened itself and those you share with the extension icon |
| Where does the data go? | To the app on the same PC (`127.0.0.1`) |
| Does it type passwords? | No. Only you fill in password fields |

## What leaves your PC

The model runs locally. If you pick a cloud model (OpenAI, Anthropic, OpenRouter), your chats go to that provider, and the app shows a notice. Otherwise only these go to the internet: web searches (to Exa by default), pages it opens, data for plugins you connect, commands that use the internet, and the check for updates. Passwords and keys are stored encrypted through Windows.

## Run from source

You need [Node.js](https://nodejs.org) 22 or newer.

```powershell
git clone https://github.com/Arnolddevcode/arnolds-harness
cd arnolds-harness\app
npm install
npm start
```

`npm test` checks model selection, updates, permissions, skills, plugins, advanced settings and translations. `npm run setup` builds the installer.

| Folder | Contents |
|---|---|
| `app\main.mjs`, `app\kern` | Agent, tools, permissions, plugins, updates |
| `app\ui` | Interface, without a framework |
| `app\ui\en.js`, `app\kern\en.mjs` | English texts. The German text in the code is the key |
| `app\kern\anbieter.mjs`, `app\kern\fremd.mjs` | Other models (OpenAI-compatible and Anthropic) |
| `app\kern\innenbrowser.mjs` | Built-in browser |
| `app\kern\computer.mjs`, `hand` | PC control. `hand\hand.cs` is built with the C# compiler that comes with Windows |
| `browser-erweiterung` | Extension for Chromium browsers. `firefox.mjs` builds the Firefox version |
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
