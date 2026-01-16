/**
 * /api/create-order.ts
 * ===========================================
 * Creates a Razorpay order for payment
 * 
 * POST /api/create-order
 * Body: { amount, name, email, phone, slot }
 * 
 * Returns: { orderId, amount, currency, keyId }
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import Razorpay from 'razorpay';
import crypto from 'crypto';
import type {
    CreateOrderRequest,
    CreateOrderResponse,
    ErrorResponse,
    RazorpayOrderOptions,
    RazorpayOrder
} from './types';

export default async function handler(
    req: VercelRequest,
    res: VercelResponse<CreateOrderResponse | ErrorResponse>
): Promise<void> {
    // Set CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    // Handle preflight
    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }

    // Only allow POST
    if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method not allowed' });
        return;
    }

    try {
        const { amount, name, email, phone, slot } = req.body as CreateOrderRequest;

        // Validate required fields
        if (!amount || !name || !email || !slot) {
            res.status(400).json({
                error: 'Missing required fields: amount, name, email, slot'
            });
            return;
        }

        // Get Razorpay credentials
        const keyId = process.env.RAZORPAY_KEY_ID;
        const keySecret = process.env.RAZORPAY_SECRET;

        if (!keyId || !keySecret) {
            console.error('Missing Razorpay configuration');
            res.status(500).json({ error: 'Server configuration error' });
            return;
        }

        // Initialize Razorpay
        const razorpay = new Razorpay({
            key_id: keyId,
            key_secret: keySecret
        });

        // Generate unique receipt ID
        const receiptId = `rcpt_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

        // Create order options
        const orderOptions: RazorpayOrderOptions = {
            amount: Math.round(amount), // Amount in paise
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
        const order = await razorpay.orders.create(orderOptions) as RazorpayOrder;

        console.log('Razorpay order created:', order.id);

        res.status(200).json({
            success: true,
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            keyId: keyId, // Public key for frontend
            receipt: receiptId
        });

    } catch (error) {
        const err = error as Error;
        console.error('Error creating Razorpay order:', err);
        res.status(500).json({
            error: 'Failed to create payment order',
            message: err.message
        });
    }
}
