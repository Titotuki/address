const mongoose = require("mongoose");

const addressSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  serialId: { type: Number, required: true }, // 1..4 per user
  address: { type: String, required: true },
  country: { type: String, required: true },
  state: { type: String, required: true },
  city: { type: String, required: true },
  pincode: { type: String, required: true },
  latitude: { type: Number, required: true },
  longitude: { type: Number, required: true }
}, { timestamps: true });

// ensure uniqueness per user for serialId
addressSchema.index({ userId: 1, serialId: 1 }, { unique: true });

module.exports = mongoose.model("Address", addressSchema);
