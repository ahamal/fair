# Fairweather

A match-3 puzzle game for the browser. Swap little weather sprites, set off winds, comets,
thunder and rainbows, and bring the colour back to six grey skies.

Play it at [fairweather.ashween.com](https://fairweather.ashween.com).

![Fairweather](game/preview.jpg)

- 60 levels in six places, and Daydream, a mode you cannot lose
- No purchases, adverts, lives or accounts
- Plain JavaScript: no build step and no dependencies. All art and sound is made by code

## Run it

Open `game/index.html` in a browser.

## What is here

| Folder | What it holds |
| --- | --- |
| `game/` | The whole game. `engine.js` has the rules, `stage.js` and `fx.js` the movement, `scenes.js` and `life.js` the backgrounds, `synth.js` and `audio.js` the sound |
| `tools/` | Tests, simulated players that balance the levels, and the source of the report |
| `Fairweather game design report.pdf` | The 30-page study the game was built from |

## Test it

The last two need Google Chrome.

```
node tools/check-rules.js      # the rules, and thousands of random games
node tools/check-sound.js      # tuning and volume
node tools/check-screen.js     # plays all 60 levels on the real screen
node tools/check-flashes.js    # no more than three flashes a second (our own test, not a certified one)
```

## Put it online

It runs on Cloudflare as static files.

```
npx wrangler deploy
```
