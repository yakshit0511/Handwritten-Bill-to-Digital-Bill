const express = require('express');
const router = express.Router();
const multer = require('multer');
const axios = require('axios');

// Configure multer for memory storage
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

router.post('/', upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No image uploaded' });
        }

        if (!process.env.GOOGLE_VISION_API_KEY) {
            return res.status(500).json({ error: 'Google Vision API key is missing' });
        }

        // Convert the file buffer to base64
        const base64Image = req.file.buffer.toString('base64');

        // Prepare the request payload for Google Cloud Vision API
        const requestPayload = {
            requests: [
                {
                    image: {
                        content: base64Image
                    },
                    features: [
                        {
                            type: 'DOCUMENT_TEXT_DETECTION'
                        }
                    ]
                }
            ]
        };

        // Call Google Cloud Vision API via REST
        const visionApiUrl = `https://vision.googleapis.com/v1/images:annotate?key=${process.env.GOOGLE_VISION_API_KEY}`;
        
        const response = await axios.post(visionApiUrl, requestPayload);
        
        if (response.data.responses && response.data.responses[0].error) {
            console.error('Vision API Error:', response.data.responses[0].error);
            return res.status(500).json({ error: 'OCR failed at Vision API', details: response.data.responses[0].error });
        }

        const annotations = response.data.responses[0].fullTextAnnotation;
        const text = annotations ? annotations.text : '';

        res.json({ text });
    } catch (error) {
        console.error('OCR Route Error:', error.response?.data || error.message);
        res.status(500).json({ error: 'Failed to process image for OCR' });
    }
});

module.exports = router;
