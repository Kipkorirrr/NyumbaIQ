import express from 'express';
import mongoose from 'mongoose';
import propertiesRoutes from './routes/propertiesRoutes.js'; // make sure the path and filename are correct
import unitRoutes from './routes/unitRoutes.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// API routes
app.use('/api/properties', propertiesRoutes);
app.use('/api/units', unitRoutes);

// Simple health check root
app.get('/', (req, res) => {
  res.json({ message: 'API is running!' });
});

// MongoDB connection
const MONGO_URI = 'mongodb+srv://Enock:kIjWrd5vpkgcYvkY@enock.ujgu6cp.mongodb.net/renttrack?retryWrites=true&w=majority&appName=Enock';

mongoose.connect(MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
  .then(() => {
    console.log('MongoDB connected');
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err);
  });