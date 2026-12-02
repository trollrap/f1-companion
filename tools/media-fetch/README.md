# Media fetch: driver photos and team logos

Finds a portrait for every driver and an official logo for every team on **Wikidata / Wikimedia Commons**, cuts the drivers out (transparent background, chest-up, 1:1 500x500) and fits logos into a transparent square. Every photo is checked: a face finder frames the head at the same size for everyone, and cars, groups, photos with two people and wrongly cut pictures are rejected (another photo of the same person is tried instead, preferring one from their racing years). Nothing is guessed from search results: a driver is accepted only when the Wikidata person has the **same birth date** as in the app's history data, and a team only when Wikidata has an official **logo file** for it (so no random photos or cars).

## Run it (on your PC, from the project folder)

```
npm run media:remote -- --limit 5     # small test first (about 5 drivers + 5 teams), the first install downloads ~300 MB
npm run media:remote                  # then everything that has no picture yet (long; it can be stopped with Ctrl+C and resumed)
```
Open `tools/media-fetch/out/review.html`. Orange cards need a closer look. To reject a picture, add its id to `tools/media-fetch/reject.txt` (one per line) or delete its png from `out/drivers` / `out/logos`.

```
npm run media:publish                 # copies the approved pictures to remote-media/ and writes remote-media/index.json
git add -A
git commit -m "media"
git push
```
The app reads `remote-media/index.json` from GitHub (raw.githubusercontent.com, main branch) and downloads each picture the first time it is shown; no APK build and no `eas update` needed for new pictures (only for this app version itself).

Options: `--drivers`, `--logos`, `--since 1990`, `--only max_verstappen,ferrari`, `--all-drivers` (also drivers that already have a photo in assets/drivers, normally skipped), `--redo`.
`npm run media:publish -- --replace-logos` makes the published logos replace logos you already have in `assets/logos` (otherwise your own files win).

## Notes
- Drivers with no free photo on Wikidata stay without one (the app keeps its number/initials design). They are listed under "Not found" in the review page.
- Old photos are often black and white or low resolution; cut-outs of them can be rough, which is what the review is for.
- Licences differ per file (see `remote-media/CREDITS.json`). Fine for a private app; check before publishing anywhere public.
- `node selftest.js` checks the picture logic offline.

## Pictures it could not find (add them yourself)
After every run the tool writes `tools/media-fetch/out/missing.md` and `missing.csv`: every driver and team without a picture, newest drivers first, with the exact file name to use and a Commons search link.
To add one: save any photo (the background is cut out for you) as `tools/media-fetch/manual/drivers/<id>.png` (logos: `manual/logos/<id>.png`), then run `npm run media:remote` and `npm run media:publish` again. Your own files always win over downloaded ones. A finished transparent square picture can be named `<id>.keep.png` to be used untouched.
The phone can also share a list: Settings > About and data > Missing pictures (only what that phone has looked at so far).

## Face finder
`facenet.js` + `vendor/face-rfb-320.onnx` (Ultra-Light-Fast-Generic-Face-Detector, MIT) runs on the same onnx runtime as the cut-out engine; `vendor/pico.js` + `vendor/facefinder` (pico, MIT) is the simple fallback. Both work offline.

## After a tool update
When the picture rules change (`RULES` in fetch.js) the first run redoes every picture once. Publishing then also takes down pictures that are now rejected or unusable.

## More places to look (1.77.1)
For every driver the tool tries, in this order, until it has a photo with one clear face: the Wikidata picture, the person's Commons category, the images of their Wikipedia article, a Commons name search, **Openverse** (openly licensed photos from Flickr and others), and optionally **Google**. Everything that is not the Wikidata picture is marked orange ("found by ..., check it is the right person") because it is matched by name only.
Google: its image search API (Custom Search JSON API) is closed to new users and ends on 1 January 2027, so it cannot be set up on a new account. Scraping Google pages is blocked and against their rules, so the tool does not do that. If you already have an old key the tool still uses it (`GOOGLE_API_KEY` and `GOOGLE_CX`), otherwise ignore it: Wikipedia, Commons and Openverse need nothing from you.

## Brave image search (optional, for the drivers nothing else finds)
Brave gives $5 of free search credit every month, about 1000 searches. The tool uses one search per missing driver and stops at 950 a month. A credit card is needed to sign up, but you are only charged if you buy credit yourself.
1. Go to https://api-dashboard.search.brave.com/register and create an account (email + password, confirm the email).
2. Add a card when it asks (anti-abuse check). In the dashboard choose the **Search** plan (the $5 free monthly credit is included).
3. Open "API Keys", create a key and copy it (a long text).
4. In `tools/media-fetch/` create a plain text file named `brave-key.txt` (not .txt.txt) and paste the key in it, nothing else. This file is ignored by git so the key never goes to GitHub.
5. Run `npm run media:remote`. Drivers that nothing else found now get a Brave search; the pictures it finds are orange in the review page ("found by Brave image search, check it is the right person").
Pictures from a web search belong to whoever took them: fine for a private app, check before sharing it publicly.

## Adding a missing picture by hand (easy steps)
1. Open `tools/media-fetch/out/missing.md`. Each entry shows a name, an id and a file path.
2. Click the "look on Commons" link, or search the name on Google Images yourself. Pick a photo where the face is clear and nobody else is in it.
3. Save it (any size, jpg or png) and rename it to the id from the list, for example `farina.png`. Put it in `tools/media-fetch/manual/drivers/`. Team logos go in `manual/logos/`.
4. Run `npm run media:remote` (it cuts out the background and frames it) and look at `out/review.html`.
5. Run `npm run media:publish`, then `git add -A`, `git commit -m "media"`, `git push`.

## Head crops
Next to each `out/drivers/<id>.png` the tool makes `out/faces/<id>.png` (192x192, head only). `npm run media:publish` uploads both. Small boxes in the app show the head crop as it is; big places show the full picture as it is.

## Speed
The tool now looks up 4 drivers at once and does the newest drivers first, so you can stop it (Ctrl+C) whenever the ones you care about are done and run it again later to continue. `npm run media:quick` only does drivers who raced since 2010 (a few dozen minutes at most). Options: `--jobs 6` (more at once, default 4), `--workers 2` (cut-out engines, default depends on your CPU).

## MotoGP riders
The tool now also looks up every MotoGP/500cc rider since 1949 (list read from the MotoGP timing service, saved under id `moto-<name>`). `--f1-only` skips them, `--moto-only` does only them. Missing riders appear in out/missing.md as `(MotoGP)`; put your own photo at `manual/drivers/moto-<name>.png` (name without accents, lower case, words joined with -, e.g. moto-marc-marquez.png).
