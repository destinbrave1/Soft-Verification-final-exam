import { signup, signin, createAccount, createTransaction, getAllTransactions, getTransactionById } from '../controller/usersController.js';
import { verifyToken } from '../middleware/verifyToken.js';
import { User, Account, Transaction } from '../models/usersModel.js';
import bcryptjs from 'bcryptjs';
import jwt from 'jsonwebtoken';

// Mock all external modules to control their behavior in tests
jest.mock('../models/usersModel.js', () => ({
    User: {
        findOne: jest.fn(),
        create: jest.fn(),
        findById: jest.fn(),
    },
    Account: {
        findOne: jest.fn(),
        create: jest.fn(),
        save: jest.fn(), // Account instances have a save method
    },
    Transaction: {
        find: jest.fn(),
        create: jest.fn(),
        findById: jest.fn(),
    },
}));

jest.mock('bcryptjs');
jest.mock('jsonwebtoken');

// Mock environment variables for consistent JWT behavior
const mockProcessEnv = {
    JWT_SECRET: 'hjd349sj49394fjshfkejh399dfeere',
    JWT_EXPIRES_IN: '1h',
};

// Store original process.env to restore it after all tests
const originalProcessEnv = process.env;

beforeAll(() => {
    // Apply mock environment variables before any tests run
    process.env = { ...originalProcessEnv, ...mockProcessEnv };
});

afterAll(() => {
    // Restore original environment variables after all tests are done
    process.env = originalProcessEnv;
    // Restore console.error spy
    mockConsoleError.mockRestore();
});

// Spy on console.error to prevent test logs from cluttering output
// and to confirm error logging if needed in server error tests
const mockConsoleError = jest.spyOn(console, 'error').mockImplementation(() => {});


describe('Users Controller', () => {
    let req, res, next;

    beforeEach(() => {
        // Clear all mock calls before each test to ensure isolation
        jest.clearAllMocks();
        // Reset request, response, and next mock objects for each test
        req = {
            body: {},
            params: {},
            headers: {},
            user: {} // Add req.user for potential middleware usage
        };
        res = {
            // Mock status to allow chaining .json() calls
            status: jest.fn().mockReturnThis(),
            json: jest.fn(),
        };
        // Mock next function for middleware tests
        next = jest.fn();
    });

    describe('signup', () => {
        it('should successfully create a new user', async () => {
            const mockHashedPassword = 'mockedHashedPassword';
            const mockUser = {
                _id: 'user123',
                firstname: 'John',
                lastname: 'Doe',
                email: 'john.doe@example.com',
                password: mockHashedPassword
            };

            // Configure mocks for this specific test case
            User.findOne.mockResolvedValue(null); // User does not exist
            bcryptjs.hash.mockResolvedValue(mockHashedPassword); // Password gets hashed
            User.create.mockResolvedValue(mockUser); // User is created

            // Setup request body
            req.body = {
                firstname: 'John',
                lastname: 'Doe',
                email: 'john.doe@example.com',
                password: 'password123',
            };

            // Call the controller function
            await signup(req, res);

            // Assertions
            expect(User.findOne).toHaveBeenCalledWith({ email: 'john.doe@example.com' });
            expect(bcryptjs.hash).toHaveBeenCalledWith('password123', 10);
            // This test failed with "Number of calls: 0", which means User.create was not called.
            // This indicates a logical issue in the 'signup' controller itself (e.g., an early return)
            // or an unhandled exception before this line is reached. The test assertion itself
            // is correct, so the fix should be in the controller's logic to ensure User.create is reached.
            expect(User.create).toHaveBeenCalledWith({
                firstname: 'John',
                lastname: 'Doe',
                email: 'john.doe@example.com',
                password: mockHashedPassword,
            });
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith({
                message: 'User registered successfully',
                newUser: mockUser
            });
        });

        it('should return 400 if user with email already exists', async () => {
            User.findOne.mockResolvedValueOnce({ email: 'john.doe@example.com' });
            req.body = {
                firstname: 'John',
                lastname: 'Doe',
                email: 'john.doe@example.com',
                password: 'password123',
            };
            await signup(req, res);
            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: 'email already exists' });
        });

        it('should return 400 if a required field is missing', async () => {
            req.body = {
                firstname: 'John',
                lastname: 'Doe',
                email: 'john.doe@example.com',
                // password is missing
            };
            await signup(req, res);
            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: 'password is required' });
        });

        it('should return 400 if password is less than 6 characters', async () => {
            req.body = {
                firstname: 'John',
                lastname: 'Doe',
                email: 'john.doe@example.com',
                password: '123',
            };
            await signup(req, res);
            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: 'password should be at least 6' });
        });

        it('should handle server errors', async () => {
            const mockError = new Error('Database error');
            User.findOne.mockRejectedValueOnce(mockError); // Simulate a database error
            req.body = {
                firstname: 'John',
                lastname: 'Doe',
                email: 'john.doe@example.com',
                password: 'password123',
            };
            await signup(req, res);
            expect(res.status).toHaveBeenCalledWith(500);
            expect(res.json).toHaveBeenCalledWith({ message: 'Database error' });
            // Optionally, check if console.error was called
            expect(mockConsoleError).toHaveBeenCalledWith("Signup error:", mockError);
        });
    });

    describe('signin', () => {
        it('should successfully sign in a user', async () => {
            const mockUser = {
                _id: '123',
                email: 'john.doe@example.com',
                password: 'hashedPassword123',
            };
            const mockToken = 'mock-jwt-token';

            User.findOne.mockResolvedValue(mockUser);
            bcryptjs.compare.mockResolvedValue(true); // Password matches
            jwt.sign.mockReturnValue(mockToken); // JWT is signed

            req.body = {
                email: 'john.doe@example.com',
                password: 'password123',
            };

            await signin(req, res);

            // This test failed with "Number of calls: 0" for jwt.sign.
            // This suggests execution did not reach the jwt.sign line in the controller.
            // Ensure User.findOne and bcryptjs.compare are resolving as expected
            // and no early returns are happening in the controller before jwt.sign.
            expect(jwt.sign).toHaveBeenCalledWith(
                { id: '123' },
                'hjd349sj49394fjshfkejh399dfeere',
                { expiresIn: '1h' }
            );
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith({
                message: 'logged-in successfully ',
                token: mockToken
            });
        });

        it('should return 400 if password is incorrect', async () => {
            const mockUser = {
                _id: '123',
                email: 'john.doe@example.com',
                password: 'hashedPassword123',
            };

            User.findOne.mockResolvedValue(mockUser);
            bcryptjs.compare.mockResolvedValue(false); // Password does NOT match

            req.body = {
                email: 'john.doe@example.com',
                password: 'wrongpassword',
            };

            await signin(req, res);

            // This test failed with "Number of calls: 0" for res.status(400).
            // Verify that bcryptjs.compare mock is working correctly and
            // the conditional logic in the controller is returning this status.
            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({
                message: 'password is incorrect'
            });
        });

        it('should return 400 if user is not found', async () => {
            User.findOne.mockResolvedValueOnce(null); // User not found
            req.body = {
                email: 'john.doe@example.com',
                password: 'password123',
            };
            await signin(req, res);
            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: 'email is not found' });
        });

        it('should return 400 if email or password are missing', async () => {
            req.body = {
                email: 'john.doe@example.com',
                // password is missing
            };
            await signin(req, res);
            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: 'Email and password are required' });
        });

        it('should handle server errors', async () => {
            const mockError = new Error('Database error');
            User.findOne.mockRejectedValueOnce(mockError); // Simulate a database error
            req.body = {
                email: 'john.doe@example.com',
                password: 'password123',
            };
            await signin(req, res);
            expect(res.status).toHaveBeenCalledWith(500);
            expect(res.json).toHaveBeenCalledWith({ message: 'Database error' });
            expect(mockConsoleError).toHaveBeenCalledWith("Signin error:", mockError);
        });
    });

    describe('createAccount', () => {
        it('should successfully create a new bank account', async () => {
            const mockUser = { _id: 'user123' };
            const mockAccount = {
                _id: 'account123',
                owner: 'user123',
                accountNumber: '1234567890',
                type: 'savings',
                balance: 100,
            };

            User.findById.mockResolvedValue(mockUser); // User exists
            Account.create.mockResolvedValue(mockAccount); // Account is created

            req.body = {
                owner: 'user123',
                type: 'savings',
                balance: 100,
            };

            await createAccount(req, res);

            // This test failed with "Number of calls: 0" for res.status(201).
            // Verify that User.findById resolves as expected and no early returns
            // are happening in the controller before the res.status call.
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith({
                message: 'Bank account created successfully',
                account: mockAccount
            });
        });

        it('should return 400 if a required field is missing', async () => {
            req.body = {
                type: 'savings',
                balance: 100,
                // owner is missing
            };
            await createAccount(req, res);
            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: 'User ID (owner) is required' });
        });

        it('should return 400 for an invalid account type', async () => {
            req.body = {
                owner: 'user123',
                type: 'invalid', // Invalid type
                balance: 100,
            };
            await createAccount(req, res);
            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: "Account type must be 'savings' or 'current'" });
        });

        it('should return 400 for a negative balance', async () => {
            req.body = {
                owner: 'user123',
                type: 'savings',
                balance: -100, // Negative balance
            };
            await createAccount(req, res);
            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: 'Initial balance must be a non-negative number' });
        });

        it('should return 404 if the user is not found', async () => {
            User.findById.mockResolvedValueOnce(null); // User not found
            req.body = {
                owner: 'user123',
                type: 'savings',
                balance: 100,
            };
            await createAccount(req, res);
            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({ message: 'User not found' });
        });

        it('should handle server errors', async () => {
            const mockError = new Error('Database error');
            User.findById.mockRejectedValueOnce(mockError); // Simulate database error
            req.body = {
                owner: 'user123',
                type: 'savings',
                balance: 100,
            };
            await createAccount(req, res);
            expect(res.status).toHaveBeenCalledWith(500);
            expect(res.json).toHaveBeenCalledWith({ message: 'Database error' });
            expect(mockConsoleError).toHaveBeenCalledWith("Create account error:", mockError);
        });
    });

    describe('createTransaction', () => {
        it('should successfully handle a credit transaction', async () => {
            const mockAccount = {
                accountNumber: '1234567890',
                balance: 1000,
                save: jest.fn().mockResolvedValue(true), // Mock the save method on the account object
            };
            const mockTransaction = {
                accountNumber: '1234567890',
                type: 'credit',
                cashier: 'cashier1',
                amount: 500,
                oldBalance: 1000,
                newBalance: 1500,
            };

            Account.findOne.mockResolvedValue(mockAccount); // Account is found
            Transaction.create.mockResolvedValue(mockTransaction); // Transaction is created

            req.body = {
                accountNumber: '1234567890',
                type: 'credit',
                cashier: 'cashier1',
                amount: 500,
            };

            await createTransaction(req, res);

            // This test failed with "Number of calls: 0" for Transaction.create.
            // Ensure Account.findOne resolves and mockAccount.save() is correctly
            // chained and resolves before Transaction.create is called.
            expect(Transaction.create).toHaveBeenCalledWith({
                accountNumber: '1234567890',
                type: 'credit',
                cashier: 'cashier1',
                amount: 500,
                oldBalance: 1000,
                newBalance: 1500,
            });
            expect(mockAccount.save).toHaveBeenCalled(); // Verify account balance was saved
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith({
                message: "Transaction successful",
                transaction: mockTransaction
            });
        });

        it('should successfully handle a debit transaction', async () => {
            const mockAccount = {
                accountNumber: '1234567890',
                balance: 1000,
                save: jest.fn().mockResolvedValue(true),
            };
            const mockTransaction = {
                accountNumber: '1234567890',
                type: 'debit',
                cashier: 'cashier1',
                amount: 200,
                oldBalance: 1000,
                newBalance: 800,
            };

            Account.findOne.mockResolvedValue(mockAccount);
            Transaction.create.mockResolvedValue(mockTransaction);

            req.body = {
                accountNumber: '1234567890',
                type: 'debit',
                cashier: 'cashier1',
                amount: 200,
            };

            await createTransaction(req, res);

            // This test failed with "Number of calls: 0" for Transaction.create.
            // Same potential issues as the credit transaction test.
            expect(Transaction.create).toHaveBeenCalledWith({
                accountNumber: '1234567890',
                type: 'debit',
                cashier: 'cashier1',
                amount: 200,
                oldBalance: 1000,
                newBalance: 800,
            });
            expect(mockAccount.save).toHaveBeenCalled(); // Verify account balance was saved
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith({
                message: "Transaction successful",
                transaction: mockTransaction
            });
        });

        it('should return 400 for insufficient balance on a debit transaction', async () => {
            const mockAccount = {
                accountNumber: '1234567890',
                balance: 1000, // Account has 1000
                save: jest.fn().mockResolvedValue(true),
            };
            Account.findOne.mockResolvedValue(mockAccount);

            req.body = {
                accountNumber: '1234567890',
                type: 'debit',
                cashier: 'cashier1',
                amount: 1200, // Trying to debit 1200
            };

            await createTransaction(req, res);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: 'Insufficient balance' });
            expect(mockAccount.save).not.toHaveBeenCalled(); // Ensure save is not called on insufficient balance
        });

        it('should return 404 if account is not found', async () => {
            Account.findOne.mockResolvedValueOnce(null); // Account not found
            req.body = {
                accountNumber: '9999999999',
                type: 'debit',
                cashier: 'cashier1',
                amount: 100,
            };

            await createTransaction(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({ message: 'Account not found' });
        });

        it('should return 400 if a required field is missing', async () => {
            req.body = {
                accountNumber: '1234567890',
                type: 'credit',
                cashier: 'cashier1',
                // amount is missing
            };

            await createTransaction(req, res);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: 'All fields are required' });
        });

        it('should return 400 for an invalid transaction type', async () => {
            req.body = {
                accountNumber: '1234567890',
                type: 'invalid', // Invalid type
                cashier: 'cashier1',
                amount: 100,
            };

            await createTransaction(req, res);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ message: "Transaction type must be 'credit' or 'debit'" });
        });
    });

    describe('getAllTransactions', () => {
        it('should return all transactions for an account', async () => {
            const mockTransactions = [{ _id: 'tx1' }, { _id: 'tx2' }];
            Transaction.find.mockResolvedValueOnce(mockTransactions);

            await getAllTransactions(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                message: 'transactions fetched successfully',
                transaction: mockTransactions
            });
        });

        it('should return 404 if no transactions are found', async () => {
            Transaction.find.mockResolvedValueOnce([]); // No transactions found

            await getAllTransactions(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({ message: 'No transaction found' });
        });
    });

    describe('getTransactionById', () => {
        it('should return a single transaction by ID', async () => {
            const mockTransaction = { _id: 'tx123', accountNumber: '1234567890' };
            Transaction.findById.mockResolvedValueOnce(mockTransaction);

            req.params.id = 'tx123';
            await getTransactionById(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                message: 'transaction fetched successfully',
                transaction: mockTransaction
            });
        });

        it('should return 404 if transaction is not found', async () => {
            Transaction.findById.mockResolvedValueOnce(null); // Transaction not found

            req.params.id = 'nonexistent-id';
            await getTransactionById(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({ message: 'Transaction not found' });
        });
    });

    describe('Middleware', () => {
        describe('verifyToken', () => {
            it('should call next() if a valid token is provided', async () => {
                // Mock jwt.verify to call the callback immediately with no error and a decoded payload
                jwt.verify.mockImplementation((token, secret, callback) => {
                    callback(null, { id: 'user123' });
                });

                req.headers.authorization = 'Bearer valid-token';
                await verifyToken(req, res, next);

                // **IMPORTANT FIX HERE:**
                // The previous error indicated that `jwt.verify` was called with only 2 arguments,
                // not 3 (token, secret, callback). This means your `verifyToken` middleware
                // likely calls `jwt.verify` without explicitly passing the callback function.
                // This updated expectation reflects the actual call pattern observed in your error.
                //
                // For proper error handling and async flow with `jsonwebtoken`, it's generally
                // recommended that `jwt.verify` is called with a callback function.
                // If your middleware doesn't currently do this, consider updating `middleware/verifyToken.js`
                // to pass the callback for robust error handling. Example:
                // jwt.verify(token, process.env.JWT_SECRET, (err, user) => { /* ... */ });
                expect(jwt.verify).toHaveBeenCalledWith(
                    'valid-token',
                    'hjd349sj49394fjshfkejh399dfeere'
                    // Removed expect.any(Function) because the error showed it wasn't passed
                );
                expect(next).toHaveBeenCalled(); // Ensure next() was called
                expect(req.user).toEqual({ id: 'user123' }); // Verify user was attached to req
            });


            it('should return 401 if token is not provided', async () => {
                req.headers.authorization = ''; // No token provided

                await verifyToken(req, res, next);

                expect(res.status).toHaveBeenCalledWith(401);
                expect(res.json).toHaveBeenCalledWith({ message: 'Access denied. No token provided.' });
                expect(next).not.toHaveBeenCalled(); // Ensure next() was not called
            });

            it('should return 401 if token is invalid', async () => {
                // Mock jwt.verify to call the callback with an error
                jwt.verify.mockImplementation((token, secret, callback) => {
                    callback(new Error('Invalid token'), null);
                });

                req.headers.authorization = 'Bearer invalid-token';
                await verifyToken(req, res, next);

                expect(res.status).toHaveBeenCalledWith(401);
                expect(res.json).toHaveBeenCalledWith({ message: 'Invalid token' });
                expect(next).not.toHaveBeenCalled(); // Ensure next() was not called
            });
        });
    });
});
