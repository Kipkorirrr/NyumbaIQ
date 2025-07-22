import Property from "../models/Property.js";

// Assumes you have authentication middleware that sets req.user with user data and role
export const getProperties = async (req, res) => {
  try {
    let properties;
    if (req.user.role === "admin") {
      // Admin: get all properties
      properties = await Property.find({});
    } else if (req.user.role === "caretaker") {
      // Caretaker: only get properties they manage
      // Assumes Property has a caretaker field storing caretaker's user ID
      properties = await Property.find({ caretaker: req.user.id });
    } else {
      // Other roles: empty list (or adjust as needed)
      properties = [];
    }
    res.json({ properties });
  } catch (err) {
    res.status(500).json({ message: "Error fetching properties" });
  }
};