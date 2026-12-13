import dotenv from 'dotenv';
dotenv.config();
import app from './app.js';
import connectDB from './config/db.js';

const PORT = process.env.PORT || 5000;
connectDB()
  .then(() => app.listen(PORT, () => console.log(`FoodDonation API running on port ${PORT}`)))
  .catch((error) => { console.error('Server startup failed:', error.message); process.exit(1); });
