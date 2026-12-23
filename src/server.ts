import app from "./app.ts";
import { connectToMongoDB } from "./config/db.ts";
import config from "./config/env.ts";

const startServer = async () => {
  try {
    await connectToMongoDB();

    app.listen(config.PORT, () => {
      console.log(`Pixel is running on ${config.PORT}`);
    });
  } catch (error) {
    console.log(error);
  }
};

startServer();