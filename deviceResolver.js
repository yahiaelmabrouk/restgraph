const dbPromise = require('./db');

function toJson(doc) {
  return doc ? doc.toJSON() : null;
}

async function findBySerialNumber(devicesCollection, serialNumber) {
  return devicesCollection.findOne({
    selector: { serialNumber }
  }).exec();
}

async function ensureUniqueSerialNumber(devicesCollection, serialNumber, excludedId = null) {
  if (!serialNumber) {
    return;
  }

  const existing = await findBySerialNumber(devicesCollection, serialNumber);
  if (existing && existing.primary !== excludedId) {
    throw new Error('Serial number already in use');
  }
}

async function ensureUserExists(usersCollection, userId) {
  const user = await usersCollection.findOne(userId).exec();
  if (!user) {
    throw new Error('User not found - a device cannot exist without a user');
  }
}

module.exports = {
  device: async ({ id }) => {
    const { devices } = await dbPromise;
    const doc = await devices.findOne(id).exec();
    return toJson(doc);
  },

  devices: async () => {
    const { devices } = await dbPromise;
    const docs = await devices.find().exec();
    return docs.map((doc) => doc.toJSON());
  },

  devicesByUser: async ({ userId }) => {
    const { devices } = await dbPromise;
    const docs = await devices.find({
      selector: { userId }
    }).exec();
    return docs.map((doc) => doc.toJSON());
  },

  addDevice: async ({ userId, name, type, serialNumber, status }) => {
    const { users, devices, persistDevices, createId } = await dbPromise;
    
    // Ensure user exists (composition relationship)
    await ensureUserExists(users, userId);
    
    // Ensure unique serial number
    await ensureUniqueSerialNumber(devices, serialNumber);

    const inserted = await devices.insert({
      id: createId(),
      userId,
      name,
      type,
      serialNumber,
      status
    });

    await persistDevices();
    return inserted.toJSON();
  },

  updateDevice: async ({ id, name, type, serialNumber, status }) => {
    const { devices, persistDevices } = await dbPromise;
    const doc = await devices.findOne(id).exec();

    if (!doc) {
      return null;
    }

    const current = doc.toJSON();
    const nextDevice = {
      name: name ?? current.name,
      type: type ?? current.type,
      serialNumber: serialNumber ?? current.serialNumber,
      status: status ?? current.status
    };

    // Ensure unique serial number if it's being changed
    if (serialNumber && serialNumber !== current.serialNumber) {
      await ensureUniqueSerialNumber(devices, nextDevice.serialNumber, id);
    }

    const updatedDoc = await doc.incrementalPatch(nextDevice);
    await persistDevices();
    return updatedDoc.toJSON();
  },

  deleteDevice: async ({ id }) => {
    const { devices, persistDevices } = await dbPromise;
    const doc = await devices.findOne(id).exec();

    if (!doc) {
      return false;
    }

    await doc.remove();
    await persistDevices();
    return true;
  },

  // Helper function for cascade deletion
  deleteDevicesByUserId: async (userId) => {
    const { devices, persistDevices } = await dbPromise;
    const docs = await devices.find({
      selector: { userId }
    }).exec();

    // Delete all devices for this user
    for (const doc of docs) {
      await doc.remove();
    }

    if (docs.length > 0) {
      await persistDevices();
    }

    return docs.length;
  }
};
