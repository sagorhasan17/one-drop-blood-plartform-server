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
      try {
        const donorData = req.body;

        const {
          requesterName,
          requesterEmail,
          recipientName,
          bloodGroup,
          districtName,
          hospitalName,
          fullAddress,
          requiredDate,
          requiredTime,
        } = donorData;

        // Required Field Validation
        if (!requesterName?.trim()) {
          return res.status(400).json({
            success: false,
            message: "Requester name is required",
          });
        }

        if (!requesterEmail?.trim()) {
          return res.status(400).json({
            success: false,
            message: "Requester email is required",
          });
        }

        if (!recipientName?.trim()) {
          return res.status(400).json({
            success: false,
            message: "Recipient name is required",
          });
        }

        if (!bloodGroup?.trim()) {
          return res.status(400).json({
            success: false,
            message: "Blood group is required",
          });
        }

        if (!districtName?.trim()) {
          return res.status(400).json({
            success: false,
            message: "District is required",
          });
        }

        if (!hospitalName?.trim()) {
          return res.status(400).json({
            success: false,
            message: "Hospital name is required",
          });
        }

        if (!fullAddress?.trim()) {
          return res.status(400).json({
            success: false,
            message: "Full address is required",
          });
        }

        if (!requiredDate) {
          return res.status(400).json({
            success: false,
            message: "Required date is required",
          });
        }

        if (!requiredTime) {
          return res.status(400).json({
            success: false,
            message: "Required time is required",
          });
        }

        // Blood Group Validation
        const validBloodGroups = [
          "A+",
          "A-",
          "B+",
          "B-",
          "AB+",
          "AB-",
          "O+",
          "O-",
        ];

        if (!validBloodGroups.includes(bloodGroup)) {
          return res.status(400).json({
            success: false,
            message: "Invalid blood group",
          });
        }

        // Date Validation
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const requestedDate = new Date(requiredDate);

        if (requestedDate < today) {
          return res.status(400).json({
            success: false,
            message: "Past date is not allowed",
          });
        }

        // Create Document
        const bloodRequest = {
          ...donorData,
          status: "pending",
          createdAt: new Date().toISOString(),
        };

        const result = await requestedDonors.insertOne(bloodRequest);

        return res.status(201).json({
          success: true,
          insertedId: result.insertedId,
          message: "Blood request created successfully",
        });
      } catch (error) {
        console.error(error);
        return res.status(500).json({
          success: false,
          message: "Internal server error",
        });
      }
    });

    //get a all donors
    app.get("/api/get-donors", async (req, res) => {
      try {
        const result = await requestedDonors.find().toArray();
        return res.status(200).json({
          success: true,
          data: result,
        });
      } catch (error) {
        console.error(error);
        return res.status(500).json({
          success: false,
          message: "Internal server error",
        });
      }
    });

    // app.listen(PORT, () => {
    //   console.log(`🚀 Server running on port ${PORT}`);

    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("❌ MongoDB Connection Error");
    console.error(error);
  }
}

startServer();
