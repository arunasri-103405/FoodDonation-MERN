import User from '../models/User.js';
import createToken from '../utils/createToken.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const userPayload = (user) => ({ id: user._id, name: user.name, email: user.email, role: user.role, organisation: user.organisation });
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, organisation = '' } = req.body;
  if (!name || !email || !password || !role) return res.status(400).json({ message: 'Name, email, password and role are required.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
  if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters.' });
  if (!['donor', 'recipient'].includes(role)) return res.status(400).json({ message: 'Choose donor or recipient role.' });
  if (await User.findOne({ email: email.toLowerCase() })) return res.status(409).json({ message: 'An account with this email already exists.' });
  const user = await User.create({ name, email, password, role, organisation });
  res.status(201).json({ token: createToken(user._id), user: userPayload(user) });
});
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: (email || '').toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password || ''))) return res.status(401).json({ message: 'Invalid email or password.' });
  res.json({ token: createToken(user._id), user: userPayload(user) });
});
export const me = asyncHandler(async (req, res) => res.json({ user: userPayload(req.user) }));
