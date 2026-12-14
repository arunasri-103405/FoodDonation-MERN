import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return res.status(401).json({ message: 'Please log in to continue.' });
  let decoded;
  try { decoded = jwt.verify(header.slice(7), process.env.JWT_SECRET); }
  catch { return res.status(401).json({ message: 'Your session is invalid or expired. Please log in again.' }); }
  const user = await User.findById(decoded.id);
  if (!user) return res.status(401).json({ message: 'Account not found.' });
  req.user = user;
  next();
});
export const optionalProtect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header) return next();
  if (!header.startsWith('Bearer ')) return res.status(401).json({ message: 'Your session is invalid or expired. Please log in again.' });
  let decoded;
  try { decoded = jwt.verify(header.slice(7), process.env.JWT_SECRET); }
  catch { return res.status(401).json({ message: 'Your session is invalid or expired. Please log in again.' }); }
  const user = await User.findById(decoded.id);
  if (!user) return res.status(401).json({ message: 'Account not found.' });
  req.user = user;
  next();
});
export const allowRoles = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) return res.status(403).json({ message: 'You do not have permission to perform this action.' });
  next();
};
