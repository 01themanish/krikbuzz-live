import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { User } from './models.js';
import { env } from './config.js';

export function fail(status, message) {
  throw Object.assign(new Error(message), {
    status
  });
}
export const login = z.object({
  email: z.string().trim().email().max(254).toLowerCase(),
  password: z.string().min(8).refine((p)=>Buffer.byteLength(p) <= 72, 'Maximum password length is 72 bytes')
});
export const signup = login.extend({
  name: z.string().trim().min(2).max(50).regex(/^[\p{L}\p{M} .'-]+$/u, 'Use letters, spaces or name punctuation')
});

export async function create(body, role = 'fan') {
  const { name, email, password } = signup.parse(body);
  if (body.confirm !== undefined && body.confirm !== password) fail(400, 'Passwords do not match.');
  return User.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
    role
  });
}

export async function authenticate(req, res, next) {
  try {
    const { sub } = jwt.verify(req.headers.authorization?.match(/^Bearer (.+)$/)?.[1], env.JWT_SECRET, {
      algorithms: [
        'HS256'
      ]
    });
    req.user = await User.findById(sub).lean();
  } catch (e) {
    if (![
      'TokenExpiredError',
      'JsonWebTokenError',
      'NotBeforeError',
      'CastError'
    ].includes(e.name)) throw e;
  }
  if (!req.user) fail(401, 'Sign in again to continue.');
  next();
}

export function admin(req, res, next) {
  if (req.user.role !== 'admin') fail(403, 'Administrator access required.');
  next();
}

export function authRoutes(app, limit) {
  function send(res, { _id, name, email, role }) {
    res.json({
      user: {
        _id,
        name,
        email,
        role
      },
      token: jwt.sign({}, env.JWT_SECRET, {
        subject: String(_id),
        expiresIn: env.JWT_EXPIRES_IN
      })
    });
  }
  app.post('/api/auth/signup', limit, async (req, res)=>send(res, await create(req.body)));
  app.post('/api/auth/login', limit, async (req, res)=>{
    const { email, password } = login.parse(req.body);
    const user = await User.findOne({
      email
    }).select('+passwordHash');
    if (!user || !await bcrypt.compare(password, user.passwordHash)) fail(401, 'Incorrect email or password.');
    send(res, user);
  });
}
