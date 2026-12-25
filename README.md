# Bagong Taon Countdown

**Visit it: https://bagong-taon-countdown.vercel.app**

A New Year countdown set in a pixel-art Filipino barangay. The parol comes down over an old stone church, the whole street is outside in polka dots, and midnight strikes at exactly the right moment for each visitor.

![The title screen at dusk](docs/screenshots/title.png)

## Screenshots

| The street | Midnight |
| --- | --- |
| ![Church, sari-sari store and jeepney](docs/screenshots/street.png) | ![Manigong Bagong Taon over the church](docs/screenshots/midnight.png) |

![The countdown on a phone](docs/screenshots/phone.png)

## How the countdown stays accurate

- **Your own midnight.** It counts to 1 January in the visitor's time zone, using the zone's rules for that night, so daylight saving is handled.
- **Checked against a server.** Device clocks are often wrong. The page asks [`/api/time`](api/time.ts) for the time several times, keeps the fastest reply, and corrects for the trip.
- **Kept in check.** It syncs again every ten minutes, after sleep, when the connection returns, and at once if the device clock is changed.
- **One reading per frame.** The digits, the parol, the sounds and the fireworks all use the same value, so they cannot disagree.
- **Never stuck.** If the server cannot be reached it falls back to the web server's date header, then to the device clock, and the title screen says so.

`npm test` checks eleven time zones from GMT+14 to GMT-11, every second of the last day, and a daylight saving change.

## Things to try

- Tap the twelve round fruits on the Media Noche table, one for each month. Each gives a wish, and finding all twelve sets off a finale.
- Tap the song title at the top left to play the next song.
- Tap the lechon to hear the skin crackle.
- Tap the church to ring the bell, the parol to make it sparkle, or the jeepney to hear its horn.
- Press **See midnight** to preview the last seconds. The real countdown keeps running underneath.
- Go full screen with the button or the F key. On an iPhone, add the page to the home screen instead.
- Drag to look around; scroll or pinch to zoom.

## What is in the barangay

Bahay na bato with capiz windows, bahay kubo, a sari-sari store, a jeepney, a tricycle, a sorbetes cart, a basketball ring, strings of Christmas lights, tangled wires, a chalk piko court, lusis and torotot. Children jump at midnight to grow taller. Twelve round fruits wait on the Media Noche table, and in front of it a family shares lechon, pancit, lumpia and rice on banana leaves.

## The music

Traditional, public-domain songs, played rondalla style by a small synth in the browser: Bahay Kubo, Paru-parong Bukid, Leron Leron Sinta, Dandansoy, Pamulinawen, Doon Po sa Amin and Ili-ili Tulog Anay. Midnight always gets Auld Lang Syne. To add a song, write its notes in [`src/audio/songs.ts`](src/audio/songs.ts).

## Run it locally

You need Node.js 22.18 or newer.

```bash
git clone https://github.com/joshuaarao42-arch/NEW-YEAR-COUNTDOWN.git
cd NEW-YEAR-COUNTDOWN
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server |
| `npm test` | Checks the countdown and the songs |
| `npm run build` | Checks types and builds to `dist/` |
| `npm run preview` | Serves the production build |

`/api/time` only runs on Vercel. Locally, the page uses the development server's date header.

## Change the words

Greetings, wishes and the signature are in [`src/lib/copy.ts`](src/lib/copy.ts). The year updates by itself.

## Deploy to Vercel

`vercel.json` holds all the settings, and no environment variables are needed.

1. In Vercel, choose **Add New > Project** and import this repository.
2. Press **Deploy**. Later pushes to `main` deploy automatically.

## Built with

React, Vite, TypeScript, Three.js, React Three Fiber, drei, Tailwind CSS, Framer Motion and Zustand. Models, textures, music and sounds are all made in code. Typefaces: Jersey 10 and Pixelify Sans (SIL Open Font License).

Made by [Joshua](https://github.com/joshuaarao42-arch).
