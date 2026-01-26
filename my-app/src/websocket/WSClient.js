// src/websocket/WSClient.js

export default class WSClient {
  constructor(url, onMessage, onOpen) {
    this.url = url;
    this.onMessage = onMessage;
    this.onOpen = onOpen;
    this.connect();
  }

  connect() {
    this.ws = new WebSocket(this.url);

    this.ws.onopen = () => {
      console.log("WebSocket connected:", this.url);
      if (this.onOpen) this.onOpen();
    };

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        this.onMessage(msg);
      } catch (err) {
        console.error("WS parse error:", err);
      }
    };

    this.ws.onclose = () => {
      console.log("WebSocket disconnected. Reconnecting in 2s...");
      setTimeout(() => this.connect(), 2000);
    };
  }
}
