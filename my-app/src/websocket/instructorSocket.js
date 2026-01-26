// This is a tiny wrapper for a WebSocket that subscribes to an instructor group.
// Server-side Channels must route to ws://<host>/ws/instructor/<username>/ or similar.
// Adjust the URL to match your Channels routing.
export default function createInstructorSocket(username, onMessage) {
  if (!username) {
    console.warn("Instructor username required for websocket");
    return null;
  }

  // Determine ws URL based on current location (supports http/https)
  const loc = window.location;
  const protocol = loc.protocol === "https:" ? "wss" : "ws";
  // Change path if your channels routing differs
  const url = `${protocol}://${loc.host}/ws/instructor/${encodeURIComponent(username)}/`;

  let ws;
  try {
    ws = new WebSocket(url);
  } catch (e) {
    console.warn("WebSocket connect failed:", e);
    return null;
  }

  ws.onopen = () => {
    console.log("Instructor WS open:", url);
  };
  ws.onmessage = (ev) => {
    try {
      const data = JSON.parse(ev.data);
      // expected shape: { type: "behavior_update", payload: {...} }
      if (onMessage) onMessage(data);
    } catch (e) {
      console.warn("WS message parse failed", e, ev.data);
    }
  };
  ws.onclose = () => {
    console.log("Instructor WS closed");
  };
  ws.onerror = (e) => {
    console.warn("WS error", e);
  };

  return ws;
}
