const fs = require('fs');
const path = require('path');
const express = require('express');
const { buildSchema } = require('graphql');
const { createHandler } = require('graphql-http/lib/use/express');
const dbPromise = require('./db');
const userResolver = require('./userResolver');
const deviceResolver = require('./deviceResolver');

const app = express();
const port = 5000;

const schema = buildSchema(
  fs.readFileSync(path.join(__dirname, 'schema.gql'), 'utf8')
);

app.use(express.json());

app.get('/', (req, res) => {
  res.json({
    message: 'REST API/GraphQL with RxDB',
    rest: {
      users: {
        list: 'GET /users',
        one: 'GET /users/:id',
        create: 'POST /users',
        update: 'PUT /users/:id',
        delete: 'DELETE /users/:id'
      },
      devices: {
        list: 'GET /devices',
        one: 'GET /devices/:id',
        byUser: 'GET /users/:userId/devices',
        create: 'POST /devices',
        update: 'PUT /devices/:id',
        delete: 'DELETE /devices/:id'
      }
    },
    graphql: 'POST /graphql'
  });
});

app.all(
  '/graphql',
  createHandler({
    schema,
    rootValue: {
      ...userResolver,
      ...deviceResolver
    }
  })
);

app.get('/users', async (req, res) => {
  const { users } = await dbPromise;
  const docs = await users.find().exec();
  res.json(docs.map((doc) => doc.toJSON()));
});

app.get('/users/:id', async (req, res) => {
  const { users } = await dbPromise;
  const doc = await users.findOne(req.params.id).exec();

  if (!doc) {
    return res.status(404).json({ error: 'User not found' });
  }

  res.json(doc.toJSON());
});

app.post('/users', async (req, res) => {
  try {
    const created = await userResolver.addUser(req.body);
    res.status(201).json(created);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.put('/users/:id', async (req, res) => {
  try {
    const updated = await userResolver.updateUser({
      id: req.params.id,
      ...req.body
    });

    if (!updated) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/users/:id', async (req, res) => {
  const deleted = await userResolver.deleteUser({ id: req.params.id });

  if (!deleted) {
    return res.status(404).json({ error: 'User not found' });
  }

// Device REST API routes
app.get('/devices', async (req, res) => {
  const { devices } = await dbPromise;
  const docs = await devices.find().exec();
  res.json(docs.map((doc) => doc.toJSON()));
});

app.get('/devices/:id', async (req, res) => {
  const { devices } = await dbPromise;
  const doc = await devices.findOne(req.params.id).exec();

  if (!doc) {
    return res.status(404).json({ error: 'Device not found' });
  }

  res.json(doc.toJSON());
});

app.get('/users/:userId/devices', async (req, res) => {
  const devices = await deviceResolver.devicesByUser({ userId: req.params.userId });
  res.json(devices);
});

app.post('/devices', async (req, res) => {
  try {
    const created = await deviceResolver.addDevice(req.body);
    res.status(201).json(created);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.put('/devices/:id', async (req, res) => {
  try {
    const updated = await deviceResolver.updateDevice({
      id: req.params.id,
      ...req.body
    });

    if (!updated) {
      return res.status(404).json({ error: 'Device not found' });
    }

    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/devices/:id', async (req, res) => {
  const deleted = await deviceResolver.deleteDevice({ id: req.params.id });

  if (!deleted) {
    return res.status(404).json({ error: 'Device not found' });
  }

  res.json({ message: 'success' });
});

  res.json({ message: 'success' });
});

app.listen(port, () => {
  console.log(`Server started on http://localhost:${port}`);
  console.log('GraphQL available at http://localhost:5000/graphql');
});