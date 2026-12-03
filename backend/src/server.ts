import "dotenv/config";
import { startNotificationJobs } from "./features/community/delivery.service.js";
import { app } from "./app.js";

const port = Number(process.env.PORT ?? 4000);

app.listen(port, "0.0.0.0", () => {
  console.log(`Fluora API listening on port ${port}`);
});

const stopNotificationJobs = startNotificationJobs();
process.once("exit", stopNotificationJobs);
