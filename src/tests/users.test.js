import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import app from "../app.js";
import { User } from "../models/usersModel.js";

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

afterEach(async () => {
  await User.deleteMany({});
});

describe("User SignUp API", () => {
  it("should return 400 if email is missing", async () => {
    const res = await request(app).post("/api/v1/users/signup").send({
      firstname: "John",
      lastname: "Doe",
      password: "password123"
    });

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("email is required");
  });

  it("should return 400 if firstname is missing", async () => {
    const res = await request(app).post("/api/v1/users/signup").send({
      email: "john@example.com",
      lastname: "Doe",
      password: "password123"
    });

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("firstname is required");
  });

  it("should return 400 if lastname is missing", async () => {
    const res = await request(app).post("/api/v1/users/signup").send({
      email: "john@example.com",
      firstname: "John",
      password: "password123"
    });

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("lastname is required");
  });

  it("should return 400 if password is missing", async () => {
    const res = await request(app).post("/api/v1/users/signup").send({
      email: "john@example.com",
      firstname: "John",
      lastname: "Doe"
    });

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("password is required");
  });

  it("should return 400 if password is too short", async () => {
    const res = await request(app).post("/api/v1/users/signup").send({
      email: "john@example.com",
      firstname: "John",
      lastname: "Doe",
      password: "123"
    });

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("password should be at least 6");
  });

  it("should create a new user successfully", async () => {
    const res = await request(app).post("/api/v1/users/signup").send({
      email: "john@example.com",
      firstname: "John",
      lastname: "Doe",
      password: "password123"
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.message).toBe("User registered successfully");
    expect(res.body.newUser).toHaveProperty("_id");
    expect(res.body.newUser.email).toBe("john@example.com");
  });

  it("should return 400 for duplicate email", async () => {
    await request(app).post("/api/v1/users/signup").send({
      email: "john@example.com",
      firstname: "John",
      lastname: "Doe",
      password: "password123"
    });

    const res = await request(app).post("/api/v1/users/signup").send({
      email: "john@example.com",
      firstname: "Jane",
      lastname: "Smith",
      password: "differentPass"
    });

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("email already exists");
  });
});
