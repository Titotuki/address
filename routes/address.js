const express = require("express");
const router = express.Router();
const Address = require("../models/Address");
//const Address = require()
const auth = require("../middleware/auth");

// Create address (logged-in user only), ensures max 4 and serialId per user
router.post("/", auth, async (req, res) => {
  const userId = req.user.id;
  const { address, country, state, city,pincode, latitude, longitude } = req.body;

  if (!address || !country || !state || !city || !pincode || latitude == null || longitude == null) {
    return res.status(400).json({ message: "All fields required" });
  }

  try {
    // simple loop to avoid rare race-condition on serialId uniqueness
    let tries = 0;
    let saved = null;

    while (tries < 5) {
      const count = await Address.countDocuments({ userId });
      if (count >= 4) {
        return res.status(400).json({ message: "You can only have up to 4 addresses" });
      }

      const serialId = count + 1;
      const newAddress = new Address({ userId, serialId, address, country, state,city, pincode, latitude, longitude });

      try {
        saved = await newAddress.save();
        break;
      } catch (err) {
        // duplicate key happened — recompute and retry
        if (err.code === 11000) {
          tries++;
          continue;
        } else throw err;
      }
    }

    if (!saved) return res.status(500).json({ message: "Failed to create address — try again" });
    res.status(201).json({ message: "Address created", data: saved });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get all addresses for logged-in user (sorted by serialId)
router.get("/", auth, async (req, res) => {
  try {
    const list = await Address.find({ userId: req.user.id }).sort({ serialId: 1 });
    res.json(list);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Update address (only allowed fields)
router.put("/:id", auth, async (req, res) => {
  const allowed = ["address", "country", "state", "city","pincode", "latitude", "longitude"];
  const updateData = {};
  for (let k of allowed) if (req.body[k] !== undefined) updateData[k] = req.body[k];

  try {
    const updated = await Address.findOneAndUpdate({ _id: req.params.id, userId: req.user.id }, updateData, { new: true });
    if (!updated) return res.status(404).json({ message: "Address not found or unauthorized" });
    res.json({ message: "Address updated", data: updated });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Delete address and reorder serialId for the user
router.delete("/:id", auth, async (req, res) => {
  try {
    const deleted = await Address.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!deleted) return res.status(404).json({ message: "Address not found or unauthorized" });

    // Reorder serialIds (stable by createdAt)
    const addresses = await Address.find({ userId: req.user.id }).sort({ createdAt: 1 });
    for (let i = 0; i < addresses.length; i++) {
      if (addresses[i].serialId !== i + 1) {
        addresses[i].serialId = i + 1;
        await addresses[i].save();
      }
    }

    res.json({ message: "Address deleted and serials updated" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
