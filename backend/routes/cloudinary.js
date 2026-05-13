const express = require('express');
const router = express.Router();
const cloudinary = require('cloudinary').v2;

router.post('/upload', async (req, res) => {
    try {
        const { image, tags, folder } = req.body;

        if (!image) {
            return res.status(400).json({ error: 'No image data provided' });
        }

        if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
            return res.status(500).json({ error: 'Cloudinary credentials missing' });
        }

        cloudinary.config({
            cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
            api_key: process.env.CLOUDINARY_API_KEY,
            api_secret: process.env.CLOUDINARY_API_SECRET
        });

        const uploadResult = await cloudinary.uploader.upload(image, {
            folder: folder || 'billscan-ai',
            tags: tags || []
        });

        res.json({
            url: uploadResult.secure_url,
            public_id: uploadResult.public_id
        });
    } catch (error) {
        console.error('Cloudinary Upload Error:', error);
        res.status(500).json({ error: 'Failed to upload to Cloudinary', details: error.message });
    }
});

module.exports = router;
