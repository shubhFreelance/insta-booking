/**
 * /api/verify-payment.js
 * ===========================================
 * Verifies Razorpay payment signature and creates Cal.com booking
 * 
 * POST /api/verify-payment
 * Body: {
 *   razorpay_order_id,
 *   razorpay_payment_id,
 *   razorpay_signature,
 *   bookingDetails: { startTime, name, email, phone, notes }
 * }
 * 
 * Returns: { success, bookingId, meetingLink }
 */

import crypto from 'crypto';

// Cal.com API configuration
const CAL_API_BASE = 'https://api.cal.com/v1';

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
        const {
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature,
            bookingDetails
        } = req.body;

        // Validate required fields
        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return res.status(400).json({
                error: 'Missing payment verification fields'
            });
        }

        if (!bookingDetails || !bookingDetails.startTime || !bookingDetails.email) {
            return res.status(400).json({
                error: 'Missing booking details'
            });
        }

        // Get environment variables
        const razorpaySecret = process.env.RAZORPAY_SECRET;
        const calApiKey = process.env.CAL_API_KEY;
        const eventTypeId = process.env.CAL_EVENT_TYPE_ID;

        if (!razorpaySecret || !calApiKey || !eventTypeId) {
            console.error('Missing required configuration');
            return res.status(500).json({ error: 'Server configuration error' });
        }

        // ===========================================
        // STEP 1: Verify Razorpay Signature
        // ===========================================

        const isValidSignature = verifyRazorpaySignature(
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature,
            razorpaySecret
        );

        if (!isValidSignature) {
            console.error('Invalid Razorpay signature');
            return res.status(400).json({
                error: 'Payment verification failed',
                message: 'Invalid payment signature'
            });
        }

        console.log('✅ Payment verified:', razorpay_payment_id);

        // ===========================================
        // STEP 2: Create Cal.com Booking
        // ===========================================

        const booking = await createCalBooking({
            apiKey: calApiKey,
            eventTypeId: parseInt(eventTypeId),
            startTime: bookingDetails.startTime,
            name: bookingDetails.name,
            email: bookingDetails.email,
            phone: bookingDetails.phone,
            notes: bookingDetails.notes,
            paymentId: razorpay_payment_id,
            orderId: razorpay_order_id
        });

        console.log('✅ Booking created:', booking.id);

        return res.status(200).json({
            success: true,
            bookingId: booking.id,
            meetingLink: booking.meetingUrl || booking.references?.[0]?.meetingUrl,
            startTime: booking.startTime,
            endTime: booking.endTime,
            paymentId: razorpay_payment_id
        });

    } catch (error) {
        console.error('Error in verify-payment:', error);
        return res.status(500).json({
            error: 'Failed to verify payment and create booking',
            message: error.message
        });
    }
}

/**
 * Verify Razorpay payment signature using HMAC-SHA256
 */
function verifyRazorpaySignature(orderId, paymentId, signature, secret) {
    const payload = `${orderId}|${paymentId}`;

    const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(payload)
        .digest('hex');

    return crypto.timingSafeEqual(
        Buffer.from(signature, 'hex'),
        Buffer.from(expectedSignature, 'hex')
    );
}

/**
 * Create booking via Cal.com API
 */
async function createCalBooking(params) {
    const {
        apiKey,
        eventTypeId,
        startTime,
        name,
        email,
        phone,
        notes,
        paymentId,
        orderId
    } = params;

    // Build booking payload
    const bookingPayload = {
        eventTypeId: eventTypeId,
        start: startTime,
        responses: {
            name: name,
            email: email,
            phone: phone || '',
            notes: notes || '',
            location: {
                optionValue: '',
                value: 'integrations:google:meet' // or 'integrations:zoom'
            }
        },
        metadata: {
            razorpay_payment_id: paymentId,
            razorpay_order_id: orderId,
            source: 'booking_page'
        },
        timeZone: 'Asia/Kolkata',
        language: 'en'
    };

    const bookingUrl = `${CAL_API_BASE}/bookings?apiKey=${apiKey}`;

    const response = await fetch(bookingUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(bookingPayload)
    });

    if (!response.ok) {
        const errorData = await response.text();
        console.error('Cal.com booking error:', errorData);
        throw new Error(`Failed to create booking: ${response.status}`);
    }

    const bookingData = await response.json();
    return bookingData;
}
