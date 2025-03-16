
import express from 'express';
import mongoose from 'mongoose';

import usersRoutes from "./routes/usersRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";

import cors from "cors";
import dotenv from "dotenv";


dotenv.config();

const app = express()

app.use(express.json());

app.use(cors());


//route middleware

app.use('/api/v1/users/accounts', usersRoutes);
app.use('/api/v1/admin/accounts',adminRoutes);

const PORT = process.env.PORT || 3000;

//connect to db
if (process.env.NODE_ENV !== "test") {
    mongoose.connect(process.env.MONGO_DB_URI, {})
        .then(() => {
            console.log("Connected to MongoDB");
            app.listen(PORT, () => {
                console.log(`Server is running on port ${PORT}`);
            });
        })
        .catch((error) => { 
            console.error("Error connecting to MongoDB:", error);
        });
}


