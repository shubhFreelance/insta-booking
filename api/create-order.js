/**
 * /api/create-order.js
 * ===========================================
 * Creates a Razorpay order for payment
 * 
 * POST /api/create-order
 * Body: { amount, name, email, phone, slot }
 * 
 * Returns: { orderId, amount, currency, keyId }
 */

import Razorpay from 'razorpay';
import crypto from 'crypto';

export default async function handler(req, res) {
    // Set CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    // Handle preflight
    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    // Only allow POST
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { amount, name, email, phone, slot } = req.body;

        // Validate required fields
        if (!amount || !name || !email || !slot) {
            return res.status(400).json({
                error: 'Missing required fields: amount, name, email, slot'
            });
        }

        // Get Razorpay credentials
        const keyId = process.env.RAZORPAY_KEY_ID;
        const keySecret = process.env.RAZORPAY_SECRET;

        if (!keyId || !keySecret) {
            console.error('Missing Razorpay configuration');
            return res.status(500).json({ error: 'Server configuration error' });
        }

        // Initialize Razorpay
        const razorpay = new Razorpay({
            key_id: keyId,
            key_secret: keySecret
        });

        // Generate unique receipt ID
        const receiptId = `rcpt_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

        // Create order options
        const orderOptions = {
            amount: parseInt(amount), // Amount in paise
            currency: 'INR',
            receipt: receiptId,
            notes: {
                customer_name: name,
                customer_email: email,
                customer_phone: phone || '',
                booking_slot: slot,
                created_at: new Date().toISOString()
            }
        };

        // Create Razorpay order
        const order = await razorpay.orders.create(orderOptions);

        console.log('Razorpay order created:', order.id);

        return res.status(200).json({
            success: true,
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            keyId: keyId, // Public key for frontend
            receipt: receiptId
        });

    } catch (error) {
        console.error('Error creating Razorpay order:', error);
        return res.status(500).json({
            error: 'Failed to create payment order',
            message: error.message
        });
    }
}
