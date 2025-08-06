import jwt from 'jsonwebtoken';

// Middleware to verify JWT token
export const verifyToken = (req, res, next) => {
    // Get authorization header
    const authHeader = req.headers.authorization;

    // Check if token is provided
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Access denied. No token provided.' });
    }

    // Extract the token (remove "Bearer " prefix)
    const token = authHeader.split(' ')[1];

    // Verify the token using a callback (to match test expectation and standard usage)
    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) {
            // Handle various JWT errors (e.g., token expired, invalid signature)
            // For testing, a generic "Invalid token" message is sufficient,
            // but in production, you might differentiate.
            return res.status(401).json({ message: 'Invalid token' });
        }

        // If token is valid, attach the decoded user payload to the request object
        req.user = user; // This makes user data available to subsequent middleware/route handlers
        next(); // Call the next middleware or route handler in the chain
    });
};
