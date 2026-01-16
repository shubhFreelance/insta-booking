/**
 * /api/cal-webhook.ts
 * ===========================================
 * Handles Cal.com webhook events
 * 
 * POST /api/cal-webhook
 * 
 * Events handled:
 * - BOOKING_CREATED
 * - BOOKING_RESCHEDULED
 * - BOOKING_CANCELLED
 * - BOOKING_CONFIRMED
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import type { CalWebhookPayload, ErrorResponse } from './types';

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
        const webhookSecret = process.env.CAL_WEBHOOK_SECRET;

        // Verify webhook signature if secret is configured
        if (webhookSecret) {
            const signature = req.headers['x-cal-signature-256'] as string | undefined;

            if (!signature) {
                console.warn('Missing Cal.com webhook signature');
                res.status(401).json({ error: 'Missing signature' });
                return;
            }

            const isValid = verifyCalSignature(
                JSON.stringify(req.body),
                signature,
                webhookSecret
            );

            if (!isValid) {
                console.error('Invalid Cal.com webhook signature');
                res.status(401).json({ error: 'Invalid signature' });
                return;
            }
        }

        // Parse webhook payload
        const { triggerEvent, payload } = req.body as CalWebhookPayload;

        console.log('📅 Cal.com webhook received:', triggerEvent);

        // Handle different event types
        switch (triggerEvent) {
            case 'BOOKING_CREATED':
                await handleBookingCreated(payload);
                break;

            case 'BOOKING_RESCHEDULED':
                await handleBookingRescheduled(payload);
                break;

            case 'BOOKING_CANCELLED':
                await handleBookingCancelled(payload);
                break;

            case 'BOOKING_CONFIRMED':
                await handleBookingConfirmed(payload);
                break;

            default:
                console.log('Unhandled Cal.com event:', triggerEvent);
        }

        // Acknowledge receipt
        res.status(200).json({
            success: true,
            event: triggerEvent,
            received: new Date().toISOString()
        });

    } catch (error) {
        const err = error as Error;
        console.error('Cal.com webhook error:', err);
        res.status(500).json({
            error: 'Webhook processing failed',
            message: err.message
        });
    }
}

/**
 * Verify Cal.com webhook signature
 */
function verifyCalSignature(payload: string, signature: string, secret: string): boolean {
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
 * Handle BOOKING_CREATED event
 */
async function handleBookingCreated(payload: CalWebhookPayload['payload']): Promise<void> {
    const {
        id,
        uid,
        title,
        startTime,
        endTime,
        attendees,
        metadata
    } = payload;

    console.log('📝 New booking created:', {
        bookingId: id,
        uid,
        title,
        startTime,
        endTime,
        attendeeEmail: attendees?.[0]?.email,
        paymentId: metadata?.razorpay_payment_id
    });

    // TODO: Add your custom logic here
    // Examples:
    // - Send confirmation email via your own email service
    // - Update your database with booking info
    // - Notify admin via Slack/Discord
    // - Trigger CRM updates
}

/**
 * Handle BOOKING_RESCHEDULED event
 */
async function handleBookingRescheduled(payload: CalWebhookPayload['payload']): Promise<void> {
    const {
        id,
        uid,
        title,
        startTime,
        endTime,
        rescheduleUid
    } = payload;

    console.log('🔄 Booking rescheduled:', {
        bookingId: id,
        uid,
        title,
        newStartTime: startTime,
        newEndTime: endTime,
        rescheduleUid
    });

    // TODO: Add your custom logic here
    // Examples:
    // - Update your database with new times
    // - Send notification about reschedule
}

/**
 * Handle BOOKING_CANCELLED event
 */
async function handleBookingCancelled(payload: CalWebhookPayload['payload']): Promise<void> {
    const {
        id,
        uid,
        title,
        cancellationReason,
        attendees,
        metadata
    } = payload;

    console.log('❌ Booking cancelled:', {
        bookingId: id,
        uid,
        title,
        reason: cancellationReason,
        attendeeEmail: attendees?.[0]?.email,
        paymentId: metadata?.razorpay_payment_id
    });

    // TODO: Add your custom logic here
    // Examples:
    // - Initiate refund via Razorpay (if applicable)
    // - Update your database
    // - Send cancellation notification

    // If there's a payment ID, you might want to process refund
    if (metadata?.razorpay_payment_id) {
        console.log('⚠️ Refund may be needed for payment:', metadata.razorpay_payment_id);
        // Implement refund logic here
    }
}

/**
 * Handle BOOKING_CONFIRMED event
 */
async function handleBookingConfirmed(payload: CalWebhookPayload['payload']): Promise<void> {
    const {
        id,
        uid,
        title,
        startTime,
        attendees
    } = payload;

    console.log('✅ Booking confirmed:', {
        bookingId: id,
        uid,
        title,
        startTime,
        attendeeEmail: attendees?.[0]?.email
    });

    // TODO: Add your custom logic here
}
