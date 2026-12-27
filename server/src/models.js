import mongoose from 'mongoose';
const { Schema } = mongoose;
function model(name, fields, unique, indexes = []) {
  const schema = new Schema(fields, {
    timestamps: true,
    minimize: false
  });
  const keys = (list)=>Object.fromEntries(list.split(' ').map((k)=>[
        k,
        1
      ]));
  if (unique) schema.index(keys(unique), {
    unique: true
  });
  for (const list of indexes)schema.index(keys(list));
  return mongoose.model(name, schema);
}
const scope = {
  matchId: String,
  matchCycleId: String
}, userId = Schema.Types.ObjectId;
export const User = model('User', {
  name: String,
  email: String,
  passwordHash: {
    type: String,
    select: false
  },
  role: {
    type: String,
    enum: [
      'fan',
      'admin'
    ],
    default: 'fan'
  }
}, 'email');
export const Match = model('Match', {
  publicMatchId: String,
  matchCycleId: String,
  teams: [
    String
  ],
  players: [
    [
      String
    ]
  ],
  venue: String,
  toss: String,
  currentInnings: Number,
  currentScore: Number,
  legalDeliveries: Number,
  wickets: Number,
  matchStatus: String,
  target: Number,
  latestSequence: Number,
  simulatorState: Object,
  nextAt: Date,
  revision: Number
}, 'publicMatchId');
export const Ball = model('Ball', {
  ...scope,
  seq: Number,
  innings: Number,
  over: Number,
  ballNumber: Number,
  batsman: String,
  bowler: String,
  batsmanRuns: Number,
  extras: Number,
  totalRuns: Number,
  deliveryType: String,
  isLegalDelivery: Boolean,
  isWicket: Boolean,
  scoreSnapshot: Object,
  commentary: String,
  commentaryStatus: String,
  timestamp: Date,
  endsInnings: Boolean
}, 'matchId seq', [
  'matchCycleId seq',
  'commentaryStatus seq',
  'endsInnings seq'
]);
export const Prediction = model('Prediction', {
  ...scope,
  userId,
  innings: Number,
  over: Number,
  bucket: String,
  actualBucket: String,
  actualRuns: Number,
  points: Number,
  status: String,
  settledAt: Date
}, 'userId matchId matchCycleId innings over', [
  'matchCycleId status innings over',
  'userId createdAt'
]);
export const Chat = model('ChatMessage', {
  ...scope,
  userId,
  name: String,
  text: String,
  moderationStatus: String
}, null, [
  'matchCycleId createdAt'
]);
export const Summary = model('InningsSummary', {
  ...scope,
  innings: Number,
  highlights: [
    String
  ],
  source: String
}, 'matchId matchCycleId innings');
export const Push = model('PushSubscription', {
  endpoint: String,
  keys: Object
}, 'endpoint');
export const Metric = model('Metric', {
  key: String,
  count: Number
}, 'key');

export async function connect(uri) {
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    autoIndex: true
  });
  await Promise.all(Object.values(mongoose.models).map((m)=>m.init()));
}
