import "dotenv/config";
import { createApp } from "./app";
import { config } from "./config";

createApp().listen(config.port, () => {
  console.log(`Event Ticket Booking API listening on http://localhost:${config.port}`);
});