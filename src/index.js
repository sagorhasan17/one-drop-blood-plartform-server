import cors from "cors";
import dns from "dns";
import dotenv from "dotenv";
import express from "express";
import { MongoClient, ObjectId, ServerApiVersion } from "mongodb";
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

    // client
    //   .connect(() => {
    //     console.log("✅ MongoDB Connected Successfully");
    //   })
    //   .catch((error) => {
    //     console.error("❌ MongoDB Connection Error");
    //     console.error(error);
    //   });
    console.log("✅ MongoDB Connected Successfully");
    const db = client.db("oneDropBloodDatabase");
    const requestedDonors = db.collection("requestedDonors");
    const usersCollection = db.collection("user");
    const fundingCollection = db.collection("funding");
    const sessionsCollection = db.collection("session");

    // Middleware to verify token
    const verifyToken = async (req, res, next) => {
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        return res.status(401).json({
          success: false,
          message: "Unauthorized",
        });
      }
      const token = authHeader.split(" ")[1];
      if (!token) {
        return res.status(401).json({
          success: false,
          message: "Unauthorized",
        });
      }
      const query = { token: token };
      const session = await sessionsCollection.findOne(query);
      if (!session) {
        return res.status(401).json({
          success: false,
          message: "Unauthorized",
        });
      }
      const userId = session?.userId;
      const userQuery = { _id: userId };
      const user = await usersCollection.findOne(userQuery);
      if (!user) {
        return res.status(401).json({
          success: false,
          message: "Unauthorized",
        });
      }
      req.user = user;
      next();
    };
    // Middleware to verify donor token
    const verifyDonorToken = async (req, res, next) => {
      if (req.user.role !== "donor") {
        return res.status(401).json({
          success: false,
          message: "Unauthorized",
        });
      }

      next();
    };
    // Middleware to verify volunteer token
    const verifyVolunteerToken = async (req, res, next) => {
      if (req.user.role !== "volunteer") {
        return res.status(401).json({
          success: false,
          message: "Unauthorized",
        });
      }

      next();
    };
    // Middleware to verify admin token
    const verifyAdminToken = async (req, res, next) => {
      if (req.user.role !== "admin") {
        return res.status(401).json({
          success: false,
          message: "Unauthorized",
        });
      }

      next();
    };
    // Middleware to verify admin or volunteer token
    const verifyVolunteerOrAdminToken = (req, res, next) => {
      const allowedRoles = ["admin", "volunteer"];

      if (!allowedRoles.includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          message: "Forbidden: Access denied",
        });
      }

      next();
    };

    //get all users
    app.get("/api/get-users", verifyToken, async (req, res) => {
      try {
        const result = await usersCollection.find().toArray();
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

    // stats api
    app.get("/api/stats", async (req, res) => {
      try {
        const totalUsers = await usersCollection.countDocuments();
        const totalDonorRequests = await requestedDonors.countDocuments();

        res.status(200).json({
          success: true,
          data: {
            totalUsers,
            totalDonorRequests,
          },
        });
      } catch (error) {
        console.error("Stats API Error:", error);

        res.status(500).json({
          success: false,
          message: "Internal server error",
        });
      }
    });

    // update user
    app.patch("/users/:id/role", async (req, res) => {
      const { id } = req.params;
      const { role } = req.body;

      const result = await usersCollection.updateOne(
        { _id: new ObjectId(id) },
        {
          $set: {
            role,
          },
        },
      );

      res.send(result);
    });

    //get all donors
    app.get("/donors", async (req, res) => {
      const result = await requestedDonors.find().toArray();
      res.send(result);
    });

    //create a new donor
    app.post("/api/create-donor", verifyToken, async (req, res) => {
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

    // save funding
    app.post("/api/save-funding", async (req, res) => {
      try {
        const {
          checkoutStatus,
          paymentStatus,
          stripeSessionId,
          paymentIntentId,
          amount,
          currency,
          customerEmail,
        } = req.body;

        // Required validation
        if (
          !checkoutStatus ||
          !paymentStatus ||
          !stripeSessionId ||
          !paymentIntentId ||
          amount === undefined ||
          !currency ||
          !customerEmail
        ) {
          return res.status(400).json({
            success: false,
            message: "All required fields are required.",
          });
        }

        // Payment validation
        if (paymentStatus !== "paid") {
          return res.status(400).json({
            success: false,
            message: "Payment is not completed.",
          });
        }

        // Amount validation
        if (typeof amount !== "number" || amount <= 0) {
          return res.status(400).json({
            success: false,
            message: "Invalid payment amount.",
          });
        }
        // Duplicate payment check
        const alreadyExists = await fundingCollection.findOne({
          paymentIntentId,
        });

        if (alreadyExists) {
          return res.status(409).json({
            success: false,
            message: "This payment has already been saved.",
          });
        }

        // Funding document
        const funding = {
          checkoutStatus,
          paymentStatus,
          stripeSessionId,
          paymentIntentId,
          amount,
          currency: currency.toUpperCase(),
          customerEmail,

          createdAt: new Date(),
          updatedAt: new Date(),
        };

        const result = await fundingCollection.insertOne(funding);

        return res.status(201).json({
          success: true,
          message: "Funding saved successfully.",
          insertedId: result.insertedId,
        });
      } catch (error) {
        console.error("Save Funding Error:", error);

        return res.status(500).json({
          success: false,
          message: "Internal server error.",
          error: error.message,
        });
      }
    });

    //get all funding
    app.get("/api/get-funding", async (req, res) => {
      try {
        const result = await fundingCollection.find().toArray();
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

    //get a all donors
    app.get("/api/get-donors-requests", verifyToken, async (req, res) => {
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
    //get a all donors
    app.get("/api/get-donors-requests-no-token", async (req, res) => {
      try {
        const result = await requestedDonors
          .find({ status: { $ne: "done" } }) // exclude "done"
          .toArray();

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

    //get filter donors request
    app.get("/api/get-filter-donors-requests", async (req, res) => {
      try {
        const { status } = req.query;
        const query = {};
        if (status) {
          query.status = status;
        }
        if (req.query.page) {
          const page = parseInt(req.query.page);
          const perPage = req.query.perPage || 10;
          const skipItems = (page - 1) * perPage;

          const cursor = requestedDonors
            .find(query)
            .skip(skipItems)
            .limit(perPage);

          const result = await cursor.toArray();
          return res.status(200).json({
            success: true,
            data: result,
          });
        }
        const result = await requestedDonors.find(query).toArray();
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

    //get donors request by id
    app.get("/api/get-donors/:id", verifyToken, async (req, res) => {
      try {
        const { id } = req.params;
        if (!ObjectId.isValid(id)) {
          return res.status(400).json({
            success: false,
            message: "Invalid donor ID",
          });
        }
        const result = await requestedDonors.findOne({ _id: new ObjectId(id) });
        if (!result) {
          return res.status(404).json({
            success: false,
            message: "Donor not found",
          });
        }
        res.status(200).json({
          success: true,
          data: result,
        });
      } catch (error) {
        console.error(error);
        res.status(500).json({
          success: false,
          message: "Internal server error",
        });
      }
    });

    // Donate Request Accept
    app.patch("/api/donate-request/:id", async (req, res) => {
      try {
        const { id } = req.params;
        const { donorId, donorName, donorEmail } = req.body;

        // Validate Request ID
        if (!ObjectId.isValid(id)) {
          return res.status(400).json({
            success: false,
            message: "Invalid request ID",
          });
        }

        // Validate Donor Data
        if (!donorId || !donorName || !donorEmail) {
          return res.status(400).json({
            success: false,
            message: "Donor information is required",
          });
        }

        // Find Donation Request
        const existingRequest = await requestedDonors.findOne({
          _id: new ObjectId(id),
        });

        if (!existingRequest) {
          return res.status(404).json({
            success: false,
            message: "Donation request not found",
          });
        }

        // Prevent Multiple Accept
        if (existingRequest.status !== "pending") {
          return res.status(400).json({
            success: false,
            message: "This request has already been accepted",
          });
        }

        // Update Donation Request
        const requestUpdateResult = await requestedDonors.updateOne(
          {
            _id: new ObjectId(id),
          },
          {
            $set: {
              status: "inprogress",
              donatedAt: new Date().toISOString(),
              donatedBy: {
                donorId,
                donorName,
                donorEmail,
              },
            },
          },
        );

        // Find User
        const donor = await usersCollection.findOne({
          email: donorEmail,
        });

        let donorUpdateResult = null;
        // Increment Total Donation
        if (donor) {
          donorUpdateResult = await usersCollection.updateOne(
            {
              email: donorEmail,
            },
            {
              $inc: {
                donationCount: 1,
              },
            },
          );
        }

        return res.status(200).json({
          success: true,
          message: "Donation request accepted successfully",

          requestUpdated: requestUpdateResult.modifiedCount,

          donorUpdated: donorUpdateResult?.modifiedCount || 0,

          donorEmail,
        });
      } catch (error) {
        console.error("Donate Request Error:", error);

        return res.status(500).json({
          success: false,
          message: "Internal server error",
          error: error.message,
        });
      }
    });

    //get my donor request by id
    app.get("/api/get-my-requests/:id", async (req, res) => {
      try {
        const { id } = req.params;
        const result = await requestedDonors.findOne({
          _id: new ObjectId(id),
        });

        if (!result) {
          return res.status(404).send({
            success: false,
            message: "Request not found",
          });
        }

        res.send({
          success: true,
          data: result,
        });
      } catch (error) {
        res.status(500).send({
          success: false,
          message: error.message,
        });
      }
    });

    //my request by email
    app.get("/api/my-requests", async (req, res) => {
      try {
        const { email } = req.query;
        const result = await requestedDonors
          .find({ requesterEmail: email })
          .sort({ createdAt: -1 })
          .toArray();

        res.send(result);
      } catch (error) {
        res.status(500).send({
          message: error.message,
        });
      }
    });

    //my request by email with limit
    app.get("/api/my-requests-with-limit", async (req, res) => {
      try {
        const { email } = req.query;
        const result = await requestedDonors
          .find({ requesterEmail: email })
          .sort({ createdAt: -1 })
          .limit(3)
          .toArray();

        res.send(result);
      } catch (error) {
        res.status(500).send({
          message: error.message,
        });
      }
    });

    //my request update
    app.patch("/api/update-my-request/:id", async (req, res) => {
      try {
        const { id } = req.params;

        // Validate ObjectId
        if (!ObjectId.isValid(id)) {
          return res.status(400).json({
            success: false,
            message: "Invalid request ID",
          });
        }

        // Get form data
        const {
          recipientName,
          districtName,
          upazila,
          hospitalName,
          fullAddress,
        } = req.body;

        // Basic validation
        if (
          !recipientName ||
          !districtName ||
          !upazila ||
          !hospitalName ||
          !fullAddress
        ) {
          return res.status(400).json({
            success: false,
            message: "All fields are required",
          });
        }

        // Check request exists
        const existingRequest = await requestedDonors.findOne({
          _id: new ObjectId(id),
        });

        if (!existingRequest) {
          return res.status(404).json({
            success: false,
            message: "Donation request not found",
          });
        }

        // Optional: Prevent editing completed request
        if (existingRequest.status === "completed") {
          return res.status(400).json({
            success: false,
            message: "Completed requests cannot be updated",
          });
        }

        // Update request
        const updateResult = await requestedDonors.updateOne(
          {
            _id: new ObjectId(id),
          },
          {
            $set: {
              recipientName,
              districtName,
              upazila,
              hospitalName,
              fullAddress,
              updatedAt: new Date(),
            },
          },
        );

        if (updateResult.modifiedCount === 0) {
          return res.status(200).json({
            success: true,
            message: "No changes detected",
          });
        }

        return res.status(200).json({
          success: true,
          message: "Donation request updated successfully",
          data: {
            modifiedCount: updateResult.modifiedCount,
          },
        });
      } catch (error) {
        console.error("Update Request Error:", error);

        return res.status(500).json({
          success: false,
          message: "Internal Server Error",
          error: error.message,
        });
      }
    });

    // update profile
    app.patch("/api/update-profile", verifyToken, async (req, res) => {
      try {
        const {
          name,
          phone,
          email,
          location,
          status,
          totalDonations,
          upazila,
          district,
          bloodGroup,
          gender,
          lastDonate,
          lastDonation,
        } = req.body;

        // Required validation
        if (
          !name ||
          !phone ||
          !email ||
          !location ||
          !status ||
          !upazila ||
          !district ||
          !bloodGroup ||
          !gender
        ) {
          return res.status(400).json({
            success: false,
            message: "Required fields are missing.",
          });
        }

        const updateResult = await usersCollection.updateOne(
          { email },
          {
            $set: {
              name,
              phone,
              location,
              status,
              totalDonations: totalDonations ?? 0,
              upazila,
              district,
              bloodGroup,
              gender,
              lastDonate: lastDonate || null,
              lastDonation: lastDonation || null,
              updatedAt: new Date(),
            },
          },
        );

        if (updateResult.matchedCount === 0) {
          return res.status(404).json({
            success: false,
            message: "User not found.",
          });
        }

        if (updateResult.modifiedCount === 0) {
          return res.status(200).json({
            success: true,
            message: "No changes detected.",
          });
        }

        return res.status(200).json({
          success: true,
          message: "Profile updated successfully.",
          data: {
            modifiedCount: updateResult.modifiedCount,
          },
        });
      } catch (error) {
        console.error("Update Profile Error:", error);

        return res.status(500).json({
          success: false,
          message: "Internal Server Error",
          error: error.message,
        });
      }
    });

    //listening to port
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("❌ MongoDB Connection Error");
    console.error(error);
  }
}

startServer();
// export default app;
