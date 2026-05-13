const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, '../frontend')));

// Routes
const ocrRoute = require('./routes/ocr');
const parseRoute = require('./routes/parse');
const cloudinaryRoute = require('./routes/cloudinary');

app.use('/api/ocr', ocrRoute);
app.use('/api/parse', parseRoute);
app.use('/api/cloudinary', cloudinaryRoute);

// Catch-all to serve index.html for SPA behavior (optional, since it's a single page)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
