import mongoose from 'mongoose';
const donationSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, required: true, trim: true, maxlength: 700 },
  foodType: { type: String, enum: ['Prepared meal', 'Fruits & vegetables', 'Bakery', 'Packaged food', 'Groceries', 'Other'], required: true },
  quantity: { type: Number, required: true, min: 1, max: 10000 },
  unit: { type: String, enum: ['servings', 'kg', 'boxes', 'packets'], default: 'servings' },
  pickupAddress: { type: String, required: true, trim: true, maxlength: 250 },
  city: { type: String, required: true, trim: true, maxlength: 80 },
  pickupBy: { type: Date, required: true },
  images: { type: [String], default: [] },
  status: { type: String, enum: ['available', 'reserved', 'completed', 'cancelled'], default: 'available' },
  donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });
donationSchema.index({ status: 1, city: 1, pickupBy: 1 });
export default mongoose.model('Donation', donationSchema);
