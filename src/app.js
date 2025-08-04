import express from "express";
import dotenv from "dotenv";
import adminRoutes from "./routes/adminRoutes.js";
import usersRoutes from "./routes/usersRoutes.js";
dotenv.config({ path: "./.env" });

const app = express();

app.use(express.json());

app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/users", usersRoutes);


export default app;
