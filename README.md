<p align="center"><img src="images/banner-1.6.6.png" alt="Arnolds Harness 1.6.6. Films with real light. Runs entirely on your own PC."></p>

<p align="center">
<a href="https://github.com/Arnolddevcode/arnolds-harness/releases/latest"><img src="https://img.shields.io/github/v/release/Arnolddevcode/arnolds-harness?label=version&color=f2b84b&labelColor=14232a" alt="Version"></a>
<img src="https://img.shields.io/badge/Windows-11-f2b84b?labelColor=14232a" alt="Windows 11">
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-f2b84b?labelColor=14232a" alt="MIT license"></a>
</p>

<p align="center"><b><a href="https://github.com/Arnolddevcode/arnolds-harness/releases/latest/download/Arnolds-Harness-Setup.exe">Download the installer</a></b> &nbsp;|&nbsp; <a href="README.de.md">Deutsch</a></p>

<h1 align="center">Arnolds Harness: a free local AI agent for Windows</h1>

<h3 align="center">Your own AI agent. On your own graphics card.<br>No subscription, no account, no message limit.</h3>

<p align="center">An open-source agent harness for Qwen4 and other local LLMs. It works with 8 GB of VRAM. See it in action on the <a href="https://arnolddevcode.github.io/arnolds-harness/">website</a> or read <a href="https://arnolddevcode.github.io/arnolds-harness/qwen4-8gb-vram/">how Qwen4 35B runs on 8 GB</a>.</p>

<p align="center"><img src="images/scenes.gif" alt="Four animated 3D scenes: a lighthouse at sunset, a café in the rain, a street with houses and a mountain station in the snow"></p>

<p align="center"><b>One prompt each. Built by a local model on a laptop with 8 GB of graphics memory.</b><br>The café took 33 minutes, the station 46. Both use the 3D kit that comes with 1.6.0: it measures the scene and tells the model what floats, is hidden or gets cut off.</p>

## New in 1.6.6: films with real light

Give the model a reference video and your own 3D models and say that it should look realistic. The app measures the reference, the model writes a short film script with places, time of day, weather and camera, and [Blender](https://www.blender.org) renders it on your graphics card.

<p align="center"><img src="images/film-real.gif" width="62%" alt="Two cars in a burning field, an empty room, a meadow at sunset, on a pier, in a yellow corridor and in a cave with lava, their headlights blinking to the beat"></p>

<p align="center"><b>Written by the local model alone, in 75 minutes on the same 8 GB laptop.</b><br>33 of them went into measuring the reference. That takes about 15 minutes now.<br><sub>Shown are parts of the film without its captions. The 3D models of the cars were supplied, the choreography follows an existing TikTok edit. We only started the last step, joining the finished pictures.</sub></p>

| | What the app does so that a small model can do this |
|---|---|
| **13 places** | Street, city, village, forest, field, mountains, desert, room, corridor, hall, cave, sea and stage, with time of day and weather |
| **Prepares your models** | Finds the front, the wheels and the lamps of a car, builds in missing wheels, sets exposure and camera by itself |
| **Checks before it renders** | Tilted wheels, blocked view, swapped names, captions on top of each other. A quick test picture of each scene gets a score |

You need Blender 4.2 or newer. Rendering takes a while: 24 seconds of film needed about 23 minutes.

**The 3D kit checks more honestly, too.** It now separates what is certainly wrong from what is only worth a look, says what blocks the view, and moves on after two failed attempts instead of getting stuck. The model built this street café in 23 minutes from one prompt:

<p align="center"><img src="images/cafe-street.jpg" width="640" alt="A street café in the evening with a glowing street lamp, a menu board, tables, a bicycle leaning against the wall and a cat on a stone wall"></p>

Much of this came from people who looked closely: thanks to [Harness Lens](https://huggingface.co/spaces/harness-hub/harness-lens) and to nootxlm and capitaharlock in the [Hugging Face forum](https://discuss.huggingface.co/t/194893).

## Since 1.6.5: it rebuilds video edits

Give the model a video as a reference and say what should be different, for example another car. The app measures the reference and hands the model finished parts. The model puts them together, compares its result with the reference in numbers and records the finished MP4.

<p align="center"><img src="images/edit.gif" width="43%" alt="White line drawing of a VW Passat: a measuring ring draws itself around the logo, the body floats above the chassis, an engine runs, and at the end the picture dives back into the logo"> <img src="images/comic.gif" width="54%" alt="Comic-style VW Passat rocking to the beat in front of turning rays, with a steering wheel, a warning sign and a lightning bolt circling around it"></p>

<p align="center"><b>Both edits were built by the local model on the same 8 GB laptop.</b><br>Left: the first full version took about 30 minutes. The engine and the ending came after short follow-up requests, about 10 and 6 minutes. Right: 7 minutes.<br><sub>Measuring a new reference comes on top, about 10 minutes, once per video. The 3D model of the car was supplied. The choreography follows existing TikTok edits, the left one by @gerxmmvp.</sub></p>

**The engine really runs.** Pistons, crankshaft, valves and throttle plates move together, from one line of code. The model only chooses the engine type, the number of cylinders and the times.

<p align="center"><img src="images/engine.gif" width="640" alt="Cutaway drawing of a running four-cylinder engine next to four throttle plates, a curve with a moving dot and a bar that fills up"></p>

| | What the app does so that a small model can do this |
|---|---|
| **Measures the reference** | Cuts, camera moves, beat, colors, and for each thing in the picture its place, size, start and end. It also finds fast zooms, measuring rings and endless loops |
| **Hands over finished parts** | Rooms with a moving camera, running engines, rings, curves, orbiting symbols, dimension lines, zooms. Two kits: white line drawings and colorful comic style |
| **Builds in stages** | Scene by scene, and each scene gets a score before the next one starts |
| **Improves with one sentence** | "The ring is missing in the intro" is enough. The app compares the edit with the reference by itself and names the exact line |

The score says how well the measured values match, not how beautiful the result is. So far this has been tried with two references, and small captions and connecting lines still go missing.

## See what it builds

**Games it writes and tests itself.** Breakout with five different figures and minigolf with five holes, each a single HTML file. A script plays them for this recording.

![Two levels of a breakout game and a minigolf hole with a rotating bar, where the ball goes in with one shot](images/games.gif)

**Films and ads as finished videos.** An animated Blender clip and an app commercial, made with the video and Blender kits of the app.

![Two cartoon characters greet each other in a park, next to an ad for a vocabulary app](images/videos.gif)

**Same prompt, one version apart.** Left 1.5.6, right 1.6.0 with check rounds, which Ultracode does now.

![Left a road with simple blocky houses and flat grass, right a street with detailed houses, cars, people and dense grass](images/before-after.png)

## Fast on hardware you already own

Both sides run at their real speed, measured on an RTX 5060 laptop:

![1.5.6 writes code at 38 tokens per second, 1.6.0 at 102](images/speed.gif)

| | Measured on the RTX 5060 laptop (8 GB VRAM, 24 GB RAM) |
|---|---|
| **2.7 times** | as fast at writing as version 1.5.6 (38 to 102 tokens per second). Part of that comes from lifting a CPU limit in Windows |
| **314,857 tokens** | read in one go with the 512K context. All three hidden facts were found |
| **95 of 100 points** | in our own checklist test: two games, two 3D scenes and a scheduling program. Claude Sonnet got 100, and its scenes still look better. One run per task |
| **Model start** | About 25 seconds instead of 35 on the RTX 5060 laptop with 128K context, measured from the second start on. After an update or a changed setting the app takes the thorough way once, about 30 seconds |
| **0** | chats sent to an AI provider, unless you choose a cloud model yourself |

## What it is

Arnolds Harness reads and edits files, runs commands, searches the web, browses in its own built-in browser, operates your mouse and keyboard and looks at images and videos. The language model runs on your own graphics card, so you need no account and no AI provider. If you want, you can also use other models, local or in the cloud. The app speaks English and German and asks for your language on first start.

<p align="center"><img src="images/approval.png" width="640" alt="The model added a pause key to a small game and asks before it runs a command"></p>

## What it can do

| Area | What works |
|---|---|
| **Files and commands** | Reads, edits and tests projects. It keeps a backup of every file it changes |
| **Ultracode** | A switch for large, hard tasks: it thinks in several rounds, then goes through your request point by point on the finished result and fixes what is missing or weak, in up to three rounds. Takes considerably longer |
| **Built-in expertise** | Bundled guides for 3D scenes, web pages, videos, video edits, Blender clips and rebuilt pictures. The app picks the right one by itself |
| **Recreates a picture** | Give it a photo or screenshot and it rebuilds it in HTML, Three.js or Blender. It measures position, size and color of every object, calculates the camera from that, and compares its result with the original by numbers. The result is a hand-built scene, not a photo |
| **Rebuilds video edits** | Measures a reference video and rebuilds it with your own car, logo, text or product, with the music of the reference if you want. See [Since 1.6.5](#since-165-it-rebuilds-video-edits) |
| **Realistic films** | Rebuilds a reference with your own 3D models in realistic places, rendered with Blender. See [New in 1.6.6](#new-in-166-films-with-real-light) |
| **Watches videos** | Drop in a video or name a file: the model gets the pictures with their exact times and can describe, check or compare it |
| **Measures pictures** | Takes a picture apart into its shapes, lines and texts, estimates depth and traces outlines. All of it runs on your PC |
| **Makes videos** | Ads, explainers, trailers and vertical clips as a finished MP4 with music. It builds the scenes itself, records them picture by picture, watches the result and corrects it. A 20 to 30 second video took about 15 to 25 minutes on an RTX 5060 laptop |
| **Animated Blender clips** | Short films with characters that walk, look, grab and jump, with camera moves, light and a finished MP4. Needs [Blender](https://www.blender.org) installed. The model unloads itself while Blender renders |
| **Built-in browser** | A browser on the right of the chat (Ctrl+B). The model opens, reads, clicks and fills in pages there. Sign-ins stay, in a profile of its own |
| **Your own browser** | Edge, Chrome, Brave, Opera, Vivaldi and Firefox through the bundled [extension](#the-browser-extension), for pages with your own sign-ins |
| **PC control** | Screenshots, mouse and keyboard for any program, such as Paint, WhatsApp or the Windows settings. [Esc stops it](#pc-control) |
| **Unload model** | For Blender, games or other heavy programs the model can unload itself from graphics card and RAM, run the job, and load itself again afterwards |
| **Optimize for this PC** | One button tries different engine settings, measures the speed and keeps the fastest. Takes 5 to 12 minutes |
| **Check and repair** | Checks app files, settings, chats, updates, services, engine and model server. Runs by itself after every start and fixes harmless things right away, or by hand with `/repair` |
| **Models** | Arnold Fast, Standard or Quality on your graphics card by default, all based on Qwen4-35B-A3B. Also Ollama, LM Studio, llama.cpp, your own server, or OpenAI, Anthropic and OpenRouter with your own key |
| **Finds what you have** | On first start it looks for models in Ollama, LM Studio, llama.cpp, Jan, KoboldCpp and vLLM on your PC and offers them. It only asks addresses on this PC and changes nothing |
| **Context window** | A slider from 8K up to 1 million tokens, as far as the model supports it. Click the number to type your own. With less than 40 GB of RAM the local model starts with 128K for speed and grows in steps when a chat needs more. After a few quiet minutes it goes back to the fast small size by itself. A long chat takes RAM: about 2.6 GB at 256K, 5.2 GB at 512K and 10.3 GB at 1M. Tested on 24 GB of RAM and 8 GB of VRAM: 512K works, 1M does not fit, and the app then loads with 512K by itself |
| **Attachments** | Images, PDF, Word, Excel, PowerPoint, text, and emails from your mailbox (read-only) |
| **Skills** | Ready-made instructions from skills.sh and GitHub. It can find and install them itself |
| **Plugins** | Services and programs through the open standard MCP |
| **Instructions** | Your own rules in `Acode.md`, for everything or per project. It also reads `AGENTS.md` |
| **Web search** | Exa without sign-in, or Brave, Tavily, Google and SearXNG with your own access |
| **Thinking levels** | Low to Max. **Auto**, the default, lets Qwen pick the level for each message itself (about 1 s) and raises it one step after three failed steps in a row, up to Max |
| **Advanced settings** | Engine, model build, VRAM reserve, KV cache, image reader and more, for people who like to tune |

![The thinking levels from Off to Max, with the Ultracode switch below](images/ultracode.png)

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

At every level it also asks before buying, sending and deleting on websites (exception: in Onlydel not on pages served from your own PC, so it can test the forms it builds), for files with credentials, and before installing skills and plugins. Before it takes over mouse and keyboard, it asks once per chat (not in Onlydel).

## What you need

| | Minimum | Tested with |
|---|---|---|
| **System** | Windows 11 | Windows 11 |
| **Graphics card** | NVIDIA RTX or AMD Radeon RX 6000, 7000, 9000 with 8 GB | RTX 5060 Laptop, 8 GB |
| **RAM** | 24 GB | 24 GB |
| **Disk space** | 52 to 64 GB free, depending on the model | |
| **Download** | 36 to 44 GB, once | |

The app detects your hardware and suggests one of three models. All three are Qwen4-35B-A3B, compressed to different sizes:

| Model | Build | Size | Graphics card | For example |
|---|---|---|---|---|
| **Arnold Fast** | IQ2_S | 13.4 GB | 8 to 12 GB | RTX 5060, RTX 4070 |
| **Arnold Standard** | Q3_K_XXS | 14.5 GB | 16 GB or more | RTX 5080, RX 9070 (XT) |
| **Arnold Quality** | Q4_K_S | 20.9 GB | 24 GB or more | RTX 4090, RX 7900 XTX |

Two more builds are available under "Advanced". Only Arnold Fast has been tested by the developer so far.

**Speed on the RTX 5060 Laptop (8 GB, 24 GB RAM, 128K context, optimized):** about 105 to 135 tokens per second for code and 90 to 105 for German text. It gets much slower when other programs fill the RAM. If Windows limits your CPU, the app tells you and offers to lift the limit.

**AMD:** downloading and installing the engine is verified, running on a Radeon is not yet. Reports are welcome.

## Install

1. [Download the installer](https://github.com/Arnolddevcode/arnolds-harness/releases/latest/download/Arnolds-Harness-Setup.exe) and open it. Windows shows a warning because the program is not signed with a purchased certificate: choose "More info", then "Run anyway".
2. Choose your language. The app then suggests a model, and one click downloads everything.
3. While it downloads, the app offers to connect your own browser. You can skip that: the built-in browser works right away.
4. When the model is loaded, run **Settings > Model > Optimize for this PC** once. The best number of CPU cores is different on every PC.

Updates arrive by themselves. They are signed and checked before they are installed. The app asks this repository first. The two backup addresses in `aktualisierung.json` belong to `LoewolfERSTELLER`, the former name of this GitHub account. An update from there has to pass the same signature check.

### If something does not work

**Settings > Repair** shows what is wrong and fixes it on request. **Copy report** gives you a text without your name that you can add to an issue.

An antivirus such as Bitdefender sometimes removes parts of the app, because the setup has no paid certificate. The app then tells you which folders are affected. It never changes your antivirus: restore the files from quarantine there and add an exception for these folders yourself. Does version 1.5.6 or older no longer find updates? Then download the [latest setup](https://github.com/Arnolddevcode/arnolds-harness/releases/latest) once and install it over the old version. Your chats, settings and the model stay.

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

`npm test` checks model selection, updates, permissions, skills, plugins, advanced settings, video measuring and translations. `npm run setup` builds the installer. The depth model for pictures (42 MB) only comes with the installer. Without it, everything else works.

| Folder | Contents |
|---|---|
| `app\main.mjs`, `app\kern` | Agent, tools, permissions, plugins, updates |
| `app\kern\anleitungen` | Bundled guides and kits. `edit\raumfilm.js` draws edits with a moving camera, `edit\flachfilm.js` comic edits |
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
| [three.js](https://threejs.org) | MIT | 3D drawing in the kits |
| [Depth Anything V2 Small](https://github.com/DepthAnything/Depth-Anything-V2) | Apache 2.0 | Depth in pictures, comes with the installer |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) | MIT | Runs the depth model |

Volkswagen, VW and Passat are trademarks of their owner. The edits on this page are fan-made examples and have no connection to Volkswagen.
