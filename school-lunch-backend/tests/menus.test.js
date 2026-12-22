import 'dotenv/config';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import app from '../src/app.js';
import { authedRequest, seedTestUsers, TEST_SCHOOL_ID } from './helpers/auth.js';
import Menu from '../src/modules/menus/menu.model.js';
import FoodItem from '../src/modules/nutrition/foodItem.model.js';
import Ingredient from '../src/modules/inventory/ingredient.model.js';

let mongod;
let seedFoodItem;
let seedFoodItem2;
let seedIngredient;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  await seedTestUsers();

  seedIngredient = await Ingredient.create({
    schoolId: new mongoose.Types.ObjectId(TEST_SCHOOL_ID),
    name: 'Brown Rice',
    unit: 'g',
    quantity: 5000,
  });

  seedFoodItem = await FoodItem.create({
    schoolId: new mongoose.Types.ObjectId(TEST_SCHOOL_ID),
    name: 'Rice Bowl',
    servingSize: 150,
    servingUnit: 'g',
    calories: 200,
    protein: 5,
    carbohydrates: 40,
    fats: 2,
    fibre: 3,
  });

  seedFoodItem2 = await FoodItem.create({
    schoolId: new mongoose.Types.ObjectId(TEST_SCHOOL_ID),
    name: 'Steamed Broccoli',
    servingSize: 100,
    servingUnit: 'g',
    calories: 35,
    protein: 3,
    carbohydrates: 7,
    fats: 0.4,
    fibre: 2.6,
  });
});

const buildMenuPayload = (overrides = {}) => ({
  date: '2025-01-15',
  mealType: 'Lunch',
  expectedServings: 100,
  items: [
    {
      foodItem: seedFoodItem._id.toHexString(),
      servingSize: 150,
      ingredients: [
        {
          ingredient: seedIngredient._id.toHexString(),
          quantityPerServing: 50,
          unit: 'g',
        },
      ],
    },
  ],
  ...overrides,
});

// ─── CREATE ───────────────────────────────────────────────────────────────────

describe('POST /api/menus', () => {
  it('creates a menu and returns 201 with Draft status', async () => {
    const res = await authedRequest(app).post('/api/menus').send(buildMenuPayload());
    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.date).toBe('2025-01-15T00:00:00.000Z');
    expect(res.body.data.mealType).toBe('Lunch');
    expect(res.body.data.expectedServings).toBe(100);
    expect(res.body.data.status).toBe('Draft');
    expect(res.body.data._id).toBeDefined();
    expect(res.body.message).toBe('Menu created successfully');
  });

  it('returns 400 for missing required fields', async () => {
    const res = await authedRequest(app)
      .post('/api/menus')
      .send({ date: '2025-01-15' });
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.errors).toBeDefined();
  });

  it('returns 400 for expectedServings less than 1', async () => {
    const res = await authedRequest(app)
      .post('/api/menus')
      .send(buildMenuPayload({ expectedServings: 0 }));
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('returns 400 for invalid mealType', async () => {
    const res = await authedRequest(app)
      .post('/api/menus')
      .send(buildMenuPayload({ mealType: 'Dinner' }));
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('returns 400 for unknown foodItem id', async () => {
    const res = await authedRequest(app)
      .post('/api/menus')
      .send(
        buildMenuPayload({
          items: [
            {
              foodItem: new mongoose.Types.ObjectId().toHexString(),
              servingSize: 150,
              ingredients: [],
            },
          ],
        })
      );
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('returns 400 for unknown ingredient id', async () => {
    const res = await authedRequest(app)
      .post('/api/menus')
      .send(
        buildMenuPayload({
          items: [
            {
              foodItem: seedFoodItem._id.toHexString(),
              servingSize: 150,
              ingredients: [
                {
                  ingredient: new mongoose.Types.ObjectId().toHexString(),
                  quantityPerServing: 25,
                  unit: 'g',
                },
              ],
            },
          ],
        })
      );
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });
});

// ─── LIST ─────────────────────────────────────────────────────────────────────

describe('GET /api/menus', () => {
  beforeEach(async () => {
    await authedRequest(app).post('/api/menus').send(buildMenuPayload());
    const second = await authedRequest(app)
      .post('/api/menus')
      .send(
        buildMenuPayload({
          date: '2025-01-16',
          mealType: 'Breakfast',
        })
      );
    await authedRequest(app).post(`/api/menus/${second.body.data._id}/publish`);
  });

  it('returns a paginated list', async () => {
    const res = await authedRequest(app).get('/api/menus?page=1&limit=5');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBe(2);
    expect(res.body.meta).toMatchObject({
      page: 1,
      limit: 5,
      total: 2,
      totalPages: 1,
    });
  });

  it('filters by mealType', async () => {
    const res = await authedRequest(app).get('/api/menus?mealType=Lunch');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].mealType).toBe('Lunch');
  });

  it('filters by status', async () => {
    const res = await authedRequest(app).get('/api/menus?status=Published');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].status).toBe('Published');
  });

  it('filters by date range', async () => {
    const res = await authedRequest(app).get('/api/menus?dateFrom=2025-01-15&dateTo=2025-01-15');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].date).toBe('2025-01-15T00:00:00.000Z');
  });

  it('sorts by date descending by default', async () => {
    const res = await authedRequest(app).get('/api/menus');
    expect(res.statusCode).toBe(200);
    expect(res.body.data[0].date).toBe('2025-01-16T00:00:00.000Z');
  });
});

// ─── GET BY ID ────────────────────────────────────────────────────────────────

describe('GET /api/menus/:id', () => {
  let menuId;

  beforeEach(async () => {
    const res = await authedRequest(app).post('/api/menus').send(buildMenuPayload());
    menuId = res.body.data._id;
  });

  it('returns the full record with populated references', async () => {
    const res = await authedRequest(app).get(`/api/menus/${menuId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.mealType).toBe('Lunch');
    expect(res.body.data.items).toBeDefined();
    expect(res.body.data.items.length).toBe(1);
    expect(res.body.data.items[0].foodItem.name).toBe('Rice Bowl');
    expect(res.body.data.items[0].ingredients[0].ingredient.name).toBe('Brown Rice');
  });

  it('returns 404 for a missing record', async () => {
    const res = await authedRequest(app).get(
      `/api/menus/${new mongoose.Types.ObjectId().toHexString()}`
    );
    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('returns 400 for an invalid ObjectId', async () => {
    const res = await authedRequest(app).get('/api/menus/not-an-id');
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });
});

// ─── UPDATE & STATUS EDIT GUARDS ──────────────────────────────────────────────

describe('PUT /api/menus/:id', () => {
  let menuId;

  beforeEach(async () => {
    const res = await authedRequest(app).post('/api/menus').send(buildMenuPayload());
    menuId = res.body.data._id;
  });

  it('updates a Draft menu freely and returns 200', async () => {
    const res = await authedRequest(app)
      .put(`/api/menus/${menuId}`)
      .send({ expectedServings: 200 });
    expect(res.statusCode).toBe(200);
    expect(res.body.data.expectedServings).toBe(200);
  });

  it('returns 404 for a missing menu', async () => {
    const res = await authedRequest(app)
      .put(`/api/menus/${new mongoose.Types.ObjectId().toHexString()}`)
      .send({ expectedServings: 200 });
    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('returns 400 for empty update body', async () => {
    const res = await authedRequest(app).put(`/api/menus/${menuId}`).send({});
    expect(res.statusCode).toBe(400);
  });

  it('returns 400 for non-boolean confirmPublishedEdit', async () => {
    const res = await authedRequest(app)
      .put(`/api/menus/${menuId}`)
      .send({ expectedServings: 150, confirmPublishedEdit: 'yes' });
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('allows updating items array with valid references', async () => {
    const newFoodItemId = seedFoodItem2._id.toHexString();
    const res = await authedRequest(app)
      .put(`/api/menus/${menuId}`)
      .send({
        items: [
          {
            foodItem: newFoodItemId,
            servingSize: 200,
            ingredients: [],
          },
        ],
      });
    expect(res.statusCode).toBe(200);
    expect(res.body.data.items.length).toBe(1);
    expect(res.body.data.items[0].foodItem).toBe(newFoodItemId);
  });

  it('refuses editing a Published menu without confirmPublishedEdit: true (409)', async () => {
    await authedRequest(app).post(`/api/menus/${menuId}/publish`);

    const res = await authedRequest(app)
      .put(`/api/menus/${menuId}`)
      .send({ expectedServings: 250 });
    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.message.toLowerCase()).toContain('confirm');
  });

  it('refuses editing a Published menu when confirmPublishedEdit is false (409)', async () => {
    await authedRequest(app).post(`/api/menus/${menuId}/publish`);

    const res = await authedRequest(app)
      .put(`/api/menus/${menuId}`)
      .send({ expectedServings: 250, confirmPublishedEdit: false });
    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('allows editing a Published menu when confirmPublishedEdit is true and strips the flag', async () => {
    await authedRequest(app).post(`/api/menus/${menuId}/publish`);

    const res = await authedRequest(app)
      .put(`/api/menus/${menuId}`)
      .send({ expectedServings: 250, confirmPublishedEdit: true });
    expect(res.statusCode).toBe(200);
    expect(res.body.data.expectedServings).toBe(250);
    expect(res.body.data.confirmPublishedEdit).toBeUndefined();

    const stored = await Menu.findById(menuId).lean();
    expect(stored.expectedServings).toBe(250);
    expect(stored.confirmPublishedEdit).toBeUndefined();
  });

  it('refuses editing a Completed menu even with confirmPublishedEdit: true (409)', async () => {
    await authedRequest(app).post(`/api/menus/${menuId}/publish`);
    await authedRequest(app).post(`/api/menus/${menuId}/complete`);

    const res = await authedRequest(app)
      .put(`/api/menus/${menuId}`)
      .send({ expectedServings: 300, confirmPublishedEdit: true });
    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
  });
});

// ─── DELETE & STATUS GUARD ────────────────────────────────────────────────────

describe('DELETE /api/menus/:id', () => {
  let menuId;

  beforeEach(async () => {
    const res = await authedRequest(app).post('/api/menus').send(buildMenuPayload());
    menuId = res.body.data._id;
  });

  it('deletes a Draft menu and returns 200', async () => {
    const res = await authedRequest(app).delete(`/api/menus/${menuId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    const check = await authedRequest(app).get(`/api/menus/${menuId}`);
    expect(check.statusCode).toBe(404);
  });

  it('returns 404 when already deleted', async () => {
    await authedRequest(app).delete(`/api/menus/${menuId}`);
    const res = await authedRequest(app).delete(`/api/menus/${menuId}`);
    expect(res.statusCode).toBe(404);
  });

  it('refuses deleting a Completed menu (409)', async () => {
    await authedRequest(app).post(`/api/menus/${menuId}/publish`);
    await authedRequest(app).post(`/api/menus/${menuId}/complete`);

    const res = await authedRequest(app).delete(`/api/menus/${menuId}`);
    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);

    const check = await authedRequest(app).get(`/api/menus/${menuId}`);
    expect(check.statusCode).toBe(200);
  });
});

// ─── DUPLICATE ────────────────────────────────────────────────────────────────

describe('POST /api/menus/:id/duplicate', () => {
  let menuId;

  beforeEach(async () => {
    const res = await authedRequest(app).post('/api/menus').send(buildMenuPayload());
    menuId = res.body.data._id;
  });

  it('duplicates a menu to a new date with Draft status and returns 201', async () => {
    await authedRequest(app).post(`/api/menus/${menuId}/publish`);

    const res = await authedRequest(app)
      .post(`/api/menus/${menuId}/duplicate`)
      .send({ date: '2025-01-20' });
    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.date).toBe('2025-01-20T00:00:00.000Z');
    expect(res.body.data.mealType).toBe('Lunch');
    expect(res.body.data.expectedServings).toBe(100);
    expect(res.body.data.status).toBe('Draft');
    expect(res.body.data._id).not.toBe(menuId);
    expect(res.body.message).toBe('Menu duplicated successfully');
  });

  it('returns 404 for non-existent menu', async () => {
    const res = await authedRequest(app)
      .post(`/api/menus/${new mongoose.Types.ObjectId().toHexString()}/duplicate`)
      .send({ date: '2025-01-20' });
    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('returns 400 for invalid menu ID', async () => {
    const res = await authedRequest(app)
      .post('/api/menus/not-an-id/duplicate')
      .send({ date: '2025-01-20' });
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });
});

// ─── PUBLISH WORKFLOW ─────────────────────────────────────────────────────────

describe('POST /api/menus/:id/publish', () => {
  it('publishes a valid Draft menu, setting Published status and publishedAt', async () => {
    const created = await authedRequest(app).post('/api/menus').send(buildMenuPayload());
    const menuId = created.body.data._id;

    const res = await authedRequest(app).post(`/api/menus/${menuId}/publish`);
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('Published');
    expect(res.body.data.publishedAt).toBeTruthy();
  });

  it('refuses publishing when menu has no items (409)', async () => {
    const created = await authedRequest(app)
      .post('/api/menus')
      .send(buildMenuPayload({ items: [] }));
    const menuId = created.body.data._id;

    const res = await authedRequest(app).post(`/api/menus/${menuId}/publish`);
    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBeTruthy();
  });

  it('refuses publishing when any item has no ingredient lines (409)', async () => {
    const created = await authedRequest(app)
      .post('/api/menus')
      .send(
        buildMenuPayload({
          items: [
            {
              foodItem: seedFoodItem._id.toHexString(),
              servingSize: 150,
              ingredients: [],
            },
          ],
        })
      );
    const menuId = created.body.data._id;

    const res = await authedRequest(app).post(`/api/menus/${menuId}/publish`);
    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBeTruthy();
  });

  it('refuses publishing an already Published menu (409)', async () => {
    const created = await authedRequest(app).post('/api/menus').send(buildMenuPayload());
    const menuId = created.body.data._id;
    await authedRequest(app).post(`/api/menus/${menuId}/publish`);

    const res = await authedRequest(app).post(`/api/menus/${menuId}/publish`);
    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('refuses publishing a Completed menu (409)', async () => {
    const created = await authedRequest(app).post('/api/menus').send(buildMenuPayload());
    const menuId = created.body.data._id;
    await authedRequest(app).post(`/api/menus/${menuId}/publish`);
    await authedRequest(app).post(`/api/menus/${menuId}/complete`);

    const res = await authedRequest(app).post(`/api/menus/${menuId}/publish`);
    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('returns 404 for unknown id', async () => {
    const res = await authedRequest(app).post(
      `/api/menus/${new mongoose.Types.ObjectId().toHexString()}/publish`
    );
    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('returns 400 for invalid id', async () => {
    const res = await authedRequest(app).post('/api/menus/not-an-id/publish');
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });
});

// ─── COMPLETE WORKFLOW ────────────────────────────────────────────────────────

describe('POST /api/menus/:id/complete', () => {
  it('completes a Published menu, setting Completed status and completedAt', async () => {
    const created = await authedRequest(app).post('/api/menus').send(buildMenuPayload());
    const menuId = created.body.data._id;
    await authedRequest(app).post(`/api/menus/${menuId}/publish`);

    const res = await authedRequest(app).post(`/api/menus/${menuId}/complete`);
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('Completed');
    expect(res.body.data.completedAt).toBeTruthy();
  });

  it('refuses completing a Draft menu (409)', async () => {
    const created = await authedRequest(app).post('/api/menus').send(buildMenuPayload());
    const menuId = created.body.data._id;

    const res = await authedRequest(app).post(`/api/menus/${menuId}/complete`);
    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('refuses completing an already Completed menu (409)', async () => {
    const created = await authedRequest(app).post('/api/menus').send(buildMenuPayload());
    const menuId = created.body.data._id;
    await authedRequest(app).post(`/api/menus/${menuId}/publish`);
    await authedRequest(app).post(`/api/menus/${menuId}/complete`);

    const res = await authedRequest(app).post(`/api/menus/${menuId}/complete`);
    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('returns 404 for unknown id', async () => {
    const res = await authedRequest(app).post(
      `/api/menus/${new mongoose.Types.ObjectId().toHexString()}/complete`
    );
    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('returns 400 for invalid id', async () => {
    const res = await authedRequest(app).post('/api/menus/not-an-id/complete');
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
