import cors from "cors";
import dns from "dns";
import dotenv from "dotenv";
import express from "express";
import { MongoClient, ServerApiVersion } from "mongodb";

dotenv.config();
dns.setServers(["8.8.8.8", "8.8.4.4"]);
const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS for all routes
app.use(
  cors({
    origin: "*",
  }),
);

// Middleware to parse JSON bodies
app.use(express.json());

// get request to root route
app.get("/", (req, res) => {
  res.send("Hello, World!");
});

// ======================
// MongoDB Connection
// ======================
const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("❌ MONGODB_URI is missing in .env file");
  process.exit(1);
}
console.log("Mongo URI Found:", uri.substring(0, 20) + "...");
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function startServer() {
  try {
    await client.connect();
    await client.db("admin").command({ ping: 1 });
    console.log("✅ MongoDB Connected Successfully");
    const db = client.db("oneDropBloodDatabase");
    const requestedDonors = db.collection("requestedDonors");

    app.get("/donors", async (req, res) => {
      const result = await requestedDonors.find().toArray();
      res.send(result);
    });

    //create a new donor
    app.post("/api/create-donor", async (req, res) => {
      const donorData = req.body;
      const result = await requestedDonors.insertOne(donorData);
      res.send(result);
    });

    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("❌ MongoDB Connection Error");
    console.error(error);
  }
}

startServer();
