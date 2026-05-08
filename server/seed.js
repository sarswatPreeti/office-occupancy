import 'dotenv/config';

const sampleDesks = [
  'A1',
  'A2',
  'A3',
  'A4',
  'A5',
  'B1',
  'B2',
  'B3',
  'B4',
  'B5',
].map((id) => ({
  id,
  label: id,
  status: 'free',
  user_id: null,
  occupied_since: null,
}));

const sampleUsers = [
  {
    id: 'emp-001',
    name: 'Asha Mehta',
    employee_id: 'EMP001',
    mobile: '+919000000001',
    role: 'employee',
    isActive: true,
  },
  {
    id: 'emp-002',
    name: 'Rahul Nair',
    employee_id: 'EMP002',
    mobile: '+919000000002',
    role: 'employee',
    isActive: true,
  },
  {
    id: 'admin-001',
    name: 'Office Admin',
    employee_id: 'ADM001',
    mobile: '+919000000099',
    role: 'admin',
    isActive: true,
  },
];

async function seed() {
  try {
    const { db } = await import('./services/firebase.js');
    const batch = db.batch();

    for (const desk of sampleDesks) {
      batch.set(db.collection('desks').doc(desk.id), desk, { merge: true });
    }

    for (const user of sampleUsers) {
      batch.set(db.collection('users').doc(user.id), user, { merge: true });
    }

    await batch.commit();

    console.log(`Seeded ${sampleDesks.length} desks and ${sampleUsers.length} users.`);
  } catch (error) {
    console.error(`Seed failed: ${error.message}`);
    process.exitCode = 1;
  }
}

await seed();
