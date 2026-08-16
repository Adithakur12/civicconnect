import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Robust GPS hook — high-accuracy watch, clear errors, cleanup, accuracy quality.
 */
export function useGeolocation({ enabled = true, watch = true } = {}) {
  const [state, setState] = useState({
    lat: null,
    lng: null,
    accuracy: null,
    altitude: null,
    heading: null,
    speed: null,
    timestamp: null,
    status: 'idle', // idle | locating | ready | denied | unavailable | error
    error: null,
    updatedAt: null,
  });
  const watchId = useRef(null);
  const mounted = useRef(true);

  const applyPosition = useCallback((pos) => {
    if (!mounted.current) return;
    setState({
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy: pos.coords.accuracy,
      altitude: pos.coords.altitude,
      heading: pos.coords.heading,
      speed: pos.coords.speed,
      timestamp: pos.timestamp,
      status: 'ready',
      error: null,
      updatedAt: Date.now(),
    });
  }, []);

  const applyError = useCallback((err) => {
    if (!mounted.current) return;
    let status = 'error';
    let message = err?.message || 'Location failed';
    if (err?.code === 1) {
      status = 'denied';
      message = 'Location permission denied — enable GPS in browser settings';
    } else if (err?.code === 2) {
      status = 'unavailable';
      message = 'Position unavailable — try outdoors or check device GPS';
    } else if (err?.code === 3) {
      status = 'error';
      message = 'GPS timed out — retrying with last known if any';
    }
    setState((s) => ({
      ...s,
      status: s.lat != null ? 'ready' : status,
      error: message,
      updatedAt: Date.now(),
    }));
  }, []);

  const clearWatch = useCallback(() => {
    if (watchId.current != null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
  }, []);

  const refresh = useCallback(() => {
    if (!navigator.geolocation) {
      setState((s) => ({
        ...s,
        status: 'unavailable',
        error: 'Geolocation not supported on this device/browser',
      }));
      return;
    }

    setState((s) => ({ ...s, status: s.lat != null ? 'ready' : 'locating', error: null }));

    navigator.geolocation.getCurrentPosition(applyPosition, applyError, {
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 0,
    });

    if (watch) {
      clearWatch();
      watchId.current = navigator.geolocation.watchPosition(applyPosition, applyError, {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 3000,
      });
    }
  }, [applyPosition, applyError, clearWatch, watch]);

  useEffect(() => {
    mounted.current = true;
    if (!enabled) {
      clearWatch();
      return undefined;
    }
    refresh();
    return () => {
      mounted.current = false;
      clearWatch();
    };
  }, [enabled, refresh, clearWatch]);

  const quality =
    state.accuracy == null
      ? 'unknown'
      : state.accuracy <= 25
        ? 'excellent'
        : state.accuracy <= 50
          ? 'good'
          : state.accuracy <= 100
            ? 'fair'
            : 'weak';

  const mapsUrl =
    state.lat != null
      ? `https://www.google.com/maps?q=${state.lat},${state.lng}`
      : null;

  const label =
    state.lat != null
      ? `${state.lat.toFixed(5)}, ${state.lng.toFixed(5)} ±${Math.round(state.accuracy || 0)}m`
      : null;

  return {
    ...state,
    quality,
    mapsUrl,
    label,
    refresh,
    isReady: state.status === 'ready' && state.lat != null,
  };
}

export function accuracyColor(quality) {
  if (quality === 'excellent') return 'text-leaf';
  if (quality === 'good') return 'text-moss';
  if (quality === 'fair') return 'text-amber-warn';
  return 'text-coral';
}
