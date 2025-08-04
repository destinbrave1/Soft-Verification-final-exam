import connectToDb from "./config/config.js";
import app from "./app.js";
import dotenv from "dotenv";


dotenv.config({ path: "./.env" });

const PORT = process.env.PORT || 3000;
const startServer = async () => {
  try {
    await connectToDb();
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Error starting the server:", error.message);
    process.exit(1);
  }
};
startServer();
