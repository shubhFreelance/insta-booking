/**
 * /api/razorpay-webhook.ts
 * ===========================================
 * Handles Razorpay webhook events
 * 
 * POST /api/razorpay-webhook
 * 
 * Events handled:
 * - payment.captured
 * - payment.failed
 * - order.paid
 * - refund.created
 * - refund.processed
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import type {
    RazorpayWebhookPayload,
    RazorpayPaymentEntity,
    RazorpayOrder,
    RazorpayRefundEntity,
    ErrorResponse
} from './types';

interface WebhookResponse {
    success: boolean;
    event: string;
    received: string;
}

export default async function handler(
    req: VercelRequest,
    res: VercelResponse<WebhookResponse | ErrorResponse>
): Promise<void> {
    // Only allow POST
    if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method not allowed' });
        return;
    }

    try {
        const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

        // Verify webhook signature
        if (webhookSecret) {
            const signature = req.headers['x-razorpay-signature'] as string | undefined;

            if (!signature) {
                console.warn('Missing Razorpay webhook signature');
                res.status(401).json({ error: 'Missing signature' });
                return;
            }

            const isValid = verifyRazorpayWebhookSignature(
                JSON.stringify(req.body),
                signature,
                webhookSecret
            );

            if (!isValid) {
                console.error('Invalid Razorpay webhook signature');
                res.status(401).json({ error: 'Invalid signature' });
                return;
            }
        }

        // Parse webhook payload
        const { event, payload } = req.body as RazorpayWebhookPayload;

        console.log('💳 Razorpay webhook received:', event);

        // Handle different event types
        switch (event) {
            case 'payment.captured':
                if (payload.payment) {
                    await handlePaymentCaptured(payload.payment.entity);
                }
                break;

            case 'payment.failed':
                if (payload.payment) {
                    await handlePaymentFailed(payload.payment.entity);
                }
                break;

            case 'order.paid':
                if (payload.order && payload.payment) {
                    await handleOrderPaid(payload.order.entity, payload.payment.entity);
                }
                break;

            case 'refund.created':
                if (payload.refund) {
                    await handleRefundCreated(payload.refund.entity);
                }
                break;

            case 'refund.processed':
                if (payload.refund) {
                    await handleRefundProcessed(payload.refund.entity);
                }
                break;

            default:
                console.log('Unhandled Razorpay event:', event);
        }

        // Acknowledge receipt
        res.status(200).json({
            success: true,
            event: event,
            received: new Date().toISOString()
        });

    } catch (error) {
        const err = error as Error;
        console.error('Razorpay webhook error:', err);
        res.status(500).json({
            error: 'Webhook processing failed',
            message: err.message
        });
    }
}

/**
 * Verify Razorpay webhook signature
 */
function verifyRazorpayWebhookSignature(
    payload: string,
    signature: string,
    secret: string
): boolean {
    try {
        const expectedSignature = crypto
            .createHmac('sha256', secret)
            .update(payload)
            .digest('hex');

        return crypto.timingSafeEqual(
            Buffer.from(signature),
            Buffer.from(expectedSignature)
        );
    } catch (error) {
        console.error('Signature verification error:', error);
        return false;
    }
}

/**
 * Handle payment.captured event
 * This is the main event that confirms successful payment
 */
async function handlePaymentCaptured(payment: RazorpayPaymentEntity): Promise<void> {
    const {
        id: paymentId,
        order_id: orderId,
        amount,
        currency,
        method,
        email,
        contact,
        notes
    } = payment;

    console.log('✅ Payment captured:', {
        paymentId,
        orderId,
        amount: amount / 100, // Convert from paise
        currency,
        method,
        email,
        contact,
        customerName: notes?.customer_name,
        bookingSlot: notes?.booking_slot
    });

    // TODO: Add your custom logic here
    // Examples:
    // - Verify booking was created
    // - Send payment confirmation email
    // - Update your database with payment status
    // - Notify admin

    // If booking wasn't created during checkout, create it now
    // This acts as a fallback in case the frontend flow failed
    if (notes?.booking_slot && !notes?.booking_created) {
        console.log('⚠️ Booking may need to be created for slot:', notes.booking_slot);
        // You could trigger booking creation here as a failsafe
    }
}

/**
 * Handle payment.failed event
 */
async function handlePaymentFailed(payment: RazorpayPaymentEntity): Promise<void> {
    const {
        id: paymentId,
        order_id: orderId,
        error_code,
        error_description,
        error_reason,
        email,
        notes
    } = payment;

    console.log('❌ Payment failed:', {
        paymentId,
        orderId,
        errorCode: error_code,
        errorDescription: error_description,
        errorReason: error_reason,
        email,
        customerName: notes?.customer_name,
        bookingSlot: notes?.booking_slot
    });

    // TODO: Add your custom logic here
    // Examples:
    // - Log failed payment attempt
    // - Send follow-up email about failed payment
    // - Clean up any pending bookings
}

/**
 * Handle order.paid event
 * This event is triggered when order payment is complete
 */
async function handleOrderPaid(
    order: RazorpayOrder,
    payment: RazorpayPaymentEntity
): Promise<void> {
    const {
        id: orderId,
        amount,
        receipt
    } = order;

    console.log('💰 Order paid:', {
        orderId,
        amount: amount / 100,
        receipt,
        paymentId: payment?.id,
        customerName: payment?.notes?.customer_name,
        bookingSlot: payment?.notes?.booking_slot
    });

    // TODO: Add your custom logic here
    // This is a good place for final confirmation logic
}

/**
 * Handle refund.created event
 */
async function handleRefundCreated(refund: RazorpayRefundEntity): Promise<void> {
    const {
        id: refundId,
        payment_id: paymentId,
        amount,
        currency,
        notes
    } = refund;

    console.log('🔄 Refund created:', {
        refundId,
        paymentId,
        amount: amount / 100,
        currency,
        reason: notes?.reason
    });

    // TODO: Add your custom logic here
    // Examples:
    // - Update booking status in your database
    // - Send refund confirmation email
}

/**
 * Handle refund.processed event
 */
async function handleRefundProcessed(refund: RazorpayRefundEntity): Promise<void> {
    const {
        id: refundId,
        payment_id: paymentId,
        amount,
        status
    } = refund;

    console.log('✅ Refund processed:', {
        refundId,
        paymentId,
        amount: amount / 100,
        status
    });

    // TODO: Add your custom logic here
    // Examples:
    // - Confirm refund completion to customer
    // - Update records
}
