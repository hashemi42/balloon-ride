import type { LatLngAlt, Route } from "./types";

export interface Preset extends Route {
  presetId: string;
  city: string;
  path: string;
}

/**
 * Every flight takes off and lands on open ground: a lawn or a paved square.
 * `via` lists landmarks the balloon passes over without landing.
 * Positions and ground heights were read from the 3D map itself.
 */
export const PRESETS: Preset[] = [
  {
    presetId: "paris",
    country: "FR",
    city: "Paris",
    path: "Notre-Dame, Louvre, Eiffel Tower",
    from: { lat: 48.84615, lng: 2.33716, alt: 46 },
    // A tour, not a straight line. The last leg comes up the Champ de Mars,
    // so the Eiffel Tower fills the view on the way down.
    via: [
      { lat: 48.853, lng: 2.3499, alt: 35 }, // Notre-Dame
      { lat: 48.8606, lng: 2.3376, alt: 35 }, // the Louvre
      { lat: 48.8656, lng: 2.3212, alt: 35 }, // Place de la Concorde
      { lat: 48.8639, lng: 2.3136, alt: 33 }, // Pont Alexandre III
      { lat: 48.855, lng: 2.3125, alt: 36 }, // Les Invalides
      { lat: 48.853, lng: 2.303, alt: 36 }, // École Militaire
    ],
    to: { lat: 48.85526, lng: 2.2992, alt: 34 },
    cruise: 320,
  },
  {
    presetId: "rome",
    country: "IT",
    city: "Rome",
    path: "Colosseum, Pantheon, St Peter's",
    from: { lat: 41.8861, lng: 12.4853, alt: 18 },
    // From the Circus Maximus field across the old city. The last leg runs up
    // Via della Conciliazione, so the dome of St Peter's is straight ahead.
    via: [
      { lat: 41.8902, lng: 12.4922, alt: 25 }, // Colosseum
      { lat: 41.8946, lng: 12.4831, alt: 25 }, // Altare della Patria
      { lat: 41.8986, lng: 12.4769, alt: 20 }, // Pantheon
      { lat: 41.9031, lng: 12.4663, alt: 15 }, // Castel Sant'Angelo
    ],
    to: { lat: 41.9022, lng: 12.4578, alt: 19 },
    cruise: 300,
  },
  {
    presetId: "newyork",
    country: "US",
    city: "New York",
    path: "Empire State, Rockefeller, Central Park",
    from: { lat: 40.75377, lng: -73.98358, alt: 22 },
    // A loop round Midtown before heading up to the park. The cruise height
    // is above every roof on the way.
    via: [
      { lat: 40.7484, lng: -73.9857, alt: 15 }, // Empire State Building
      { lat: 40.7516, lng: -73.9755, alt: 15 }, // Chrysler Building
      { lat: 40.7587, lng: -73.9787, alt: 20 }, // Rockefeller Center
      { lat: 40.7681, lng: -73.9819, alt: 25 }, // Columbus Circle
    ],
    to: { lat: 40.7812, lng: -73.9666, alt: 33 },
    cruise: 620,
  },
  {
    presetId: "london",
    country: "GB",
    city: "London",
    path: "Big Ben, St Paul's, Tower Bridge",
    from: { lat: 51.50406, lng: -0.14117, alt: 7 },
    // From Green Park along the Thames. The last leg follows the river east,
    // so Tower Bridge is ahead on the way down, with the Tower of London on
    // the left. The cruise height clears the City's towers and the Shard.
    via: [
      { lat: 51.5007, lng: -0.1246, alt: 5 }, // Big Ben
      { lat: 51.5033, lng: -0.1196, alt: 5 }, // London Eye
      { lat: 51.5138, lng: -0.0984, alt: 15 }, // St Paul's Cathedral
      { lat: 51.5079, lng: -0.0877, alt: 5 }, // London Bridge
    ],
    to: { lat: 51.50469, lng: -0.07777, alt: 5 },
    cruise: 380,
  },
  {
    presetId: "barcelona",
    country: "ES",
    city: "Barcelona",
    path: "Sagrada Família, La Rambla, the beach",
    from: { lat: 41.38924, lng: 2.18642, alt: 7 },
    // Up to the Sagrada Família, back down through the Eixample and along
    // La Rambla, then out over the port to land on the sand.
    via: [
      { lat: 41.391, lng: 2.1806, alt: 10 }, // Arc de Triomf
      { lat: 41.4036, lng: 2.1744, alt: 40 }, // Sagrada Família
      { lat: 41.3953, lng: 2.1619, alt: 45 }, // Casa Milà
      { lat: 41.387, lng: 2.17, alt: 15 }, // Plaça de Catalunya
      { lat: 41.3758, lng: 2.1778, alt: 3 }, // Columbus Monument
    ],
    to: { lat: 41.37819, lng: 2.19223, alt: 4 },
    cruise: 320,
  },
  {
    presetId: "sydney",
    country: "AU",
    city: "Sydney",
    path: "Opera House, Harbour Bridge",
    from: { lat: -33.87258, lng: 151.21231, alt: 27 },
    // From Hyde Park over the gardens, so the Opera House and the bridge come
    // into view together, then across to the Barangaroo headland.
    via: [
      { lat: -33.8597, lng: 151.2225, alt: 5 }, // Mrs Macquarie's Point
      { lat: -33.8568, lng: 151.2153, alt: 5 }, // Opera House
      { lat: -33.8523, lng: 151.2107, alt: 0 }, // Harbour Bridge
    ],
    to: { lat: -33.856, lng: 151.20142, alt: 7 },
    cruise: 350,
  },
];

export interface City extends LatLngAlt {
  id: string;
  name: string;
  country: string;
}

/**
 * Jump points for drawing a route; the visitor can also move the map freely.
 * Only cities where Google has 3D buildings, each checked on the real map.
 */
export const CITIES: City[] = [
  { id: "paris", name: "Paris", lat: 48.8606, lng: 2.3376, alt: 35, country: "FR" },
  { id: "london", name: "London", lat: 51.5055, lng: -0.1, alt: 10, country: "GB" },
  { id: "rome", name: "Rome", lat: 41.8955, lng: 12.4823, alt: 25, country: "IT" },
  { id: "barcelona", name: "Barcelona", lat: 41.3947, lng: 2.1686, alt: 25, country: "ES" },
  { id: "lisbon", name: "Lisbon", lat: 38.708, lng: -9.1366, alt: 5, country: "PT" },
  { id: "prague", name: "Prague", lat: 50.087, lng: 14.4208, alt: 195, country: "CZ" },
  { id: "newyork", name: "New York", lat: 40.7484, lng: -73.9857, alt: 15, country: "US" },
  { id: "sanfrancisco", name: "San Francisco", lat: 37.7955, lng: -122.4058, alt: 20, country: "US" },
  { id: "tokyo", name: "Tokyo", lat: 35.6764, lng: 139.7499, alt: 20, country: "JP" },
  { id: "sydney", name: "Sydney", lat: -33.8568, lng: 151.2153, alt: 5, country: "AU" },
];
