import { RegisterRequest } from '@bookit/contracts/api';
import { z } from 'zod';
import { connectDb } from '../src/db';
import { hashPassword } from '../src/lib/password';
import { ServiceModel } from '../src/modules/services/service.model';
import { UserModel } from '../src/modules/users/user.model';

// Register only creates customers, so the first admin comes from here (R12).
// Idempotent: safe to run on every deploy.
const env = z
  .object({
    MONGO_URI: z.url({ protocol: /^mongodb(\+srv)?$/ }),
    SEED_ADMIN_EMAIL: z.string(),
    SEED_ADMIN_PASSWORD: z.string(),
  })
  .parse(process.env);

// Same rules as registration (normalised email, password policy).
const admin = RegisterRequest.parse({
  email: env.SEED_ADMIN_EMAIL,
  password: env.SEED_ADMIN_PASSWORD,
  name: 'Admin',
});

const sampleServices = [
  { name: 'Haircut', description: 'Wash, cut and style', durationMinutes: 30, priceCents: 2500 },
  { name: 'Beard trim', description: 'Shape and tidy', durationMinutes: 15, priceCents: 1200 },
  { name: 'Hair colouring', description: 'Full colour', durationMinutes: 90, priceCents: 6500 },
];

const db = await connectDb(env.MONGO_URI);

// Creates the admin, or promotes an existing user; never overwrites a password.
const adminResult = await UserModel.updateOne(
  { email: admin.email },
  {
    $setOnInsert: {
      email: admin.email,
      name: admin.name,
      passwordHash: await hashPassword(admin.password),
    },
    $set: { role: 'admin' },
  },
  { upsert: true },
);

let servicesCreated = 0;
for (const service of sampleServices) {
  const result = await ServiceModel.updateOne(
    { name: service.name },
    { $setOnInsert: service },
    { upsert: true },
  );
  servicesCreated += result.upsertedCount;
}

console.log(
  `admin ${admin.email}: ${adminResult.upsertedCount ? 'created' : 'already exists'}; ` +
    `services created: ${servicesCreated}/${sampleServices.length}`,
);
await db.close();
