import mongoose from "mongoose";
import Property from "../models/Property.js";
import Unit from "../models/Unit.js";

// Replace <yourpassword> with your actual password!
const MONGO_URI = 'mongodb+srv://Enock:kIjWrd5vpkgcYvkY@enock.ujgu6cp.mongodb.net/renttrack?retryWrites=true&w=majority&appName=Enock';

const propertiesData = [
  { name: 'Green Villas' },
  { name: 'Sunset Apartments' },
  { name: 'Hilltop Residency' },
  { name: 'Ocean View Towers' },
  { name: 'Maple Residency' }
];

async function seed() {
  try {
    await mongoose.connect(MONGO_URI);

    console.log('Connected to MongoDB');

    // Remove existing properties and units
    await Property.deleteMany({});
    await Unit.deleteMany({});

    for (const prop of propertiesData) {
      // Create property
      const property = await new Property({ name: prop.name }).save();

      // Create 100 units for each property
      const units = [];
      for (let i = 1; i <= 100; i++) {
        units.push({
          number: `${i}`,
          property: property._id,
          isOccupied: false
        });
      }
      await Unit.insertMany(units);

      console.log(`Seeded ${property.name} with 100 units.`);
    }

    console.log('Seeding complete!');
    process.exit(0);
  } catch (err) {
    console.error('Seeding failed:', err);
    process.exit(1);
  }
}

seed();