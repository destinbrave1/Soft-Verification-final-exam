import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import app from "../app.js";
import { User, Account, Transaction } from "../models/usersModel.js";
import bcryptjs from "bcryptjs";
import dotenv from 'dotenv';

dotenv.config();

let mongoServer;
let testUserId;
let testAccountNumber;
let authToken;
let testTransactionId;

// Increase timeout for beforeAll hook
jest.setTimeout(30000); // 30 seconds timeout for all tests

beforeAll(async () => {
  try {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    
    // Connect without deprecated options
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    
    // Set test environment variables
    process.env.JWT_SECRET = "hjd349sj49394fjshfkejh399dfeere";
    process.env.JWT_EXPIRES_IN = "1h";
  } catch (error) {
    console.error("Error in beforeAll:", error);
    throw error;
  }
});

afterAll(async () => {
  try {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  } catch (error) {
    console.error("Error in afterAll:", error);
  }
});

afterEach(async () => {
  try {
    await User.deleteMany({});
    await Account.deleteMany({});
    await Transaction.deleteMany({});
  } catch (error) {
    console.error("Error in afterEach:", error);
  }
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

  // Test successful signup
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

  // Test duplicate email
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

  // Test database error during signup
  it("should handle database errors during signup", async () => {
    jest.spyOn(User, "findOne").mockImplementationOnce(() => {
      throw new Error("Database connection error");
    });

    const res = await request(app).post("/api/v1/users/signup").send({
      email: "john@example.com",
      firstname: "John",
      lastname: "Doe",
      password: "password123"
    });

    expect(res.statusCode).toBe(500);
    expect(res.body.message).toBe("Database connection error");
    jest.restoreAllMocks();
  });
});

describe("User Signin API", () => {
  beforeEach(async () => {
    // Create a test user
    const hashedPassword = await bcryptjs.hash("password123", 10);
    await User.create({
      email: "john@example.com",
      firstname: "John",
      lastname: "Doe",
      password: hashedPassword
    });
  });

  // Test successful login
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

  // Test email not found
  it("should return 400 if email is not found", async () => {
    const res = await request(app).post("/api/v1/users/signin").send({
      email: "unknown@example.com",
      password: "password123"
    });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("email is not found");
  });

  // Test incorrect password
  it("should return 400 if password is incorrect", async () => {
    const res = await request(app).post("/api/v1/users/signin").send({
      email: "john@example.com",
      password: "wrongpass"
    });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("password is incorrect");
  });

  // Test database error during signin
  it("should handle database errors during signin", async () => {
    jest.spyOn(User, "findOne").mockImplementationOnce(() => {
      throw new Error("Database connection error");
    });

    const res = await request(app).post("/api/v1/users/signin").send({
      email: "john@example.com",
      password: "password123"
    });

    expect(res.statusCode).toBe(500);
    expect(res.body.message).toBe("Database connection error");
    jest.restoreAllMocks();
  });
});

describe("Bank Account API", () => {
  beforeEach(async () => {
    // Create a test user and get auth token
    const userRes = await request(app).post("/api/v1/users/signup").send({
      email: "john@example.com",
      firstname: "John",
      lastname: "Doe",
      password: "password123"
    });
    testUserId = userRes.body.newUser._id;

    const loginRes = await request(app).post("/api/v1/users/signin").send({
      email: "john@example.com",
      password: "password123"
    });
    authToken = loginRes.body.token;
  });

  // Test successful account creation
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
    expect(res.body.account).toHaveProperty("accountNumber");
    testAccountNumber = res.body.account.accountNumber;
  });

  // Test missing owner
  it("should return 400 if owner is missing", async () => {
    const res = await request(app)
      .post("/api/v1/users/createAccount")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        type: "savings",
        balance: 1000
      });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("User ID (owner) is required");
  });

  // Test invalid account type
  it("should return 400 if account type is invalid", async () => {
    const res = await request(app)
      .post("/api/v1/users/createAccount")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        owner: testUserId,
        type: "random",
        balance: 1000
      });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("Account type must be 'savings' or 'current'");
  });

  // Test negative balance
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

  // Test user not found
  it("should return 404 if user does not exist", async () => {
    const fakeUserId = new mongoose.Types.ObjectId();
    const res = await request(app)
      .post("/api/v1/users/createAccount")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        owner: fakeUserId,
        type: "savings",
        balance: 1000
      });
    expect(res.statusCode).toBe(404);
    expect(res.body.message).toBe("User not found");
  });

  // Test database error during account creation
  it("should handle database errors during account creation", async () => {
    jest.spyOn(User, "findById").mockImplementationOnce(() => {
      throw new Error("Database save error");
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
    expect(res.body.message).toBe("Database save error");
    jest.restoreAllMocks();
  });
});

describe("Transaction APIs", () => {
  beforeEach(async () => {
    // Create user, login, and create account
    const userRes = await request(app).post("/api/v1/users/signup").send({
      email: "john@example.com",
      firstname: "John",
      lastname: "Doe",
      password: "password123"
    });
    testUserId = userRes.body.newUser._id;

    const loginRes = await request(app).post("/api/v1/users/signin").send({
      email: "john@example.com",
      password: "password123"
    });
    authToken = loginRes.body.token;

    const accountRes = await request(app)
      .post("/api/v1/users/createAccount")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        owner: testUserId,
        type: "savings",
        balance: 1000
      });
    testAccountNumber = accountRes.body.account.accountNumber;
  });

  // Test successful credit transaction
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
    expect(res.body.transaction).toHaveProperty("_id");
    testTransactionId = res.body.transaction._id;
  });

  // Test successful debit transaction
  it("should perform a debit transaction successfully", async () => {
    // First credit some money
    await request(app)
      .post("/api/v1/users/transaction")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        accountNumber: testAccountNumber,
        type: "credit",
        cashier: testUserId,
        amount: 500
      });

    const res = await request(app)
      .post("/api/v1/users/transaction")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        accountNumber: testAccountNumber,
        type: "debit",
        cashier: testUserId,
        amount: 200
      });
    expect(res.statusCode).toBe(201);
    expect(res.body.message).toBe("Transaction successful");
  });

  // Test missing fields in transaction
  it("should return 400 if any transaction field is missing", async () => {
    const res = await request(app)
      .post("/api/v1/users/transaction")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        accountNumber: testAccountNumber,
        type: "credit",
        cashier: testUserId
        // amount is missing
      });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("All fields are required");
  });

  // Test invalid transaction type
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

  // Test account not found
  it("should return 404 if account does not exist", async () => {
    const res = await request(app)
      .post("/api/v1/users/transaction")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        accountNumber: "9999999999", // Invalid account
        type: "credit",
        cashier: testUserId,
        amount: 500
      });
    expect(res.statusCode).toBe(404);
    expect(res.body.message).toBe("Account not found");
  });

  // Test insufficient balance for debit
  it("should return 400 for debit with insufficient balance", async () => {
    const res = await request(app)
      .post("/api/v1/users/transaction")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        accountNumber: testAccountNumber,
        type: "debit",
        cashier: testUserId,
        amount: 1500 // More than initial balance
      });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("Insufficient balance");
  });

  // Test database error during transaction
  it("should handle database errors during transaction", async () => {
    jest.spyOn(Account, "findOne").mockImplementationOnce(() => {
      throw new Error("Transaction save error");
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
    expect(res.body.message).toBe("Transaction save error");
    jest.restoreAllMocks();
  });

  // Test get all transactions
  describe("Transaction History", () => {
    beforeEach(async () => {
      // Create a test transaction
      const txRes = await request(app)
        .post("/api/v1/users/transaction")
        .set("Authorization", `Bearer ${authToken}`)
        .send({
          accountNumber: testAccountNumber,
          type: "credit",
          cashier: testUserId,
          amount: 500
        });
      testTransactionId = txRes.body.transaction._id;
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
      const res = await request(app)
        .get(`/api/v1/users/transaction/${testTransactionId}`)
        .set("Authorization", `Bearer ${authToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.message).toBe("transaction fetched successfully");
      expect(res.body.transaction).toHaveProperty("_id", testTransactionId);
    });

    // Corrected test to expect the right error message
    it("should return 404 for invalid transaction ID", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app)
        .get(`/api/v1/users/transaction/${fakeId}`)
        .set("Authorization", `Bearer ${authToken}`);
      expect(res.statusCode).toBe(404);
      expect(res.body.message).toBe("Transaction not found");
    });

    it("should handle database errors when getting transactions", async () => {
      jest.spyOn(Transaction, "find").mockImplementationOnce(() => {
        throw new Error("Database error");
      });

      const res = await request(app)
        .get("/api/v1/users/TransactionHistory")
        .set("Authorization", `Bearer ${authToken}`);

      expect(res.statusCode).toBe(500);
      expect(res.body.message).toBe("Database error");
      jest.restoreAllMocks();
    });
  });
});
