import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import { type CreateMap, sketch } from "./adapter";

let configured = false;

/** One map element serves the whole visit, so each visit is one billed load. */
export const createGoogleMap =
  (key: string): CreateMap =>
  async (host, { onPick, onError, onReady }) => {
    if (!configured) {
      setOptions({ key, v: "weekly", language: "en" });
      configured = true;
    }
    // Google calls this global when it rejects the key.
    (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = onError;

    const { Map3DElement, Marker3DElement, Polyline3DElement } =
      await importLibrary("maps3d");

    const map = new Map3DElement({
      mode: "SATELLITE",
      defaultUIHidden: true,
      gestureHandling: "GREEDY",
      center: { lat: 48.8584, lng: 2.3105, altitude: 35 },
      range: 3500,
      tilt: 60,
    });
    map.style.width = "100%";
    map.style.height = "100%";

    const handleClick = (event: Event) => {
      const { position } = event as google.maps.maps3d.LocationClickEvent;
      // Stops the default pop-up when a business or landmark is tapped.
      event.preventDefault();
      if (position) onPick({ lat: position.lat, lng: position.lng, alt: position.altitude });
    };
    map.addEventListener("gmp-click", handleClick);
    map.addEventListener("gmp-error", onError);
    const handleSteady = (event: Event) => {
      if (!(event as google.maps.maps3d.SteadyChangeEvent).isSteady) return;
      map.removeEventListener("gmp-steadychange", handleSteady);
      onReady();
    };
    map.addEventListener("gmp-steadychange", handleSteady);
    // Never leave a visitor waiting if the map does not report back.
    const giveUpWaiting = window.setTimeout(onReady, 9000);
    host.append(map);

    let drawn: HTMLElement[] = [];
    let animating = false;

    return {
      setPose(pose) {
        if (animating) {
          // Otherwise the opening camera move keeps fighting the flight.
          map.stopCameraAnimation();
          map.range = 500;
          animating = false;
        }
        map.fov = pose.fov;
        map.heading = pose.heading;
        map.tilt = pose.tilt;
        map.roll = pose.roll;
        map.cameraPosition = { lat: pose.lat, lng: pose.lng, altitude: pose.altitude };
      },
      overview(center, range, tilt) {
        animating = true;
        map.fov = 35;
        map.roll = 0;
        void map.flyCameraTo({
          endCamera: {
            center: { lat: center.lat, lng: center.lng, altitude: center.alt },
            range,
            tilt,
            heading: 0,
          },
          durationMillis: 2200,
        });
      },
      drawRoute(draft, labels) {
        drawn.forEach((el) => el.remove());
        const { marks, line } = sketch(draft, labels);
        drawn = marks.map(
          ({ point, label }) =>
            new Marker3DElement({
              position: { lat: point.lat, lng: point.lng, altitude: 60 },
              altitudeMode: "RELATIVE_TO_GROUND",
              extruded: true,
              label,
            }),
        );
        if (line.length > 1) {
          drawn.push(
            new Polyline3DElement({
              path: line.map(({ lat, lng }) => ({ lat, lng, altitude: 60 })),
              altitudeMode: "RELATIVE_TO_GROUND",
              strokeColor: "#F2B132",
              strokeWidth: 8,
              drawsOccludedSegments: true,
            }),
          );
        }
        drawn.forEach((el) => map.append(el));
      },
      destroy() {
        map.removeEventListener("gmp-click", handleClick);
        map.removeEventListener("gmp-error", onError);
        map.removeEventListener("gmp-steadychange", handleSteady);
        window.clearTimeout(giveUpWaiting);
        map.remove();
      },
    };
  };
