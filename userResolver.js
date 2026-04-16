const dbPromise = require('./db');
const deviceResolver = require('./deviceResolver');

function toJson(doc) {
  return doc ? doc.toJSON() : null;
}

async function findByEmail(usersCollection, email) {
  return usersCollection.findOne({
    selector: { email }
  }).exec();
}

async function ensureUniqueEmail(usersCollection, email, excludedId = null) {
  if (!email) {
    return;
  }

  const existing = await findByEmail(usersCollection, email);
  if (existing && existing.primary !== excludedId) {
    throw new Error('Email address already in use');
  }
}

module.exports = {
  user: async ({ id }) => {
    const { users } = await dbPromise;
    const doc = await users.findOne(id).exec();
    return toJson(doc);
  },

  users: async () => {
    const { users } = await dbPromise;
    const docs = await users.find().exec();
    return docs.map((doc) => doc.toJSON());
  },

  addUser: async ({ name, email, password }) => {
    const { users, persistUsers, createId } = await dbPromise;
    await ensureUniqueEmail(users, email);

    const inserted = await users.insert({
      id: createId(),
      name,
      email,
      password
    });

    await persistUsers();
    return inserted.toJSON();
  },

  updateUser: async ({ id, name, email, password }) => {
    const { users, persistUsers } = await dbPromise;
    const doc = await users.findOne(id).exec();

    if (!doc) {
      return null;
    }

    const current = doc.toJSON();
    const nextUser = {
      name: name ?? current.name,
      email: email ?? current.email,
      password: password ?? current.password
    };

    await ensureUniqueEmail(users, nextUser.email, id);

    const updatedDoc = await doc.incrementalPatch(nextUser);
    await persistUsers();
    return updatedDoc.toJSON();
  },

  deleteUser: async ({ id }) => {
    const { users, persistUsers } = await dbPromise;
    const doc = await users.findOne(id).exec();

    if (!doc) {
      return false;
    }

    // Cascade delete: remove all devices belonging to this user
    await deviceResolver.deleteDevicesByUserId(id);

    await doc.remove();
    await persistUsers();
    return true;
  }
};