const express = require('express');
const router = express.Router();
const { GoogleGenerativeAI } = require('@google/generative-ai');

router.post('/', async (req, res) => {
    try {
        const { text } = req.body;

        if (!text) {
            return res.status(400).json({ error: 'No OCR text provided' });
        }

        if (!process.env.GEMINI_API_KEY) {
            return res.status(500).json({ error: 'Gemini API key is missing' });
        }

        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

        const systemPrompt = `You are a bill parser. Given raw OCR text from a handwritten bill which may contain Gujarati and/or English text, extract and return ONLY a valid JSON object with these fields:
{
  "bill_number": "string",
  "date": "string",
  "seller_name": "string",
  "seller_address": "string",
  "customer_name": "string",
  "customer_address": "string",
  "items": [ { "name": "string", "quantity": number, "unit": "string", "unit_price": number, "total": number } ],
  "subtotal": number,
  "tax": number,
  "discount": number,
  "grand_total": number,
  "notes": "string",
  "currency": "string"
}
If any field is unclear or missing from the bill, set it to null. Return ONLY the JSON, no explanation.`;

        const result = await model.generateContent({
            contents: [{ role: 'user', parts: [{ text }] }],
            systemInstruction: systemPrompt
        });
        
        let content = result.response.text().trim();
        
        // Remove markdown formatting if Gemini included it
        if (content.startsWith('```json')) {
            content = content.replace(/^```json/, '').replace(/```$/, '').trim();
        } else if (content.startsWith('```')) {
            content = content.replace(/^```/, '').replace(/```$/, '').trim();
        }

        const parsedData = JSON.parse(content);
        res.json(parsedData);
        
    } catch (error) {
        console.error('Gemini API Error:', error);
        res.status(500).json({ error: 'Failed to parse text with AI', details: error.message });
    }
});

module.exports = router;
