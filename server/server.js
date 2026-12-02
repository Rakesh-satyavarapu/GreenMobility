require("dotenv").config();
const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const adminRoutes = require("./routes/adminRoutes");
const vehicleRoutes = require("./routes/vehicleRoutes");
const stationRoutes = require("./routes/stationRoutes");
const chargerRoutes = require("./routes/chargerRoutes");
const tariffRoutes = require("./routes/tariffRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const chargingSessionRoutes = require("./routes/chargingSessionRoutes");
const invoiceRoutes = require("./routes/invoiceRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const { startBookingExpiryJob } = require("./jobs/bookingExpiryJob");
const startBookingScheduler = require("./schedulers/bookingScheduler");
const { razorpayWebhook } = require("./controllers/razorpayWebhookController");

let app = express();
let port = process.env.PORT || 5000;
let connectDB = require('./config/db')
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.post(
  "/api/webhooks/razorpay",
  express.raw({
    type: "application/json",
    limit: "1mb",
  }),
  razorpayWebhook
);
app.use(express.json());
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/vehicles", vehicleRoutes);
app.use("/api/stations", stationRoutes);
app.use("/api/chargers", chargerRoutes);
app.use("/api/tariffs", tariffRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/charging-sessions", chargingSessionRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/payments", paymentRoutes);

app.get('/',(req,res)=>{
    res.send("hello world");  
})

app.get('/p',(req,res)=>{
    res.render(__dirname + '/payment.html');  
})

app.listen(port,()=>{
    connectDB();
    startBookingExpiryJob();
    startBookingScheduler();
    console.log(`server listening on local : http://localhost:${port}`)
})