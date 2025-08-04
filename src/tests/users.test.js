import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import app from "../app.js";
import { User, Account, Transaction } from "../models/usersModel.js";
import bcrypt from "bcryptjs";

let mongoServer;
let testUserId;
let testAccountNumber;
let authToken;
let testTransactionId;

jest.setTimeout(30000);

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
  
  process.env.JWT_SECRET = "test-secret-key";
  process.env.JWT_EXPIRES_IN = "1h";
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

afterEach(async () => {
  await User.deleteMany({});
  await Account.deleteMany({});
  await Transaction.deleteMany({});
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
    testUserId = res.body.newUser._id;
  });

  it("should return 400 for duplicate email", async () => {
    await User.create({
      email: "john@example.com",
      firstname: "John",
      lastname: "Doe",
      password: "hashedpassword"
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

  it("should handle database errors during signup", async () => {
    jest.spyOn(User.prototype, 'save').mockImplementationOnce(() => {
      throw new Error("Database error");
    });

    const res = await request(app).post("/api/v1/users/signup").send({
      email: "john@example.com",
      firstname: "John",
      lastname: "Doe",
      password: "password123"
    });

    expect(res.statusCode).toBe(500);
    jest.restoreAllMocks();
  });
});

describe("User Signin API", () => {
  beforeEach(async () => {
    const hashedPassword = await bcrypt.hash("password123", 10);
    await User.create({
      email: "john@example.com",
      firstname: "John",
      lastname: "Doe",
      password: hashedPassword
    });
  });

  it("should login successfully with correct credentials", async () => {
    const res = await request(app).post("/api/v1/users/signin").send({
      email: "john@example.com",
      password: "password123"
    });
    expect(res.statusCode).toBe(201);
    expect(res.body.message).toBe("logged-in successfully ");
    expect(res.body).toHaveProperty("token");
    authToken = res.body.token;
  });

  it("should return 400 if email is not found", async () => {
    const res = await request(app).post("/api/v1/users/signin").send({
      email: "nonexistent@example.com",
      password: "password123"
    });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("email is not found");
  });

  it("should return 400 if password is incorrect", async () => {
    const res = await request(app).post("/api/v1/users/signin").send({
      email: "john@example.com",
      password: "wrongpassword"
    });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("password is incorrect");
  });

  it("should handle database errors during signin", async () => {
    jest.spyOn(User, 'findOne').mockImplementationOnce(() => {
      throw new Error("Database error");
    });

    const res = await request(app).post("/api/v1/users/signin").send({
      email: "john@example.com",
      password: "password123"
    });

    expect(res.statusCode).toBe(500);
    jest.restoreAllMocks();
  });
});

describe("Bank Account API", () => {
  beforeEach(async () => {
    const hashedPassword = await bcrypt.hash("password123", 10);
    const user = await User.create({
      email: "john@example.com",
      firstname: "John",
      lastname: "Doe",
      password: hashedPassword
    });
    testUserId = user._id;

    const loginRes = await request(app).post("/api/v1/users/signin").send({
      email: "john@example.com",
      password: "password123"
    });
    authToken = loginRes.body.token;
  });

  it("should create a bank account successfully", async () => {
    const res = await request(app)
      .post("/api/v1/users/createAccount")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        owner: testUserId,
        type: "savings",
        balance: 1000
      });
    expect(res.statusCode).toBe(201);
    expect(res.body.message).toBe("Bank account created successfully");
    testAccountNumber = res.body.account.accountNumber;
  });

  it("should return 400 if account type is invalid", async () => {
    const res = await request(app)
      .post("/api/v1/users/createAccount")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        owner: testUserId,
        type: "invalid",
        balance: 1000
      });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("Account type must be 'savings' or 'current'");
  });

  it("should return 400 if balance is negative", async () => {
    const res = await request(app)
      .post("/api/v1/users/createAccount")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        owner: testUserId,
        type: "savings",
        balance: -100
      });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("Initial balance must be a non-negative number");
  });

  it("should handle database errors during account creation", async () => {
    jest.spyOn(Account.prototype, 'save').mockImplementationOnce(() => {
      throw new Error("Database error");
    });

    const res = await request(app)
      .post("/api/v1/users/createAccount")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        owner: testUserId,
        type: "savings",
        balance: 1000
      });

    expect(res.statusCode).toBe(500);
    jest.restoreAllMocks();
  });
});

describe("Transaction APIs", () => {
  beforeEach(async () => {
    const hashedPassword = await bcrypt.hash("password123", 10);
    const user = await User.create({
      email: "john@example.com",
      firstname: "John",
      lastname: "Doe",
      password: hashedPassword
    });
    testUserId = user._id;

    const loginRes = await request(app).post("/api/v1/users/signin").send({
      email: "john@example.com",
      password: "password123"
    });
    authToken = loginRes.body.token;

    const account = await Account.create({
      accountNumber: Math.floor(1000000000 + Math.random() * 9000000000),
      owner: testUserId,
      type: "savings",
      balance: 1000
    });
    testAccountNumber = account.accountNumber;
  });

  it("should perform a credit transaction successfully", async () => {
    const res = await request(app)
      .post("/api/v1/users/transaction")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        accountNumber: testAccountNumber,
        type: "credit",
        cashier: testUserId,
        amount: 500
      });
    expect(res.statusCode).toBe(201);
    expect(res.body.message).toBe("Transaction successful");
    testTransactionId = res.body.transaction._id;
  });

  it("should perform a debit transaction successfully", async () => {
    // First add funds
    await request(app)
      .post("/api/v1/users/transaction")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        accountNumber: testAccountNumber,
        type: "credit",
        cashier: testUserId,
        amount: 1000
      });

    const res = await request(app)
      .post("/api/v1/users/transaction")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        accountNumber: testAccountNumber,
        type: "debit",
        cashier: testUserId,
        amount: 500
      });
    expect(res.statusCode).toBe(201);
    expect(res.body.message).toBe("Transaction successful");
  });

  it("should return 400 if any transaction field is missing", async () => {
    const res = await request(app)
      .post("/api/v1/users/transaction")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        accountNumber: testAccountNumber,
        type: "credit"
        // amount is missing
      });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("All fields are required");
  });

  it("should return 400 if transaction type is invalid", async () => {
    const res = await request(app)
      .post("/api/v1/users/transaction")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        accountNumber: testAccountNumber,
        type: "invalid",
        cashier: testUserId,
        amount: 500
      });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("Transaction type must be 'credit' or 'debit'");
  });

  it("should return 404 if account does not exist", async () => {
    const res = await request(app)
      .post("/api/v1/users/transaction")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        accountNumber: "9999999999",
        type: "credit",
        cashier: testUserId,
        amount: 500
      });
    expect(res.statusCode).toBe(404);
    expect(res.body.message).toBe("Account not found");
  });

  it("should return 400 for debit with insufficient balance", async () => {
    const res = await request(app)
      .post("/api/v1/users/transaction")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        accountNumber: testAccountNumber,
        type: "debit",
        cashier: testUserId,
        amount: 1500
      });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("Insufficient balance");
  });

  it("should handle database errors during transaction", async () => {
    jest.spyOn(Transaction.prototype, 'save').mockImplementationOnce(() => {
      throw new Error("Database error");
    });

    const res = await request(app)
      .post("/api/v1/users/transaction")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        accountNumber: testAccountNumber,
        type: "credit",
        cashier: testUserId,
        amount: 500
      });

    expect(res.statusCode).toBe(500);
    jest.restoreAllMocks();
  });

  describe("Transaction History", () => {
    beforeEach(async () => {
      await Transaction.create({
        accountNumber: testAccountNumber,
        type: "credit",
        cashier: testUserId,
        amount: 500,
        oldBalance: 0,
        newBalance: 500
      });
    });

    it("should get all transactions", async () => {
      const res = await request(app)
        .get("/api/v1/users/TransactionHistory")
        .set("Authorization", `Bearer ${authToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.message).toBe("transactions fetched successfully");
      expect(res.body.transaction.length).toBeGreaterThan(0);
    });

    it("should return 404 if no transactions exist", async () => {
      await Transaction.deleteMany({});
      const res = await request(app)
        .get("/api/v1/users/TransactionHistory")
        .set("Authorization", `Bearer ${authToken}`);
      expect(res.statusCode).toBe(404);
      expect(res.body.message).toBe("No transaction found");
    });

    it("should get transaction by ID", async () => {
      const transaction = await Transaction.findOne();
      const res = await request(app)
        .get(`/api/v1/users/transaction/${transaction._id}`)
        .set("Authorization", `Bearer ${authToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.message).toBe("transaction fetched successfully");
    });

    it("should return 404 for invalid transaction ID", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app)
        .get(`/api/v1/users/transaction/${fakeId}`)
        .set("Authorization", `Bearer ${authToken}`);
      expect(res.statusCode).toBe(404);
      expect(res.body.message).toBe("Transaction not found");
    });

    it("should handle database errors when getting transactions", async () => {
      jest.spyOn(Transaction, 'find').mockImplementationOnce(() => {
        throw new Error("Database error");
      });

      const res = await request(app)
        .get("/api/v1/users/TransactionHistory")
        .set("Authorization", `Bearer ${authToken}`);

      expect(res.statusCode).toBe(500);
      jest.restoreAllMocks();
    });
  });
});