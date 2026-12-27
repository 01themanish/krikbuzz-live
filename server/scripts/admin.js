import { env } from '../src/config.js';
import { connect } from '../src/models.js';
import { create } from '../src/auth.js';
import mongoose from 'mongoose';
await connect(env.MONGODB_URI);
try {
  const { ADMIN_NAME: name, ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
  if (!password || password.length < 14) throw Error('Use at least 14 characters');
  await create({
    name,
    email,
    password
  }, 'admin');
  console.log('Administrator created');
} finally{
  await mongoose.disconnect();
}
