export interface LatLngAlt {
  lat: number;
  lng: number;
  /** Ground height in metres above sea level. */
  alt: number;
}

export interface Route {
  from: LatLngAlt;
  to: LatLngAlt;
  /** Places the balloon passes over on the way, in order. It does not land there. */
  via?: LatLngAlt[];
  /** Cruise height in metres above the ground. */
  cruise: number;
  /** Preset id, or undefined for a route the visitor drew. */
  presetId?: string;
  /** ISO country code; helps the radio search. */
  country?: string;
  /** City of the take-off of a drawn route. Only counted, never shown. */
  city?: string;
}

export interface Pose {
  lat: number;
  lng: number;
  /** Metres above sea level. */
  altitude: number;
  heading: number;
  /** 0 looks straight down, 90 looks at the horizon. */
  tilt: number;
  roll: number;
  fov: number;
}

export interface Station {
  id: string;
  name: string;
  url: string;
  place: string;
}

/** A named spot from the place search. */
export interface Place {
  label: string;
  /** City, region and country, for telling two results apart. */
  detail: string;
  lat: number;
  lng: number;
  country?: string;
  city?: string;
}
