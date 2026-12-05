# 🎁 Secret Santa

A festive gift-exchange reveal. Visitors step into a cozy 3D living room: a lit Christmas tree with wrapped presents tucked under its branches, a stone fireplace with a crackling fire and stockings, and Darby the basset hound curled up in her plush bed by the hearth, watching you with her droopy eyes as you walk around the tree. Spin all the way around to see the reading chair, the sofa and cocoa, the paintings, the grandfather clock, the bookshelf, and snow falling outside the windows. They tap their name, tap a present, and it lifts up, shakes, and bursts open with tearing paper and sparkles to show who they're shopping for. A music-box medley of carols plays in the background.

The room is built in code with [three.js](https://threejs.org), with no image or model files. Drag sideways to spin a full 360° around the tree. Phones that can't do 3D automatically get the simpler flat tree (add `?flat` to the link to see it).

**People:** Joe & Jen · Parker & Abby · Taylor · Randy & Sylvia · Tina & Jim
**Rules:** nobody gets themselves or their partner. Spending limit **$50**.

Same stack as the apple tasting contest: Node + Express + WebSockets, plain HTML/CSS/JS, state saved to a JSON file.

## How it works

1. Open the link and tap your name. (No PIN — honor system.)
2. Tap any present under the tree. It shakes, the lid pops off, and the name appears.
3. That name is taken and can't come up again, and you can't draw twice.
4. Your result shows again only on the phone you drew with. On any other device it just says "Already opened". The page shows how many people have picked (e.g. "4 of 9 have picked").

**No one ever gets stuck.** The present doesn't hold a fixed name. When you open it, the server picks a random name you're allowed to get, but only one that still leaves a valid name for everybody who hasn't drawn yet. A plain "pull from the hat" draw with these couples would leave the last person stuck about 1 time in 6; this never does. `test/permutations.js` checks every one of the 3.8 million possible draw situations for this group.

## Organizer (you)

The organizer password is **`mistletoe`** (not case-sensitive). Change it with the `ADMIN_SECRET` environment variable.

- **On the tree page:** tap 🔑 and enter the password. Your phone stays in organizer mode and can act as anyone: tap a name to open a present for someone who can't, or to see anyone's result even if they drew on another phone.
- **Admin page (`/admin`):** shows who has whom. **Undo** lets one person pick again, and **Reset ALL draws** clears everything and puts fresh presents under the tree. Use it after a mock draft, before the real one.
- **Participants (bottom of `/admin`):** tap ✕ to remove someone, or type a name and choose "Single" or "Partner of …" to add someone. Partners (anyone in the same household) never draw each other. **Changing the list resets all draws** (you're warned first). A list where a fair draw is impossible, such as one couple plus a single person, is refused, and nothing changes.

## Sound

The tearing-paper sound, the box rattle, and the ta-da are synthesized in the browser too. The 🔊/🔇 button controls all sound.

## Music

A medley of public-domain carols (Jingle Bells, Deck the Halls, We Wish You a Merry Christmas), synthesized in the browser, so there are no audio files. Phones only allow sound after a tap, so it starts on the first tap anywhere. 🔊/🔇 toggles it, and the choice is remembered. On iPhone, the ring/silent switch must be on ring to hear it.

## Run locally

```bash
npm install
npm start          # http://localhost:3000
npm test           # end-to-end + quick permutation check
npm run test:full  # includes the exhaustive check (~40s)
```

## Deploy on Railway

1. New Project → Deploy from GitHub repo → pick this repo. `railway.json` sets the start command and health check.
2. Service **Settings → Networking → Generate Domain** for the public link to share.
3. **Important (so draws survive redeploys/restarts):** add a **Volume** mounted at `/data` and set the variable `STATE_FILE=/data/state.json`.
4. Optional variables: `ADMIN_SECRET` (organizer password), `BUDGET` (default `$50`), `YEAR` (defaults to the current year).

Anyone with the link can open the site, so share it only with the group.

## Changing the people

Use the Participants section on the admin page; the list is saved with the draws. `HOUSEHOLDS` in `lib/draw.js` is only the starting list for a brand-new install.

| Env var        | Default            | Purpose                         |
|----------------|--------------------|---------------------------------|
| `PORT`         | `3000`             | HTTP/WebSocket port             |
| `STATE_FILE`   | `./state.json`     | Where draws are saved           |
| `ADMIN_SECRET` | `mistletoe`        | Organizer password              |
| `BUDGET`       | `$50`              | Shown after the reveal          |
| `YEAR`         | current year       | Shown in the title              |
