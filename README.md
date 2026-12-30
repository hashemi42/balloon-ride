# Balloon Ride

Float over a real city in a hot-air balloon, seen from inside the basket.

**Try it: [balloonride.app](https://balloonride.app)** (free, no signup)

![Coming down over the Champ de Mars with the Eiffel Tower ahead](docs/paris.jpg)

- **Six tours** past the sights of Paris, Rome, New York, London, Barcelona and Sydney. Each takes off from a park and lands on open ground, with the landmark saved for the final approach.
- **Your own route**: search a place, tap a take-off and a landing, add up to five stops, or fly a round trip.
- **Local radio** from the country you are flying over, fading in as you climb.
- **A burner and a vent** to climb and descend, a speed control, and a look-around by dragging.
- **A link for every flight**, so you can send one to someone with a short message.

It runs on Google's photorealistic 3D map. Without a Google key it falls back to a made-up town, so you can run and change everything first.

![The welcome screen with the list of tours](docs/welcome.jpg)

Built with Next.js, TypeScript, Tailwind and Zustand.

## Run it

You need Node.js 22 or later.

```bash
npm install
npm run dev
```

Then open `http://localhost:3000`. Without a Google key you see a made-up town, so you can try every control first.

## Use the real Google map

1. Create a project in Google Cloud, connect billing, and turn on **Maps JavaScript API**.
2. Create an API key. Under Application restrictions choose **Websites** and add `http://localhost:3000/*` and your own domain. Under API restrictions allow only Maps JavaScript API.
3. Copy `.env.example` to `.env.local` and put the key in it.
4. Run `npm run dev` again.

**Before you publish:** lower the usage limits on the API's Quotas page, and create a budget alert in Billing. A budget alert only warns you; it does not stop the spending.

## Keyboard shortcuts

| Key | Action |
|---|---|
| Space | Pause or resume |
| B (hold) | Burner: climb |
| V (hold) | Vent: descend |
| Arrow keys, or drag the view | Look around |
| R, or double-click | Look ahead |
| H | View only |

## Structure

| Path | Purpose |
|---|---|
| `src/lib/flight.ts` | Flight engine: speed, climb, landing, burner, sway |
| `src/lib/presets.ts` | Ready-made flights and the city list. `via` lists the places a flight passes over |
| `src/lib/path.ts` | The smooth line through take-off, stops and landing |
| `src/lib/strings.ts` | All interface text |
| `src/lib/map/` | Maps: `google.ts` (real), `demo.ts` (made up), `adapter.ts` (shared interface) |
| `src/lib/share.ts` | Builds and reads share links |
| `src/lib/store.ts` | App state |
| `src/components/FlightDeck.tsx` | Control panel |
| `src/components/Hero.tsx` | Looping film on the first screen |
| `public/hero.mp4`, `public/hero.jpg` | The film (about 230 KB) and its still |
| `src/components/Basket.tsx` | Burner, ropes and looking around |
| `src/components/Planner.tsx` | Choosing your own route: search, take-off, landing, up to 5 stops, round trips |
| `src/app/api/radio` | Finds local radio stations |
| `src/app/api/places` | Place search and place names |
| `src/app/api/track` | Counts test events in the server log |

## The first-screen film

The film is a 4-second clip played forward and then backward, so it loops with no jump. To make it again from a new clip:

```bash
ffmpeg -i clip.mp4 -filter_complex "[0:v]split[a][b];[b]reverse,trim=start_frame=1:end_frame=95,setpts=PTS-STARTPTS[r];[a][r]concat=n=2:v=1[v]" -map "[v]" -an -c:v libx264 -preset veryslow -crf 32 -pix_fmt yuv420p -movflags +faststart public/hero.mp4
ffmpeg -i public/hero.mp4 -frames:v 1 -vf scale=960:-2 -q:v 7 public/hero.jpg
```

`end_frame` is the clip's frame count minus one. The map loads only after the visitor picks a flight or opens the route planner.

## Test numbers

Each event is one line in the server log, such as `balloon:flight_start`. Messages and routes are never logged.

Events: `flight_start`, `flight_complete`, `route_drawn`, `link_copied`, `link_opened`, `gift_click`

On the live site (`balloonride.app`) the same events also go to [Umami](https://cloud.umami.is), with page views. Umami uses no cookies. A flight event carries the tour's id (`paris`, `rome`, `newyork`, `london`, `barcelona`, `sydney` or `custom`) and the take-off country. A route the visitor drew also carries the take-off city, its length to the nearest kilometre and its number of stops. Coordinates, messages and the part of a link after `#` are never sent. The website id is in `src/app/layout.tsx`.

## Limits of this version

- Ground height comes only from the start and end points. If there is a mountain between them, fly higher.
- Your own routes can be 0.5 to 50 km long, measured along the stops.
- A ready-made tour starts at the slowest speed that lands within about four and a half minutes (60 to 120 km/h); a drawn route starts at 30 km/h. The visitor can change either.
- Google's logo and credits at the bottom of the map must stay visible. The layout leaves room for them.
- Place search uses the public Photon service (OpenStreetMap data). It is free but asks for fair use, and what a visitor types or taps is sent to it through your server. Move to a paid geocoder or your own Photon before real traffic.
- Radio Browser is only a directory of stations. Check broadcast rights before you charge for the product.

## Publish

Push the project to GitHub, import it in Vercel, and add `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` under Environment Variables.

```bash
npm test
npm run lint
npm run build
```

## Licence and credits

The code is under the [MIT licence](LICENSE).

- Map imagery: Google Maps Platform. You need your own key, and Google's terms apply to what you build with it.
- Radio: stations found through [Radio Browser](https://www.radio-browser.info); each stream belongs to its broadcaster.
- Place search: [Photon](https://photon.komoot.io) on OpenStreetMap data.
- Fonts: Fraunces and DM Sans, under the SIL Open Font Licence (see `src/app/fonts`).
