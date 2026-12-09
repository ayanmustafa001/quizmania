import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchRoom } from '../lib/api';
import type { RoomSnapshot } from '../types';

export function useQuizRoom(roomCode: string, participantId?: string) {
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);

  const loadInitial = useCallback(async () => {
    if (!roomCode) return;
    try {
      setLoading(true);
      const snapshot = await fetchRoom(roomCode);
      setRoom(snapshot);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load room');
    } finally {
      setLoading(false);
    }
  }, [roomCode]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (!roomCode) return;
    let unmounted = false;
    let attempt = 0;

    function connect() {
      if (unmounted) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams({ code: roomCode });
      if (participantId) params.set('participantId', participantId);
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws?${params.toString()}`);
      wsRef.current = ws;

      ws.onopen = () => {
        attempt = 0;
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === 'room:state' && payload.room) {
            setRoom(payload.room as RoomSnapshot);
            setError(null);
            setLoading(false);
          }
        } catch {
          // Ignore malformed WS message
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        attempt += 1;
        const delay = Math.min(5000, 400 * Math.pow(1.6, attempt));
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };
    }

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [roomCode, participantId]);

  return { room, setRoom, loading, error, reload: loadInitial };
}
