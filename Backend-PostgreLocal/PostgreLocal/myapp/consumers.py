import json
import asyncio
from channels.generic.websocket import AsyncWebsocketConsumer


class InstructorConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        """
        WebSocket connect handler
        This version is hardened to NEVER crash before accept()
        """

        try:
            # --- DEBUG: confirm connect is reached ---
            print("🟢 WS CONNECT: raw path =", self.scope.get("path"))

            # --- Extract username safely ---
            self.username = (
                self.scope.get("url_route", {})
                .get("kwargs", {})
                .get("username")
            )

            if not self.username:
                print("❌ WS CONNECT FAILED: username missing")
                await self.close()
                return

            self.group_name = f"instructor_{self.username}"
            print(f"🟢 WS CONNECT attempt for instructor: {self.username}")

            # --- Accept FIRST (critical for stability) ---
            await self.accept()
            print("✅ WS ACCEPTED")

            # --- Add to group (only if channel layer exists) ---
            if self.channel_layer is not None:
                await self.channel_layer.group_add(
                    self.group_name,
                    self.channel_name
                )
                print(f"👥 Added to group: {self.group_name}")
            else:
                print("⚠️ channel_layer is None (check CHANNEL_LAYERS)")

            # --- Start heartbeat safely ---
            self.heartbeat_task = asyncio.create_task(self.send_heartbeat())

            print(f"✅ WS CONNECTED: {self.group_name}")

        except Exception as e:
            # --- Catch ALL crashes so Daphne does not silently close ---
            print("🔥 WS CONNECT EXCEPTION:", repr(e))
            await self.close()

    async def disconnect(self, close_code):
        print(f"🔴 WS DISCONNECT ({close_code})")

        # Stop heartbeat
        if hasattr(self, "heartbeat_task"):
            self.heartbeat_task.cancel()

        # Remove from group safely
        if hasattr(self, "group_name") and self.channel_layer is not None:
            await self.channel_layer.group_discard(
                self.group_name,
                self.channel_name
            )
            print(f"👋 Removed from group: {self.group_name}")

    async def send_heartbeat(self):
        try:
            while True:
                await asyncio.sleep(15)
                await self.send(text_data=json.dumps({
                    "type": "ping"
                }))
                print("💓 WS heartbeat sent")
        except asyncio.CancelledError:
            print("💔 WS heartbeat cancelled")
        except Exception as e:
            print("🔥 WS heartbeat error:", repr(e))

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
            if data.get("type") == "pong":
                print("💚 WS pong received")
        except Exception as e:
            print("🔥 WS receive error:", repr(e))

    async def behavior_update(self, event):
        try:
            print("📡 WS behavior_update:", event)
            await self.send(text_data=json.dumps(event.get("payload", {})))
        except Exception as e:
            print("🔥 WS behavior_update error:", repr(e))
