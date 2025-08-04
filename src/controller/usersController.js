import { User, Account, Transaction } from "../models/usersModel.js";
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';

const generateAuthToken = (userId) => {
  return jwt.sign({ id: userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

export const SignUp = async (req, res) => {
  try {
    const { email, firstname, lastname, password } = req.body;

    if (!email) return res.status(400).json({ message: "email is required" });
    if (!firstname) return res.status(400).json({ message: "firstname is required" });
    if (!lastname) return res.status(400).json({ message: "lastname is required" });
    if (!password) return res.status(400).json({ message: "password is required" });
    if (password.length < 6) return res.status(400).json({ message: "password should be at least 6" });

    const existingUser = await User.findOne({ email });
    if (existingUser) return res.status(400).json({ message: "email already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await User.create({
      email,
      firstname,
      lastname,
      password: hashedPassword
    });

    const token = generateAuthToken(newUser._id);

    return res.status(201).json({
      message: "User registered successfully",
      newUser: {
        _id: newUser._id,
        email: newUser.email,
        firstname: newUser.firstname,
        lastname: newUser.lastname
      },
      token
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Server error during signup" });
  }
};

export const Signin = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: "email is not found" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: "password is incorrect" });

    const token = generateAuthToken(user._id);

    return res.status(201).json({
      message: "logged-in successfully ",
      token,
      user: {
        id: user._id,
        email: user.email,
        firstname: user.firstname,
        lastname: user.lastname
      }
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Server error during signin" });
  }
};

const generateAccountNumber = () => Math.floor(1000000000 + Math.random() * 9000000000);

export const createBankAccount = async (req, res) => {
  try {
    const { type, balance } = req.body;
    const owner = req.user?.id;

    if (!type || !["savings", "current"].includes(type)) {
      return res.status(400).json({ message: "Account type must be 'savings' or 'current'" });
    }

    if (typeof balance !== "number" || balance < 0) {
      return res.status(400).json({ message: "Initial balance must be a non-negative number" });
    }

    const userExists = await User.findById(owner);
    if (!userExists) return res.status(404).json({ message: "User not found" });

    let accountNumber;
    let duplicate;

    do {
      accountNumber = generateAccountNumber();
      duplicate = await Account.findOne({ accountNumber });
    } while (duplicate);

    const newAccount = await Account.create({
      accountNumber,
      owner,
      type,
      status: "active",
      balance
    });

    return res.status(201).json({
      message: "Bank account created successfully",
      account: newAccount
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Server error during account creation" });
  }
};

export const performTransaction = async (req, res) => {
  try {
    const { accountNumber, type, amount } = req.body;
    const cashier = req.user?.id;

    if (!accountNumber || !type || typeof amount !== "number") {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (!["credit", "debit"].includes(type)) {
      return res.status(400).json({ message: "Transaction type must be 'credit' or 'debit'" });
    }

    const account = await Account.findOne({ accountNumber });
    if (!account) return res.status(404).json({ message: "Account not found" });

    const oldBalance = account.balance;
    let newBalance = oldBalance;

    if (type === "credit") {
      newBalance += amount;
    } else {
      if (oldBalance < amount) return res.status(400).json({ message: "Insufficient balance" });
      newBalance -= amount;
    }

    const transaction = await Transaction.create({
      type,
      accountNumber,
      cashier,
      amount,
      oldBalance,
      newBalance
    });

    account.balance = newBalance;
    await account.save();

    return res.status(201).json({
      message: "Transaction successful",
      transaction
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Server error during transaction" });
  }
};

export const getAllTransaction = async (req, res) => {
  try {
    const transactions = await Transaction.find();
    if (transactions.length === 0) {
      return res.status(404).json({ message: "No transaction found" });
    }

    return res.status(200).json({
      message: "transactions fetched successfully",
      transaction: transactions
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Server error while fetching transactions" });
  }
};

export const getTransactionById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || id.length !== 24) {
      return res.status(404).json({ message: "Invalid transaction ID" });
    }

    const transaction = await Transaction.findById(id);
    if (!transaction) {
      return res.status(404).json({ message: "Transaction not found" });
    }

    return res.status(200).json({
      message: "transaction fetched successfully",
      transaction
    });
  } catch (error) {
    if (error.name === "CastError" || error.kind === "ObjectId") {
      return res.status(404).json({ message: "Invalid transaction ID" });
    }

    return res.status(500).json({ message: error.message || "Server error while fetching transaction" });
  }
};
